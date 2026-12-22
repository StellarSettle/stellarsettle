import { randomUUID } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";

/**
 * Issue #335: request ID middleware for distributed tracing.
 *
 * Every request gets a unique ID. If the client sends an `X-Request-Id`
 * header it is propagated as-is, otherwise a fresh UUID is generated.
 * The ID is echoed back on every response and is available as the
 * structured `requestId` field in log entries (Fastify also binds it as
 * `reqId` on the request-scoped logger).
 */

export const REQUEST_ID_HEADER = "x-request-id";

export function generateRequestId(request: FastifyRequest): string {
  const incoming = request.headers[REQUEST_ID_HEADER];
  if (typeof incoming === "string" && incoming.length > 0) {
    return incoming;
  }
  if (Array.isArray(incoming) && incoming.length > 0) {
    return incoming[0];
  }
  return randomUUID();
}

export function registerRequestId(app: FastifyInstance): void {
  app.addHook("onRequest", async (request, reply) => {
    // request.id comes from Fastify's genReqId (see generateRequestId), so it
    // honours a client-supplied X-Request-Id header and falls back to a UUID.
    reply.header(REQUEST_ID_HEADER, request.id);
    request.log = request.log.child({ requestId: request.id });
  });
}
