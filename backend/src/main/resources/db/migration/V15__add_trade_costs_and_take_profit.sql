-- commission is a cost (>= 0); swap is signed, negative when paid.
-- P&L = gross - commission + swap
ALTER TABLE trades ADD COLUMN commission DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE trades ADD COLUMN swap DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE trades ADD COLUMN take_profit DOUBLE PRECISION;
