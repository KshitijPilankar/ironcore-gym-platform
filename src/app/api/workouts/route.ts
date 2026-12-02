import { NextResponse } from 'next/server';
import { getWorkoutsFromDb, saveWorkoutToDb, formatPhone91, WorkoutRecord } from '@/lib/db';

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const phone = searchParams.get('phone') || undefined;
        const workouts = await getWorkoutsFromDb(phone);
        return NextResponse.json({ success: true, workouts });
    } catch (err: any) {
        console.error('[GET Workouts Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to fetch workouts' },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const {
            id,
            memberPhone,
            date,
            exerciseName,
            split,
            muscleGroup,
            sets,
            exercises,
            totalVolumeKg,
        } = body;

        if (!memberPhone) {
            return NextResponse.json({ error: 'memberPhone is required' }, { status: 400 });
        }

        const formattedPhone = formatPhone91(memberPhone) || memberPhone;
        const today = new Date().toISOString().split('T')[0];

        const resolvedName =
            exerciseName ||
            (Array.isArray(exercises) && exercises.length > 0
                ? `${split || 'Workout'}: ${exercises.map((e: any) => e.name).slice(0, 3).join(', ')}`
                : split || 'Gym Session');

        const workout: WorkoutRecord = {
            id: id || `wkt_${Date.now()}`,
            memberPhone: formattedPhone,
            date: date || today,
            exerciseName: resolvedName,
            muscleGroup: muscleGroup || split || 'Full Body',
            sets: Array.isArray(sets) ? sets : Array.isArray(exercises) ? exercises : [],
            totalVolumeKg: Number(totalVolumeKg) || 0,
        };

        const saved = await saveWorkoutToDb(workout);
        return NextResponse.json({ success: true, workout: saved });
    } catch (err: any) {
        console.error('[POST Workout Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to save workout' },
            { status: 500 }
        );
    }
}
