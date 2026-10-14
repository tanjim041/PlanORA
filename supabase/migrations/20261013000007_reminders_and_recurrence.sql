-- ============================================================================
-- Migration: 20261013000007_reminders_and_recurrence.sql
-- Description: Prompt 10 - Recurrence Rules, Occurrences, Scheduled Reminders,
--              Push Subscriptions, and In-App Notifications History.
-- ============================================================================

-- 1. Extend tasks table for recurrence and rich reminder configuration
ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS is_recurring BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS reminder_offset INTEGER DEFAULT NULL,
  ADD COLUMN IF NOT EXISTS reminder_channel TEXT DEFAULT 'both' CHECK (reminder_channel IN ('in_app', 'push', 'both'));

-- 2. Recurrence Rules Table
CREATE TABLE IF NOT EXISTS recurrence_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekdays', 'weekly', 'monthly', 'yearly', 'custom')),
  interval_val INTEGER NOT NULL DEFAULT 1,
  days_of_week INTEGER[] DEFAULT NULL,
  day_of_month INTEGER DEFAULT NULL,
  month_of_year INTEGER DEFAULT NULL,
  end_type TEXT NOT NULL DEFAULT 'never' CHECK (end_type IN ('never', 'on_date', 'after_count')),
  end_date DATE DEFAULT NULL,
  end_count INTEGER DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_task_recurrence_rule UNIQUE (task_id)
);

CREATE INDEX IF NOT EXISTS idx_recurrence_rules_user_id ON recurrence_rules(user_id);
CREATE INDEX IF NOT EXISTS idx_recurrence_rules_task_id ON recurrence_rules(task_id);

-- 3. Task Occurrences Table (Independent completion, skipping, and date overrides)
CREATE TABLE IF NOT EXISTS task_occurrences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  occurrence_date DATE NOT NULL,
  due_time TEXT DEFAULT NULL,
  completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ DEFAULT NULL,
  skipped BOOLEAN NOT NULL DEFAULT false,
  title_override TEXT DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  CONSTRAINT unique_task_occurrence_date UNIQUE (task_id, occurrence_date)
);

CREATE INDEX IF NOT EXISTS idx_task_occurrences_user_date ON task_occurrences(user_id, occurrence_date);
CREATE INDEX IF NOT EXISTS idx_task_occurrences_task_id ON task_occurrences(task_id);

-- 4. Scheduled Reminder Jobs Table (Outbox for in-app & web push reminders)
CREATE TABLE IF NOT EXISTS reminder_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  occurrence_id UUID REFERENCES task_occurrences(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  remind_at TIMESTAMPTZ NOT NULL,
  offset_minutes INTEGER NOT NULL DEFAULT 0,
  channel TEXT NOT NULL DEFAULT 'both' CHECK (channel IN ('in_app', 'push', 'both')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'processing', 'delivered', 'failed', 'cancelled')),
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT DEFAULT NULL,
  delivered_at TIMESTAMPTZ DEFAULT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_reminder_jobs_status_remind_at ON reminder_jobs(status, remind_at);
CREATE INDEX IF NOT EXISTS idx_reminder_jobs_user_id ON reminder_jobs(user_id);
CREATE INDEX IF NOT EXISTS idx_reminder_jobs_task_id ON reminder_jobs(task_id);

-- 5. Web Push Subscriptions Table
CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT DEFAULT NULL,
  last_used_at TIMESTAMPTZ DEFAULT timezone('utc', now()),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user_id ON push_subscriptions(user_id);

-- 6. In-App Notifications History Table
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID REFERENCES tasks(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  type TEXT NOT NULL DEFAULT 'reminder' CHECK (type IN ('reminder', 'deadline', 'overdue', 'sync', 'system')),
  read BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications(user_id, read, created_at DESC);

-- ============================================================================
-- Row Level Security (RLS) Policies
-- ============================================================================

ALTER TABLE recurrence_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE task_occurrences ENABLE ROW LEVEL SECURITY;
ALTER TABLE reminder_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Recurrence Rules RLS
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own recurrence rules" ON recurrence_rules;
  CREATE POLICY "Users can manage own recurrence rules"
    ON recurrence_rules FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

-- Task Occurrences RLS
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own task occurrences" ON task_occurrences;
  CREATE POLICY "Users can manage own task occurrences"
    ON task_occurrences FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

-- Reminder Jobs RLS
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own reminder jobs" ON reminder_jobs;
  CREATE POLICY "Users can manage own reminder jobs"
    ON reminder_jobs FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

-- Push Subscriptions RLS
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own push subscriptions" ON push_subscriptions;
  CREATE POLICY "Users can manage own push subscriptions"
    ON push_subscriptions FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;

-- Notifications RLS
DO $$ BEGIN
  DROP POLICY IF EXISTS "Users can manage own notifications" ON notifications;
  CREATE POLICY "Users can manage own notifications"
    ON notifications FOR ALL
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);
END $$;
