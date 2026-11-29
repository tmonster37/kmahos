ALTER TABLE transactions
    ADD COLUMN IF NOT EXISTS bill_reference VARCHAR(120),
    ADD COLUMN IF NOT EXISTS payos_checkout_url TEXT,
    ADD COLUMN IF NOT EXISTS payos_qr_code TEXT,
    ADD COLUMN IF NOT EXISTS payos_bank_bin VARCHAR(20),
    ADD COLUMN IF NOT EXISTS payos_account_number VARCHAR(40),
    ADD COLUMN IF NOT EXISTS payos_account_name VARCHAR(150);

CREATE INDEX IF NOT EXISTS idx_txn_bill_reference_status
    ON transactions (bill_reference, status, created_at DESC)
    WHERE bill_reference IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS uq_txn_pending_bill_reference
    ON transactions (bill_reference)
    WHERE bill_reference IS NOT NULL AND status = 'PENDING';
