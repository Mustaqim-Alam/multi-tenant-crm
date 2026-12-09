-- Migration 014: tasks
-- Dependency: organizations, leads, customers, deals, users
-- To-dos and follow-ups. CAN be standalone (no parent required).
-- Key difference from activities/notes: CHECK uses <= 1, not = 1.

-- Postgres has no CREATE TYPE IF NOT EXISTS: ignore "already exists" so the file can re-run
DO $$ BEGIN
    CREATE TYPE task_status AS ENUM (
    'pending', 'in_progress', 'completed', 'cancelled'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Postgres has no CREATE TYPE IF NOT EXISTS: ignore "already exists" so the file can re-run
DO $$ BEGIN
    CREATE TYPE task_priority AS ENUM ('low', 'medium', 'high');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS tasks (
    id              UUID          PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID          NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    lead_id         UUID          REFERENCES leads(id)     ON DELETE CASCADE,
    customer_id     UUID          REFERENCES customers(id) ON DELETE CASCADE,
    deal_id         UUID          REFERENCES deals(id)     ON DELETE CASCADE,
    assigned_to     UUID          REFERENCES users(id)     ON DELETE SET NULL,
    created_by      UUID          REFERENCES users(id)     ON DELETE SET NULL,
    title           VARCHAR(255)  NOT NULL,
    description     TEXT,
    status          task_status   NOT NULL DEFAULT 'pending',
    priority        task_priority NOT NULL DEFAULT 'medium',
    -- TIMESTAMPTZ (not DATE): a task deadline often has a specific time, unlike a deal's close date
    due_date        TIMESTAMPTZ,
    completed_at    TIMESTAMPTZ,
    created_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    updated_at      TIMESTAMPTZ   NOT NULL DEFAULT now(),
    deleted_at      TIMESTAMPTZ
);

-- <= 1 (not = 1): zero parents is allowed (standalone task), but two at once is not.
-- This is the one intentional difference from the activities/notes pattern.
ALTER TABLE tasks DROP CONSTRAINT IF EXISTS chk_tasks_max_one_parent;
ALTER TABLE tasks ADD CONSTRAINT chk_tasks_max_one_parent
    CHECK (
        (lead_id IS NOT NULL)::int +
        (customer_id IS NOT NULL)::int +
        (deal_id IS NOT NULL)::int <= 1
    );

CREATE INDEX IF NOT EXISTS idx_tasks_org         ON tasks (organization_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_to ON tasks (assigned_to);
CREATE INDEX IF NOT EXISTS idx_tasks_status      ON tasks (status);
CREATE INDEX IF NOT EXISTS idx_tasks_due_date    ON tasks (due_date);
