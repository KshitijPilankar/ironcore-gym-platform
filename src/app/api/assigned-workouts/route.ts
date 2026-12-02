import { NextResponse } from 'next/server';
import { getAssignedWorkoutFromDb, saveAssignedWorkoutToDb, formatPhone91 } from '@/lib/db';

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const phone = searchParams.get('phone') || undefined;
        const assignedWorkout = await getAssignedWorkoutFromDb(phone);
        return NextResponse.json({ success: true, assignedWorkout });
    } catch (err: any) {
        console.error('[GET Assigned Workout Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to fetch assigned workout' },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const { memberPhone, memberName, title, trainerName, exercises } = body;

        if (!memberPhone || !memberName || !title) {
            return NextResponse.json(
                { error: 'memberPhone, memberName, and title are required.' },
                { status: 400 }
            );
        }

        const formattedPhone = formatPhone91(memberPhone) || memberPhone;
        const saved = await saveAssignedWorkoutToDb({
            id: `asw_${formattedPhone}`,
            memberPhone: formattedPhone,
            memberName: String(memberName).trim(),
            title: String(title).trim(),
            trainerName: trainerName || 'Coach Vikram',
            exercises: Array.isArray(exercises) ? exercises : [],
        });

        return NextResponse.json({ success: true, assignedWorkout: saved });
    } catch (err: any) {
        console.error('[POST Assigned Workout Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to save assigned workout' },
            { status: 500 }
        );
    }
}
