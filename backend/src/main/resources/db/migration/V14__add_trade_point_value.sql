-- Account-currency value of a 1.0 price move for one unit of position size.
-- 1 for shares, 20 for NQ, 1/rate for USDJPY. Existing trades keep their current P&L.
ALTER TABLE trades ADD COLUMN point_value DOUBLE PRECISION NOT NULL DEFAULT 1;
