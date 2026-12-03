-- IronCore Fitness Supabase PostgreSQL Schema
-- Run this in the Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql)

-- 1. Enable UUID Extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Members Table
CREATE TABLE IF NOT EXISTS public.members (
    id TEXT PRIMARY KEY DEFAULT 'mem_' || replace(uuid_generate_v4()::text, '-', ''),
    name TEXT NOT NULL,
    phone TEXT NOT NULL UNIQUE,
    plan TEXT NOT NULL DEFAULT 'Standard Gym Plan',
    due_date DATE NOT NULL DEFAULT (CURRENT_DATE + INTERVAL '30 days'),
    streak_days INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL DEFAULT 'Due' CHECK (status IN ('Paid', 'Due', 'Overdue')),
    age INTEGER,
    height_cm NUMERIC(5, 1),
    target_weight_kg NUMERIC(5, 1) DEFAULT 70.0,
    fitness_goal TEXT DEFAULT 'Hypertrophy & Strength',
    emergency_contact TEXT,
    last_visit_date DATE,
    assigned_trainer TEXT DEFAULT 'Coach Vikram',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure columns exist on migrations
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS last_visit_date DATE;
ALTER TABLE public.members ADD COLUMN IF NOT EXISTS assigned_trainer TEXT DEFAULT 'Coach Vikram';

-- Index for phone lookups
CREATE INDEX IF NOT EXISTS idx_members_phone ON public.members (phone);

-- 3. Payments Table
CREATE TABLE IF NOT EXISTS public.payments (
    id TEXT PRIMARY KEY DEFAULT 'pay_' || replace(uuid_generate_v4()::text, '-', ''),
    payment_id TEXT NOT NULL UNIQUE,
    order_id TEXT DEFAULT '',
    amount NUMERIC(10, 2) NOT NULL,
    plan_name TEXT NOT NULL,
    member_phone TEXT,
    member_name TEXT,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'Captured',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index for payment lookups by member
CREATE INDEX IF NOT EXISTS idx_payments_member_phone ON public.payments (member_phone);

-- 4. Workouts & Sets Table
CREATE TABLE IF NOT EXISTS public.workouts (
    id TEXT PRIMARY KEY DEFAULT 'wkt_' || replace(uuid_generate_v4()::text, '-', ''),
    member_phone TEXT NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    exercise_name TEXT NOT NULL,
    muscle_group TEXT DEFAULT 'Full Body',
    sets JSONB DEFAULT '[]'::jsonb,
    total_volume_kg NUMERIC(10, 2) DEFAULT 0.0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workouts_member_phone ON public.workouts (member_phone);

-- 5. Attendance Logs Table (QR Gate & Portal Check-Ins)
CREATE TABLE IF NOT EXISTS public.attendance_logs (
    id TEXT PRIMARY KEY DEFAULT 'att_' || replace(uuid_generate_v4()::text, '-', ''),
    member_phone TEXT NOT NULL,
    member_name TEXT NOT NULL,
    date DATE NOT NULL DEFAULT CURRENT_DATE,
    time TEXT NOT NULL,
    check_out_time TEXT,
    duration_mins INTEGER,
    batch TEXT NOT NULL DEFAULT 'Morning',
    method TEXT DEFAULT 'QR',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure check-out columns exist on existing deployments
ALTER TABLE public.attendance_logs ADD COLUMN IF NOT EXISTS check_out_time TEXT;
ALTER TABLE public.attendance_logs ADD COLUMN IF NOT EXISTS duration_mins INTEGER;

CREATE INDEX IF NOT EXISTS idx_attendance_date ON public.attendance_logs (date);
CREATE INDEX IF NOT EXISTS idx_attendance_member_phone ON public.attendance_logs (member_phone);

-- 6. Diet Plans Table (Trainer Macro & Meal Builder)
CREATE TABLE IF NOT EXISTS public.diet_plans (
    id TEXT PRIMARY KEY DEFAULT 'diet_' || replace(uuid_generate_v4()::text, '-', ''),
    member_phone TEXT UNIQUE NOT NULL,
    member_name TEXT NOT NULL,
    goal TEXT DEFAULT 'Fat Loss & Lean Muscle',
    calories INTEGER NOT NULL DEFAULT 2000,
    protein_g INTEGER NOT NULL DEFAULT 150,
    carbs_g INTEGER NOT NULL DEFAULT 200,
    fat_g INTEGER NOT NULL DEFAULT 60,
    meals JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_diet_member_phone ON public.diet_plans (member_phone);

-- 7. Assigned Workouts Table (Trainer Daily Program)
CREATE TABLE IF NOT EXISTS public.assigned_workouts (
    id TEXT PRIMARY KEY DEFAULT 'asw_' || replace(uuid_generate_v4()::text, '-', ''),
    member_phone TEXT UNIQUE NOT NULL,
    member_name TEXT NOT NULL,
    title TEXT NOT NULL,
    trainer_name TEXT DEFAULT 'Coach Vikram',
    exercises JSONB NOT NULL DEFAULT '[]'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_assigned_workouts_phone ON public.assigned_workouts (member_phone);

-- 8. Row Level Security (RLS) Setup
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.workouts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attendance_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.diet_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assigned_workouts ENABLE ROW LEVEL SECURITY;

-- Allow read/write access for service role and public API (guarded by Next.js server)
DO $$
BEGIN
    DROP POLICY IF EXISTS "Public access policy members" ON public.members;
    CREATE POLICY "Public access policy members" ON public.members FOR ALL USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Public access policy payments" ON public.payments;
    CREATE POLICY "Public access policy payments" ON public.payments FOR ALL USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Public access policy workouts" ON public.workouts;
    CREATE POLICY "Public access policy workouts" ON public.workouts FOR ALL USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Public access policy attendance_logs" ON public.attendance_logs;
    CREATE POLICY "Public access policy attendance_logs" ON public.attendance_logs FOR ALL USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Public access policy diet_plans" ON public.diet_plans;
    CREATE POLICY "Public access policy diet_plans" ON public.diet_plans FOR ALL USING (true) WITH CHECK (true);

    DROP POLICY IF EXISTS "Public access policy assigned_workouts" ON public.assigned_workouts;
    CREATE POLICY "Public access policy assigned_workouts" ON public.assigned_workouts FOR ALL USING (true) WITH CHECK (true);
END $$;

-- 7. Seed Default Members for Demo
INSERT INTO public.members (id, name, phone, plan, due_date, streak_days, status, target_weight_kg, last_visit_date)
VALUES
    ('mem_kshitij', 'Kshitij Pilankar', '919004884885', 'Smart Athlete Pass', CURRENT_DATE + INTERVAL '25 days', 14, 'Paid', 70.0, CURRENT_DATE),
    ('mem_sneha', 'Sneha Pilankar', '919087799948', 'Smart Athlete Pass', CURRENT_DATE + INTERVAL '12 days', 20, 'Due', 62.0, CURRENT_DATE - INTERVAL '1 day'),
    ('mem_sachin', 'Sachin Pilankar', '919876543210', 'Smart Athlete Pass', CURRENT_DATE - INTERVAL '3 days', 18, 'Overdue', 75.0, CURRENT_DATE - INTERVAL '9 days'),
    ('mem_aman', 'Aman Sharma', '919876543211', 'Standard Gym Plan', CURRENT_DATE + INTERVAL '10 days', 24, 'Due', 68.0, CURRENT_DATE),
    ('mem_rohan', 'Rohan Verma', '919876543212', 'Standard Gym Plan', CURRENT_DATE - INTERVAL '1 day', 14, 'Overdue', 80.0, CURRENT_DATE - INTERVAL '11 days'),
    ('mem_patel', 'Sneha Patel', '919876543213', 'Smart Athlete Pass', CURRENT_DATE + INTERVAL '18 days', 31, 'Paid', 58.0, CURRENT_DATE),
    ('mem_vikram', 'Vikram Malhotra', '919876543214', 'Smart Athlete Pass', CURRENT_DATE - INTERVAL '7 days', 9, 'Overdue', 85.0, CURRENT_DATE - INTERVAL '15 days')
ON CONFLICT (phone) DO UPDATE 
SET plan = EXCLUDED.plan, status = EXCLUDED.status, last_visit_date = COALESCE(public.members.last_visit_date, EXCLUDED.last_visit_date), updated_at = NOW();
