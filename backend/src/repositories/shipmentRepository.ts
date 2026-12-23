import type { DatabaseSync } from "node:sqlite";

export type ShipmentStateRow = {
  shipmentId: string;
  status: string;
  totalAmount: string | null;
  releasedAmount: string;
  milestoneCount: number;
  tags: string[];
  updatedAt: string;
};

type RawShipmentStateRow = Omit<ShipmentStateRow, "tags"> & { tags: string | null };

const parseTags = (raw: string | null | undefined): string[] => {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((tag): tag is string => typeof tag === "string");
  } catch {
    return [];
  }
};

const serializeTags = (tags: string[] | undefined): string => JSON.stringify(tags ?? []);

const toRow = (raw: RawShipmentStateRow): ShipmentStateRow => ({
  ...raw,
  tags: parseTags(raw.tags),
});

export class ShipmentRepository {
  constructor(private readonly db: DatabaseSync) {}

  upsert(row: Omit<ShipmentStateRow, "updatedAt" | "tags"> & { tags?: string[] }): void {
    this.db
      .prepare(
        `INSERT INTO shipment_state (shipment_id, status, total_amount, released_amount, milestone_count, tags)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(shipment_id) DO UPDATE SET
           status = excluded.status,
           total_amount = excluded.total_amount,
           released_amount = excluded.released_amount,
           milestone_count = excluded.milestone_count,
           tags = excluded.tags,
           updated_at = CURRENT_TIMESTAMP`,
      )
      .run(
        row.shipmentId,
        row.status,
        row.totalAmount,
        row.releasedAmount,
        row.milestoneCount,
        serializeTags(row.tags),
      );
  }

  get(shipmentId: string): ShipmentStateRow | undefined {
    const row = this.db
      .prepare(
        `SELECT shipment_id AS shipmentId, status, total_amount AS totalAmount,
                released_amount AS releasedAmount, milestone_count AS milestoneCount,
                tags, updated_at AS updatedAt
         FROM shipment_state WHERE shipment_id = ?`,
      )
      .get(shipmentId) as RawShipmentStateRow | undefined;
    return row ? toRow(row) : undefined;
  }

  list(limit = 50, offset = 0, tag?: string): ShipmentStateRow[] {
    if (tag !== undefined) {
      const rows = this.db
        .prepare(
          `SELECT shipment_id AS shipmentId, status, total_amount AS totalAmount,
                  released_amount AS releasedAmount, milestone_count AS milestoneCount,
                  tags, updated_at AS updatedAt
           FROM shipment_state ORDER BY updated_at DESC`,
        )
        .all() as RawShipmentStateRow[];
      return rows
        .map(toRow)
        .filter((row) => row.tags.includes(tag))
        .slice(offset, offset + limit);
    }
    const rows = this.db
      .prepare(
        `SELECT shipment_id AS shipmentId, status, total_amount AS totalAmount,
                released_amount AS releasedAmount, milestone_count AS milestoneCount,
                tags, updated_at AS updatedAt
         FROM shipment_state ORDER BY updated_at DESC LIMIT ? OFFSET ?`,
      )
      .all(limit, offset) as RawShipmentStateRow[];
    return rows.map(toRow);
  }
}