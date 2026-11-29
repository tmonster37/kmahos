ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS manual_reconciliation_required BOOLEAN NOT NULL DEFAULT FALSE;
