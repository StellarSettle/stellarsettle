import { Pool } from 'pg';

export interface AuditLogEntry {
  eventType: string;
  shipmentId: string | null;
  actorAddress: string | null;
  timestamp: Date;
  ledgerSequence: number;
}

export class AuditLogRepository {
  constructor(private readonly pool: Pool) {}

  async insert(entry: AuditLogEntry): Promise<void> {
    await this.pool.query(
      `INSERT INTO audit_log (event_type, shipment_id, actor_address, timestamp, ledger_sequence)
       VALUES ($1, $2, $3, $4, $5)`,
      [
        entry.eventType,
        entry.shipmentId,
        entry.actorAddress,
        entry.timestamp,
        entry.ledgerSequence,
      ],
    );
  }

  async findByShipmentId(shipmentId: string): Promise<AuditLogEntry[]> {
    const result = await this.pool.query(
      `SELECT event_type, shipment_id, actor_address, timestamp, ledger_sequence
       FROM audit_log
       WHERE shipment_id = $1
       ORDER BY timestamp ASC`,
      [shipmentId],
    );
    return result.rows.map((row) => ({
      eventType: row.event_type,
      shipmentId: row.shipment_id,
      actorAddress: row.actor_address,
      timestamp: row.timestamp,
      ledgerSequence: row.ledger_sequence,
    }));
  }
}
