import type { FastifyInstance } from "fastify";
import type { DatabaseSync } from "node:sqlite";

export function registerPublicShipments(app: FastifyInstance, database: DatabaseSync): void {
  app.get<{ Params: { id: string } }>("/v1/api/public/shipments/:id", {
    config: { rateLimit: { max: 100, timeWindow: 60_000 } },
    schema: {
      tags: ["public"],
      response: { 200: { type: "object", properties: { shipmentId: { type: "string" }, status: { type: "string" }, milestoneCount: { type: "integer" }, updatedAt: { type: "string" }, tags: { type: "array", items: { type: "string" } } }, required: ["shipmentId", "status", "milestoneCount", "updatedAt", "tags"] } },
    },
  }, async (request, reply) => {
    const row = database.prepare(`SELECT shipment_id AS shipmentId, status, milestone_count AS milestoneCount, updated_at AS updatedAt, tags FROM shipment_state WHERE shipment_id = ?`).get(request.params.id) as { shipmentId: string; status: string; milestoneCount: number; updatedAt: string; tags?: string | null } | undefined;
    if (!row) return reply.code(404).send({ error: "shipment_not_found" });
    let tags: string[] = [];
    if (typeof row.tags === "string" && row.tags.length > 0) {
      try {
        const parsed = JSON.parse(row.tags);
        if (Array.isArray(parsed)) tags = parsed.filter((tag): tag is string => typeof tag === "string");
      } catch {
        tags = [];
      }
    }
    return { shipmentId: row.shipmentId, status: row.status, milestoneCount: row.milestoneCount, updatedAt: row.updatedAt, tags };
  });
}