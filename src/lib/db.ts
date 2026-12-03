import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { PaymentTransaction, addPayment, getPayments } from './payment-store';

export interface MemberRecord {
    id: string;
    name: string;
    phone: string;
    plan: string;
    dueDate: string;
    streakDays: number;
    status: 'Due' | 'Paid' | 'Overdue';
    age?: number;
    heightCm?: number;
    targetWeightKg?: number;
    fitnessGoal?: string;
    emergencyContact?: string;
    lastVisitDate?: string;
    assignedTrainer?: string;
}

export interface DietMeal {
    slot: 'Breakfast' | 'Lunch' | 'Snack' | 'Dinner';
    title: string;
    items: string;
    calories: number;
    proteinG: number;
}

export interface DietPlanRecord {
    id: string;
    memberPhone: string;
    memberName: string;
    goal: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    meals: DietMeal[];
    updatedAt?: string;
}

export interface AssignedExerciseItem {
    id: string;
    name: string;
    sets: number;
    reps: string;
    notes?: string;
}

export interface AssignedWorkoutRecord {
    id: string;
    memberPhone: string;
    memberName: string;
    title: string;
    trainerName: string;
    exercises: AssignedExerciseItem[];
    updatedAt?: string;
}

export interface AttendanceRecord {
    id: string;
    memberPhone: string;
    memberName: string;
    date: string; // YYYY-MM-DD (IST)
    time: string; // e.g. 07:30 AM
    checkOutTime?: string; // e.g. 09:05 AM
    durationMins?: number;
    batch: 'Morning' | 'Evening';
    method: 'QR' | 'Portal' | 'Desk';
    createdAt?: string;
}

export interface WorkoutSetItem {
    setNumber: number;
    reps: number;
    weightKg: number;
    completed: boolean;
}

export interface WorkoutRecord {
    id: string;
    memberPhone: string;
    date: string; // YYYY-MM-DD
    exerciseName: string;
    muscleGroup?: string;
    sets: any[];
    totalVolumeKg: number;
    createdAt?: string;
}

function getIstDateOffset(offsetDays = 0): string {
    const now = new Date(Date.now() + offsetDays * 24 * 60 * 60 * 1000);
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);
}

export function normalizePhoneTen(phone: string): string {
    const clean = (phone || '').replace(/[^0-9]/g, '');
    return clean.length > 10 ? clean.slice(-10) : clean;
}

export function formatPhone91(phone: string): string {
    const ten = normalizePhoneTen(phone);
    return ten ? `91${ten}` : '';
}

// Global server-side fallback member store
let globalMembersStore: MemberRecord[] = [
    {
        id: 'mem_kshitij',
        name: 'Kshitij Pilankar',
        phone: '919004884885',
        plan: 'Smart Athlete Pass',
        dueDate: getIstDateOffset(24),
        streakDays: 14,
        status: 'Paid',
        age: 26,
        heightCm: 178,
        targetWeightKg: 70,
        fitnessGoal: 'Hypertrophy & Lean Bulk',
        emergencyContact: '+91 9087799948 (Sneha)',
        lastVisitDate: getIstDateOffset(0),
    },
    {
        id: 'mem_sneha',
        name: 'Sneha Pilankar',
        phone: '919087799948',
        plan: 'Smart Athlete Pass',
        dueDate: getIstDateOffset(10),
        streakDays: 20,
        status: 'Due',
        lastVisitDate: getIstDateOffset(-1),
    },
    {
        id: 'mem_sachin',
        name: 'Sachin Pilankar',
        phone: '919876543210',
        plan: 'Smart Athlete Pass',
        dueDate: getIstDateOffset(-3),
        streakDays: 18,
        status: 'Overdue',
        lastVisitDate: getIstDateOffset(-9),
    },
    {
        id: 'mem_aman',
        name: 'Aman Sharma',
        phone: '919876543211',
        plan: 'Standard Gym Plan',
        dueDate: getIstDateOffset(5),
        streakDays: 24,
        status: 'Due',
        lastVisitDate: getIstDateOffset(0),
    },
    {
        id: 'mem_rohan',
        name: 'Rohan Verma',
        phone: '919876543212',
        plan: 'Standard Gym Plan',
        dueDate: getIstDateOffset(14),
        streakDays: 11,
        status: 'Paid',
        lastVisitDate: getIstDateOffset(-11),
    },
    {
        id: 'mem_patel',
        name: 'Sneha Patel',
        phone: '919876543213',
        plan: 'Smart Athlete Pass',
        dueDate: getIstDateOffset(18),
        streakDays: 31,
        status: 'Paid',
        lastVisitDate: getIstDateOffset(0),
    },
    {
        id: 'mem_vikram',
        name: 'Vikram Malhotra',
        phone: '919876543214',
        plan: 'Smart Athlete Pass',
        dueDate: getIstDateOffset(-7),
        streakDays: 9,
        status: 'Overdue',
        lastVisitDate: getIstDateOffset(-15),
    },
];

// Global server-side fallback attendance store (seeded across 7 days for live chart + today feed)
const globalAttendanceStore: AttendanceRecord[] = [
    {
        id: 'att_demo_1',
        memberPhone: '919876543213',
        memberName: 'Sneha Patel',
        date: getIstDateOffset(0),
        time: '06:45 AM',
        batch: 'Morning',
        method: 'QR',
    },
    {
        id: 'att_demo_2',
        memberPhone: '919876543211',
        memberName: 'Aman Sharma',
        date: getIstDateOffset(0),
        time: '07:20 AM',
        batch: 'Morning',
        method: 'QR',
    },
    {
        id: 'att_demo_3',
        memberPhone: '919004884885',
        memberName: 'Kshitij Pilankar',
        date: getIstDateOffset(-1),
        time: '06:30 PM',
        batch: 'Evening',
        method: 'QR',
    },
    {
        id: 'att_demo_4',
        memberPhone: '919087799948',
        memberName: 'Sneha Pilankar',
        date: getIstDateOffset(-1),
        time: '07:10 AM',
        batch: 'Morning',
        method: 'QR',
    },
    {
        id: 'att_demo_5',
        memberPhone: '919876543213',
        memberName: 'Sneha Patel',
        date: getIstDateOffset(-2),
        time: '07:05 AM',
        batch: 'Morning',
        method: 'QR',
    },
    {
        id: 'att_demo_6',
        memberPhone: '919876543211',
        memberName: 'Aman Sharma',
        date: getIstDateOffset(-2),
        time: '07:45 AM',
        batch: 'Morning',
        method: 'QR',
    },
    {
        id: 'att_demo_7',
        memberPhone: '919004884885',
        memberName: 'Kshitij Pilankar',
        date: getIstDateOffset(-2),
        time: '07:15 PM',
        batch: 'Evening',
        method: 'Portal',
    },
    {
        id: 'att_demo_8',
        memberPhone: '919876543213',
        memberName: 'Sneha Patel',
        date: getIstDateOffset(-3),
        time: '06:55 AM',
        batch: 'Morning',
        method: 'QR',
    },
    {
        id: 'att_demo_9',
        memberPhone: '919087799948',
        memberName: 'Sneha Pilankar',
        date: getIstDateOffset(-4),
        time: '08:00 AM',
        batch: 'Morning',
        method: 'QR',
    },
    {
        id: 'att_demo_10',
        memberPhone: '919876543211',
        memberName: 'Aman Sharma',
        date: getIstDateOffset(-4),
        time: '06:40 PM',
        batch: 'Evening',
        method: 'QR',
    },
    {
        id: 'att_demo_11',
        memberPhone: '919004884885',
        memberName: 'Kshitij Pilankar',
        date: getIstDateOffset(-5),
        time: '07:35 PM',
        batch: 'Evening',
        method: 'QR',
    },
    {
        id: 'att_demo_12',
        memberPhone: '919876543213',
        memberName: 'Sneha Patel',
        date: getIstDateOffset(-6),
        time: '07:10 AM',
        batch: 'Morning',
        method: 'QR',
    },
];

// Global server-side fallback workouts store
const globalWorkoutsStore: WorkoutRecord[] = [];

function getSupabaseClient(): SupabaseClient | null {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
    const supabaseKey =
        process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseKey) {
        return null;
    }

    try {
        return createClient(supabaseUrl, supabaseKey, {
            auth: { persistSession: false },
        });
    } catch (err) {
        console.warn('[Supabase Init Warning]: Could not initialize client, using memory store', err);
        return null;
    }
}

/**
 * Fetch all members with Supabase cloud query & graceful server-memory fallback
 */
export async function getMembersFromDb(): Promise<MemberRecord[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
        return globalMembersStore;
    }

    try {
        const { data, error } = await supabase
            .from('members')
            .select('*')
            .order('created_at', { ascending: false });

        if (error || !data || data.length === 0) {
            return globalMembersStore;
        }

        return data.map((row) => ({
            id: row.id,
            name: row.name,
            phone: row.phone,
            plan: row.plan,
            dueDate: row.due_date,
            streakDays: row.streak_days || 1,
            status: row.status as 'Due' | 'Paid' | 'Overdue',
            age: row.age,
            heightCm: row.height_cm,
            targetWeightKg: row.target_weight_kg,
            fitnessGoal: row.fitness_goal,
            emergencyContact: row.emergency_contact,
            lastVisitDate: row.last_visit_date || undefined,
            assignedTrainer: row.assigned_trainer || 'Coach Vikram',
        }));
    } catch {
        return globalMembersStore;
    }
}

/**
 * Look up a single member by normalized 10-digit phone number
 */
export async function getMemberByPhoneFromDb(phone: string): Promise<MemberRecord | null> {
    const rawTen = normalizePhoneTen(phone);
    if (!rawTen) return null;

    const members = await getMembersFromDb();
    return (
        members.find((m) => normalizePhoneTen(m.phone) === rawTen) || null
    );
}

/**
 * Save or update member in Supabase with memory fallback.
 * Preserves optional/existing fields when partial data is supplied.
 */
export async function saveMemberToDb(
    member: Partial<MemberRecord> & { name: string; phone: string }
): Promise<MemberRecord> {
    const rawTen = normalizePhoneTen(member.phone);
    const formattedPhone = formatPhone91(member.phone) || member.phone;

    // Look up existing member in memory or DB to avoid accidentally overwriting streakDays/profile fields
    const existingMem = await getMemberByPhoneFromDb(formattedPhone);

    const merged: MemberRecord = {
        id: member.id || existingMem?.id || `mem_${formattedPhone}`,
        name: member.name || existingMem?.name || 'Athlete Member',
        phone: formattedPhone,
        plan: member.plan || existingMem?.plan || 'Standard Gym Plan',
        dueDate: member.dueDate || existingMem?.dueDate || getIstDateOffset(30),
        streakDays:
            typeof member.streakDays === 'number'
                ? member.streakDays
                : existingMem?.streakDays ?? 1,
        status: member.status || existingMem?.status || 'Due',
        age: member.age ?? existingMem?.age,
        heightCm: member.heightCm ?? existingMem?.heightCm,
        targetWeightKg: member.targetWeightKg ?? existingMem?.targetWeightKg,
        fitnessGoal: member.fitnessGoal ?? existingMem?.fitnessGoal,
        emergencyContact: member.emergencyContact ?? existingMem?.emergencyContact,
        lastVisitDate: member.lastVisitDate ?? existingMem?.lastVisitDate,
        assignedTrainer: member.assignedTrainer ?? existingMem?.assignedTrainer ?? 'Coach Vikram',
    };

    // 1. Update in-memory fallback
    const idx = globalMembersStore.findIndex(
        (m) => m.id === merged.id || normalizePhoneTen(m.phone) === rawTen
    );
    if (idx >= 0) {
        globalMembersStore[idx] = { ...globalMembersStore[idx], ...merged };
    } else {
        globalMembersStore.unshift(merged);
    }

    // 2. Try persisting to Supabase if configured
    const supabase = getSupabaseClient();
    if (!supabase) {
        return merged;
    }

    try {
        const payload = {
            id: merged.id,
            name: merged.name,
            phone: merged.phone,
            plan: merged.plan,
            due_date: merged.dueDate,
            streak_days: merged.streakDays,
            status: merged.status,
            age: merged.age ?? null,
            height_cm: merged.heightCm ?? null,
            target_weight_kg: merged.targetWeightKg ?? null,
            fitness_goal: merged.fitnessGoal ?? null,
            emergency_contact: merged.emergencyContact ?? null,
            last_visit_date: merged.lastVisitDate ?? null,
            assigned_trainer: merged.assignedTrainer || 'Coach Vikram',
            updated_at: new Date().toISOString(),
        };

        const { error } = await supabase
            .from('members')
            .upsert(payload, { onConflict: 'phone' });

        if (error) {
            console.warn('[Supabase Upsert Member Warning]:', error.message);
        }
    } catch (err) {
        console.warn('[Supabase Save Error]:', err);
    }

    return merged;
}

/**
 * Delete a member from DB
 */
export async function deleteMemberFromDb(id: string): Promise<boolean> {
    globalMembersStore = globalMembersStore.filter((m) => m.id !== id);

    const supabase = getSupabaseClient();
    if (!supabase) return true;

    try {
        await supabase.from('members').delete().eq('id', id);
        return true;
    } catch {
        return true;
    }
}

/**
 * Fetch all payment transactions
 */
export async function getPaymentsFromDb(): Promise<PaymentTransaction[]> {
    const supabase = getSupabaseClient();
    if (!supabase) {
        return getPayments();
    }

    try {
        const { data, error } = await supabase
            .from('payments')
            .select('*')
            .order('created_at', { ascending: false });

        if (error || !data || data.length === 0) {
            return getPayments();
        }

        return data.map((row) => ({
            id: row.id,
            paymentId: row.payment_id,
            orderId: row.order_id,
            amount: Number(row.amount),
            planName: row.plan_name,
            memberPhone: row.member_phone,
            memberName: row.member_name,
            date: row.date,
            time: row.time,
            status: row.status,
        }));
    } catch {
        return getPayments();
    }
}

/**
 * Save a payment to DB
 */
export async function savePaymentToDb(payment: PaymentTransaction): Promise<PaymentTransaction> {
    addPayment(payment);

    const supabase = getSupabaseClient();
    if (!supabase) return payment;

    try {
        await supabase.from('payments').upsert(
            {
                id: payment.id,
                payment_id: payment.paymentId,
                order_id: payment.orderId || '',
                amount: payment.amount,
                plan_name: payment.planName,
                member_phone: payment.memberPhone || '',
                member_name: payment.memberName || '',
                date: payment.date,
                time: payment.time,
                status: payment.status,
            },
            { onConflict: 'payment_id' }
        );
    } catch (err) {
        console.warn('[Supabase Payment Save Error]:', err);
    }

    return payment;
}

/**
 * Fetch attendance logs (optionally filtered by phone or date)
 */
export async function getAttendanceFromDb(filters?: {
    phone?: string;
    date?: string;
}): Promise<AttendanceRecord[]> {
    let records = globalAttendanceStore;
    const supabase = getSupabaseClient();

    if (supabase) {
        try {
            let query = supabase
                .from('attendance_logs')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(500);

            if (filters?.date) {
                query = query.eq('date', filters.date);
            }

            const { data, error } = await query;

            if (!error && data && data.length > 0) {
                records = data.map((row) => ({
                    id: row.id,
                    memberPhone: row.member_phone,
                    memberName: row.member_name,
                    date: row.date,
                    time: row.time,
                    checkOutTime: row.check_out_time || undefined,
                    durationMins: typeof row.duration_mins === 'number' ? row.duration_mins : undefined,
                    batch: (row.batch === 'Morning' || row.batch === 'Evening' ? row.batch : 'Morning'),
                    method: (row.method || 'QR') as 'QR' | 'Portal' | 'Desk',
                    createdAt: row.created_at,
                }));
            }
        } catch (err) {
            console.warn('[Supabase Attendance Read Warning]:', err);
        }
    }

    if (filters?.date) {
        records = records.filter((r) => r.date === filters.date);
    }
    if (filters?.phone) {
        const targetTen = normalizePhoneTen(filters.phone);
        records = records.filter((r) => normalizePhoneTen(r.memberPhone) === targetTen);
    }

    return records;
}

/**
 * Save a single attendance log record
 */
export async function saveAttendanceToDb(record: AttendanceRecord): Promise<AttendanceRecord> {
    const exists = globalAttendanceStore.some(
        (a) =>
            normalizePhoneTen(a.memberPhone) === normalizePhoneTen(record.memberPhone) &&
            a.date === record.date
    );
    if (!exists) {
        globalAttendanceStore.unshift(record);
    }

    const supabase = getSupabaseClient();
    if (!supabase) return record;

    try {
        const { error } = await supabase.from('attendance_logs').insert({
            id: record.id,
            member_phone: record.memberPhone,
            member_name: record.memberName,
            date: record.date,
            time: record.time,
            check_out_time: record.checkOutTime ?? null,
            duration_mins: record.durationMins ?? null,
            batch: record.batch,
            method: record.method || 'QR',
        });
        if (error) {
            console.warn('[Supabase Attendance Insert Warning]:', error.message);
        }
    } catch (err) {
        console.warn('[Supabase Attendance Save Error]:', err);
    }

    return record;
}

/**
 * Update an attendance log with check-out time and duration
 */
export async function updateAttendanceCheckOutInDb(
    id: string,
    phone: string,
    date: string,
    checkOutTime: string,
    durationMins: number
): Promise<AttendanceRecord | null> {
    const targetTen = normalizePhoneTen(phone);
    let updatedRecord: AttendanceRecord | null = null;

    const idx = globalAttendanceStore.findIndex(
        (a) =>
            a.id === id ||
            (normalizePhoneTen(a.memberPhone) === targetTen && a.date === date)
    );

    if (idx >= 0) {
        globalAttendanceStore[idx] = {
            ...globalAttendanceStore[idx],
            checkOutTime,
            durationMins,
        };
        updatedRecord = globalAttendanceStore[idx];
    }

    const supabase = getSupabaseClient();
    if (supabase) {
        try {
            const { data, error } = await supabase
                .from('attendance_logs')
                .update({
                    check_out_time: checkOutTime,
                    duration_mins: durationMins,
                })
                .eq('id', id)
                .select('*')
                .maybeSingle();

            if (error) {
                console.warn('[Supabase Attendance Check-Out Warning]:', error.message);
            } else if (data) {
                updatedRecord = {
                    id: data.id,
                    memberPhone: data.member_phone,
                    memberName: data.member_name,
                    date: data.date,
                    time: data.time,
                    checkOutTime: data.check_out_time || checkOutTime,
                    durationMins: typeof data.duration_mins === 'number' ? data.duration_mins : durationMins,
                    batch: (data.batch === 'Morning' || data.batch === 'Evening' ? data.batch : 'Morning'),
                    method: (data.method || 'QR') as 'QR' | 'Portal' | 'Desk',
                    createdAt: data.created_at,
                };
            }
        } catch (err) {
            console.warn('[Supabase Attendance Check-Out Error]:', err);
        }
    }

    return updatedRecord;
}

/**
 * Fetch workout logs for a member (or all recent)
 */
export async function getWorkoutsFromDb(phone?: string): Promise<WorkoutRecord[]> {
    let records = globalWorkoutsStore;
    const supabase = getSupabaseClient();

    if (supabase) {
        try {
            const { data, error } = await supabase
                .from('workouts')
                .select('*')
                .order('created_at', { ascending: false })
                .limit(200);

            if (!error && data && data.length > 0) {
                records = data.map((row) => ({
                    id: row.id,
                    memberPhone: row.member_phone,
                    date: row.date,
                    exerciseName: row.exercise_name,
                    muscleGroup: row.muscle_group,
                    sets: Array.isArray(row.sets) ? row.sets : [],
                    totalVolumeKg: Number(row.total_volume_kg) || 0,
                    createdAt: row.created_at,
                }));
            }
        } catch (err) {
            console.warn('[Supabase Workouts Read Warning]:', err);
        }
    }

    if (phone) {
        const targetTen = normalizePhoneTen(phone);
        records = records.filter((w) => normalizePhoneTen(w.memberPhone) === targetTen);
    }

    return records;
}

/**
 * Save a workout session/log to public.workouts
 */
export async function saveWorkoutToDb(workout: WorkoutRecord): Promise<WorkoutRecord> {
    const exists = globalWorkoutsStore.some((w) => w.id === workout.id);
    if (!exists) {
        globalWorkoutsStore.unshift(workout);
    }

    const supabase = getSupabaseClient();
    if (!supabase) return workout;

    try {
        const { error } = await supabase.from('workouts').upsert(
            {
                id: workout.id,
                member_phone: workout.memberPhone,
                date: workout.date,
                exercise_name: workout.exerciseName,
                muscle_group: workout.muscleGroup || 'Full Body',
                sets: workout.sets || [],
                total_volume_kg: workout.totalVolumeKg || 0,
            },
            { onConflict: 'id' }
        );
        if (error) {
            console.warn('[Supabase Workout Save Warning]:', error.message);
        }
    } catch (err) {
        console.warn('[Supabase Workout Save Error]:', err);
    }

    return workout;
}

// ============================================================================
// DIET PLANS & ASSIGNED WORKOUTS (PHASE B)
// ============================================================================

const globalDietPlansStore: DietPlanRecord[] = [
    {
        id: 'diet_919004884885',
        memberPhone: '919004884885',
        memberName: 'Kshitij Pilankar',
        goal: 'Hypertrophy & Lean Bulk',
        calories: 2600,
        proteinG: 175,
        carbsG: 320,
        fatG: 70,
        meals: [
            {
                slot: 'Breakfast',
                title: 'High-Protein Oats & Eggs',
                items: '80g Rolled Oats + 1 Scoop Whey + 4 Boiled Egg Whites + 1 Whole Egg + 1 Banana',
                calories: 650,
                proteinG: 48,
            },
            {
                slot: 'Lunch',
                title: 'Desi Muscle Plate',
                items: '200g Grilled Chicken Breast / Paneer + 200g Brown Rice + Dal Tadka + Cucumber Salad',
                calories: 780,
                proteinG: 52,
            },
            {
                slot: 'Snack',
                title: 'Pre-Workout Fuel',
                items: '2 Whole Wheat Toast + 2 tbsp Peanut Butter + Black Coffee + 1 Apple',
                calories: 420,
                proteinG: 18,
            },
            {
                slot: 'Dinner',
                title: 'Recovery Dinner',
                items: '200g Fish / Soya Chunks + 2 Multigrain Roti + Sautéed Veggies + 200g Curd',
                calories: 750,
                proteinG: 57,
            },
        ],
    },
];

const globalAssignedWorkoutsStore: AssignedWorkoutRecord[] = [
    {
        id: 'asw_919004884885',
        memberPhone: '919004884885',
        memberName: 'Kshitij Pilankar',
        title: 'Push Day — Chest, Shoulders & Triceps',
        trainerName: 'Coach Vikram',
        exercises: [
            { id: 'ex_1', name: 'Barbell Flat Bench Press', sets: 4, reps: '8-10 reps', notes: '2s eccentric pause' },
            { id: 'ex_2', name: 'Incline Dumbbell Press', sets: 3, reps: '10-12 reps' },
            { id: 'ex_3', name: 'Seated Dumbbell Shoulder Press', sets: 3, reps: '10 reps' },
            { id: 'ex_4', name: 'Cable Lateral Raises', sets: 4, reps: '15 reps', notes: 'Control the negative' },
            { id: 'ex_5', name: 'Triceps Rope Pushdown', sets: 3, reps: '12-15 reps' },
        ],
    },
];

export async function getDietPlanFromDb(phone?: string): Promise<DietPlanRecord | null> {
    const rawTen = phone ? normalizePhoneTen(phone) : '';
    const supabase = getSupabaseClient();

    if (supabase && rawTen) {
        try {
            const { data, error } = await supabase
                .from('diet_plans')
                .select('*')
                .ilike('member_phone', `%${rawTen}`)
                .limit(1);

            if (!error && data && data.length > 0) {
                const row = data[0];
                return {
                    id: row.id,
                    memberPhone: row.member_phone,
                    memberName: row.member_name,
                    goal: row.goal,
                    calories: Number(row.calories) || 2000,
                    proteinG: Number(row.protein_g) || 150,
                    carbsG: Number(row.carbs_g) || 200,
                    fatG: Number(row.fat_g) || 60,
                    meals: Array.isArray(row.meals) ? row.meals : [],
                    updatedAt: row.updated_at,
                };
            }
        } catch (err) {
            console.warn('[Supabase Diet Read Warning]:', err);
        }
    }

    if (!rawTen) return globalDietPlansStore[0] || null;
    return globalDietPlansStore.find((d) => normalizePhoneTen(d.memberPhone) === rawTen) || null;
}

export async function saveDietPlanToDb(plan: DietPlanRecord): Promise<DietPlanRecord> {
    const rawTen = normalizePhoneTen(plan.memberPhone);
    const formattedPhone = formatPhone91(plan.memberPhone) || plan.memberPhone;
    const normalized: DietPlanRecord = {
        ...plan,
        id: plan.id || `diet_${formattedPhone}`,
        memberPhone: formattedPhone,
        updatedAt: new Date().toISOString(),
    };

    const idx = globalDietPlansStore.findIndex((d) => normalizePhoneTen(d.memberPhone) === rawTen);
    if (idx >= 0) {
        globalDietPlansStore[idx] = normalized;
    } else {
        globalDietPlansStore.unshift(normalized);
    }

    const supabase = getSupabaseClient();
    if (!supabase) return normalized;

    try {
        const { error } = await supabase.from('diet_plans').upsert(
            {
                id: normalized.id,
                member_phone: normalized.memberPhone,
                member_name: normalized.memberName,
                goal: normalized.goal,
                calories: normalized.calories,
                protein_g: normalized.proteinG,
                carbs_g: normalized.carbsG,
                fat_g: normalized.fatG,
                meals: normalized.meals,
                updated_at: normalized.updatedAt,
            },
            { onConflict: 'member_phone' }
        );
        if (error) {
            console.warn('[Supabase Diet Save Warning]:', error.message);
        }
    } catch (err) {
        console.warn('[Supabase Diet Save Error]:', err);
    }

    return normalized;
}

export async function getAssignedWorkoutFromDb(phone?: string): Promise<AssignedWorkoutRecord | null> {
    const rawTen = phone ? normalizePhoneTen(phone) : '';
    const supabase = getSupabaseClient();

    if (supabase && rawTen) {
        try {
            const { data, error } = await supabase
                .from('assigned_workouts')
                .select('*')
                .ilike('member_phone', `%${rawTen}`)
                .limit(1);

            if (!error && data && data.length > 0) {
                const row = data[0];
                return {
                    id: row.id,
                    memberPhone: row.member_phone,
                    memberName: row.member_name,
                    title: row.title,
                    trainerName: row.trainer_name || 'Coach Vikram',
                    exercises: Array.isArray(row.exercises) ? row.exercises : [],
                    updatedAt: row.updated_at,
                };
            }
        } catch (err) {
            console.warn('[Supabase Assigned Workout Read Warning]:', err);
        }
    }

    if (!rawTen) return globalAssignedWorkoutsStore[0] || null;
    return globalAssignedWorkoutsStore.find((w) => normalizePhoneTen(w.memberPhone) === rawTen) || null;
}

export async function saveAssignedWorkoutToDb(
    workout: AssignedWorkoutRecord
): Promise<AssignedWorkoutRecord> {
    const rawTen = normalizePhoneTen(workout.memberPhone);
    const formattedPhone = formatPhone91(workout.memberPhone) || workout.memberPhone;
    const normalized: AssignedWorkoutRecord = {
        ...workout,
        id: workout.id || `asw_${formattedPhone}`,
        memberPhone: formattedPhone,
        trainerName: workout.trainerName || 'Coach Vikram',
        updatedAt: new Date().toISOString(),
    };

    const idx = globalAssignedWorkoutsStore.findIndex(
        (w) => normalizePhoneTen(w.memberPhone) === rawTen
    );
    if (idx >= 0) {
        globalAssignedWorkoutsStore[idx] = normalized;
    } else {
        globalAssignedWorkoutsStore.unshift(normalized);
    }

    const supabase = getSupabaseClient();
    if (!supabase) return normalized;

    try {
        const { error } = await supabase.from('assigned_workouts').upsert(
            {
                id: normalized.id,
                member_phone: normalized.memberPhone,
                member_name: normalized.memberName,
                title: normalized.title,
                trainer_name: normalized.trainerName,
                exercises: normalized.exercises,
                updated_at: normalized.updatedAt,
            },
            { onConflict: 'member_phone' }
        );
        if (error) {
            console.warn('[Supabase Assigned Workout Save Warning]:', error.message);
        }
    } catch (err) {
        console.warn('[Supabase Assigned Workout Save Error]:', err);
    }

    return normalized;
}

