import type { FastifyInstance } from "fastify";
import { sendError } from "./apiErrors.js";

export function registerHealthz(app: FastifyInstance, isRpcHealthy: () => boolean): void {
  app.get("/healthz", async (_request, reply) => {
    if (isRpcHealthy()) {
      return { status: "ok" };
    }
    return sendError(reply, 503, "rpc_unreachable", "Soroban RPC is unreachable; health is degraded");
  });
}