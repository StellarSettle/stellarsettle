-- Audit log for processed Soroban contract events
CREATE TABLE IF NOT EXISTS audit_log (
    id BIGSERIAL PRIMARY KEY,
    event_type TEXT NOT NULL,
    shipment_id TEXT,
    actor_address TEXT,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    ledger_sequence BIGINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_shipment_id ON audit_log (shipment_id);
CREATE INDEX IF NOT EXISTS idx_audit_log_event_type ON audit_log (event_type);
CREATE INDEX IF NOT EXISTS idx_audit_log_ledger_sequence ON audit_log (ledger_sequence);
