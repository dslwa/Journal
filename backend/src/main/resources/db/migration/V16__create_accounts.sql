-- Trades without an account belong to the user's main account (users.initial_balance).
CREATE TABLE accounts (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id         UUID             NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name            VARCHAR(80)      NOT NULL,
    initial_balance DOUBLE PRECISION NOT NULL,
    created_at      TIMESTAMP        NOT NULL DEFAULT now(),
    UNIQUE (user_id, name)
);

ALTER TABLE trades ADD COLUMN account_id UUID REFERENCES accounts(id) ON DELETE CASCADE;
-- Identifies an imported trade, so importing the same file again skips it
ALTER TABLE trades ADD COLUMN external_id VARCHAR(100);
CREATE UNIQUE INDEX idx_trades_account_external ON trades(account_id, external_id);
