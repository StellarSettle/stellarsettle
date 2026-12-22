import type { FastifyInstance, FastifyReply } from "fastify";

/**
 * Shared backend error contract and OpenAPI documentation (issue #342).
 *
 * Every error response has the same body shape:
 *
 *   { "error": "<machine_readable_code>", "message": "<human readable text>", "requestId": "<id>" }
 *
 * `requestId` mirrors the `x-request-id` response header so callers can
 * correlate a failing response with server logs.
 *
 * `registerErrorResponses` attaches that schema to every registered route for
 * the documented error statuses, so the generated OpenAPI spec documents
 * 400/401/404/429/500 (and 503, used when the contract is not configured)
 * uniformly instead of leaving error responses undocumented.
 */

export const ERROR_STATUSES = [400, 401, 404, 429, 500, 503] as const;

export type ApiErrorBody = {
  error: string;
  message: string;
  requestId: string;
  details?: unknown;
};

export const errorResponseSchema: Record<string, unknown> = {
  type: "object",
  required: ["error", "message", "requestId"],
  properties: {
    error: { type: "string", description: "Stable machine-readable error code." },
    message: { type: "string", description: "Human-readable description of the failure." },
    requestId: { type: "string", description: "Request id, also sent as the x-request-id header." },
    details: {
      description: "Optional additional context about the failure (validation issues, offending values).",
    },
  },
  additionalProperties: false,
};

/** Sends an error body in the documented `{ error, message, requestId }` shape. */
export function sendError(
  reply: FastifyReply,
  statusCode: number,
  error: string,
  message?: string,
  details?: unknown,
): FastifyReply {
  const body: ApiErrorBody = {
    error,
    message: message ?? error,
    requestId: String(reply.request?.id ?? ""),
  };
  if (details !== undefined) body.details = details;
  return reply.code(statusCode).send(body);
}

/**
 * Merges the shared error response schemas into every route's OpenAPI schema.
 * Must be registered before routes are added.
 */
export function registerErrorResponses(app: FastifyInstance): void {
  app.addHook("onRoute", (route) => {
    const schema = (route.schema ??= {}) as { response?: Record<string, unknown> };
    const response = { ...(schema.response ?? {}) };
    for (const status of ERROR_STATUSES) {
      response[String(status)] = errorResponseSchema;
    }
    // Keep success serialization untouched: only add permissive wildcard
    // entries when the route does not already declare its 2xx responses.
    if (!Object.keys(response).some((code) => code.startsWith("2"))) {
      response["2xx"] = {};
    }
    response.default = {};
    schema.response = response;
  });
}
