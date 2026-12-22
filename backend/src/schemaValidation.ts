import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";

const BODY_METHODS = new Set(["POST", "PUT", "PATCH"]);

/**
 * Issue #342: every error reply uses the documented shape
 * `{ error, message, requestId }`; `details` carries validation specifics.
 */
function sendApiError(
  request: FastifyRequest,
  reply: FastifyReply,
  error: Error & { statusCode?: number; code?: string },
): FastifyReply {
  const statusCode = error.statusCode ?? 500;
  const details = (error as { validation?: unknown }).validation as
    | Array<{ instancePath?: string; message?: string; keyword?: string }>
    | undefined;
  return reply.status(statusCode).send({
    error: statusCode >= 500 ? "internal_error" : String(error.code ?? error.name ?? "request_failed"),
    message: error.message,
    requestId: String(request.id),
    ...(details
      ? {
          details: details.map((issue) => ({
            path: issue.instancePath || "/",
            keyword: issue.keyword,
            message: issue.message,
          })),
        }
      : {}),
  });
}


/**
 * Enforces request schema validation on every route (#226).
 *  - Fastify validates inbound bodies with ajv when a route declares `schema.body`;
 *    this plugin refuses to register any POST/PUT/PATCH route without one.
 *  - Validation failures are returned as 400 with the schema error details
 *    before the handler runs.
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

  app.setErrorHandler((error, request, reply) => {
    const validation = (error as { validation?: unknown }).validation;
    sendApiError(
      request,
      reply,
      Object.assign(error as Error & { statusCode?: number; code?: string }, {
        statusCode: (error as { statusCode?: number }).statusCode ?? (validation ? 400 : 500),
        code: validation ? "request_validation_failed" : undefined,
      }),
    );
  });
}
