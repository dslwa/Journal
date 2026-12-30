-- Months are stored as their first day.
CREATE TABLE budget_entries (
    id       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id  UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month    DATE           NOT NULL,
    section  VARCHAR(10)    NOT NULL CHECK (section IN ('INCOME', 'BUSINESS', 'PERSONAL', 'SAVING')),
    position INTEGER        NOT NULL,
    name     VARCHAR(80)    NOT NULL,
    amount   NUMERIC(14, 2) NOT NULL
);
CREATE INDEX idx_budget_entries_user_month ON budget_entries(user_id, month);

-- Amount to set aside each month. Applies until a later month has its own.
CREATE TABLE budget_goals (
    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    month   DATE           NOT NULL,
    amount  NUMERIC(14, 2) NOT NULL,
    UNIQUE (user_id, month)
);

-- Extra details of a place money is set aside in. Matched to SAVING entries by name.
CREATE TABLE savings_pots (
    id      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name    VARCHAR(80)    NOT NULL,
    opening NUMERIC(14, 2) NOT NULL DEFAULT 0,
    target  NUMERIC(14, 2)
);
CREATE UNIQUE INDEX idx_savings_pots_user_name ON savings_pots(user_id, lower(name));

-- What the pot was worth at the end of a month
CREATE TABLE savings_pot_values (
    pot_id UUID           NOT NULL REFERENCES savings_pots(id) ON DELETE CASCADE,
    month  DATE           NOT NULL,
    amount NUMERIC(14, 2) NOT NULL,
    PRIMARY KEY (pot_id, month)
);
