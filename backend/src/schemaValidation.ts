import type { FastifyInstance } from "fastify";

const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);

/** Maximum number of tags allowed on a shipment (mirrors the contract). */
export const MAX_SHIPMENT_TAGS = 10;
/** Maximum length of a single shipment tag (mirrors the contract). */
export const MAX_SHIPMENT_TAG_LENGTH = 32;

/**
 * Enforces request schema validation on every route (#226).
 *  - Fastify validates inbound bodies with ajv when a route declares `schema.body`;
 *    this plugin refuses to register any POST/PUT/PATCH route without one.
 *  - Validation failures are returned as 400 with the schema error details
 *    before the handler runs.
 *  - Registers a shared `shipmentTags` schema fragment (#402) so routes can
 *    accept an optional `tags` array of short, non-empty strings.
 * Must be called before the routes are registered.
 */
export function registerSchemaValidation(app: FastifyInstance): void {
  app.addHook("onRoute", (route) => {
    const methods = Array.isArray(route.method) ? route.method : [route.method];
    if (!methods.some((m) => BODY_METHODS.has(String(m).toUpperCase()))) return;
    const schema = route.schema as { body?: unknown } | undefined;
    if (!schema?.body) {
      throw new Error(`Route ${methods.join(",")} ${route.url} must declare a request body schema`);
    }
  });

  // Shared schema fragment for optional shipment tags (#402).
  // Usage: `body: { type: "object", properties: { tags: app.getSchema("shipmentTags") } }`
  // or reference via `$ref: "shipmentTags#"`.
  app.addSchema({
    $id: "shipmentTags",
    type: "array",
    maxItems: MAX_SHIPMENT_TAGS,
    uniqueItems: true,
    items: {
      type: "string",
      minLength: 1,
      maxLength: MAX_SHIPMENT_TAG_LENGTH,
      pattern: "\\S",
      // Reject tags that are empty or consist only of whitespace.
      not: { pattern: "^\\s*$" },
    },
  });

  app.setErrorHandler((error, request, reply) => {
    const validation = (error as { validation?: Array<{ instancePath?: string; message?: string; keyword?: string }> }).validation;
    if (validation) {
      return reply.status(400).send({
        error: "Request validation failed",
        details: validation.map((v) => ({
          path: v.instancePath || "/",
          keyword: v.keyword,
          message: v.message,
        })),
      });
    }
    return reply.send(error);
  });
}