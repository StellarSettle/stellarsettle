import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { Pool } from 'pg';
import { processSorobanEvent } from '../src/services/sorobanEventProcessor';

const connectionString = process.env.DATABASE_URL;

describe('contract interaction audit log', () => {
  let pool: Pool;

  beforeAll(async () => {
    if (!connectionString) {
      throw new Error('DATABASE_URL must be set to run audit log integration tests');
    }
    pool = new Pool({ connectionString });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('inserts an audit_log row for every processed Soroban event', async () => {
    const shipmentId = `test-shipment-${Date.now()}`;
    const actor = 'GACTORADDRESS000000000000000000000000000000000000000000';
    const ledgerSequence = 123456;

    const event = {
      type: 'shipment_created',
      shipmentId,
      actor,
      ledgerSequence,
      timestamp: new Date().toISOString(),
    };

    await processSorobanEvent(event);

    const result = await pool.query(
      'SELECT event_type, shipment_id, actor_address, ledger_sequence, timestamp FROM audit_log WHERE shipment_id = $1',
      [shipmentId],
    );

    expect(result.rows).toHaveLength(1);
    expect(result.rows[0].event_type).toBe(event.type);
    expect(result.rows[0].shipment_id).toBe(shipmentId);
    expect(result.rows[0].actor_address).toBe(actor);
    expect(result.rows[0].ledger_sequence).toBe(ledgerSequence);
    expect(result.rows[0].timestamp).toBeTruthy();

    await pool.query('DELETE FROM audit_log WHERE shipment_id = $1', [shipmentId]);
  });
});
