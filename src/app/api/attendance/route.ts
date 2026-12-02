import { NextResponse } from 'next/server';
import {
    getAttendanceFromDb,
    saveAttendanceToDb,
    getMemberByPhoneFromDb,
    saveMemberToDb,
    formatPhone91,
    normalizePhoneTen,
    AttendanceRecord,
} from '@/lib/db';

function getIstParts(): { date: string; time: string; batch: 'Morning' | 'Evening' } {
    const now = new Date();
    const date = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).format(now);

    const time = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
    }).format(now);

    const hourStr = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        hour: 'numeric',
        hour12: false,
    }).format(now);

    const hour = parseInt(hourStr, 10);
    const batch: 'Morning' | 'Evening' = !isNaN(hour) && hour < 12 ? 'Morning' : 'Evening';

    return { date, time, batch };
}

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const phone = searchParams.get('phone') || undefined;
        const date = searchParams.get('date') || undefined;

        const attendance = await getAttendanceFromDb({ phone, date });
        return NextResponse.json({ success: true, attendance });
    } catch (err: any) {
        console.error('[GET Attendance Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to fetch attendance logs' },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const { phone, name, method } = body;

        const rawTen = normalizePhoneTen(phone || '');
        if (!rawTen || rawTen.length < 10) {
            return NextResponse.json(
                { error: 'Valid 10-digit phone number is required for attendance check-in.' },
                { status: 400 }
            );
        }

        const formattedPhone = formatPhone91(rawTen);
        const { date, time, batch } = getIstParts();

        // Check existing check-in for this member today
        const existingTodayLogs = await getAttendanceFromDb({ phone: formattedPhone, date });
        const existingMember = await getMemberByPhoneFromDb(formattedPhone);

        if (existingTodayLogs.length > 0) {
            const memberLogs = await getAttendanceFromDb({ phone: formattedPhone });
            return NextResponse.json({
                success: true,
                alreadyCheckedIn: true,
                message: 'Already checked in today!',
                attendance: existingTodayLogs[0],
                member: existingMember,
                attendanceLogs: memberLogs,
            });
        }

        const resolvedName = name?.trim() || existingMember?.name || 'Athlete Member';
        const record: AttendanceRecord = {
            id: `att_${Date.now()}_${rawTen.slice(-4)}`,
            memberPhone: formattedPhone,
            memberName: resolvedName,
            date,
            time,
            batch,
            method: (method === 'Portal' || method === 'Desk' ? method : 'QR'),
        };

        await saveAttendanceToDb(record);

        // Increment streak_days (+1) and update last_visit_date
        const nextStreak = (existingMember?.streakDays ?? 0) + 1;
        const updatedMember = await saveMemberToDb({
            id: existingMember?.id || `mem_${formattedPhone}`,
            name: resolvedName,
            phone: formattedPhone,
            plan: existingMember?.plan || 'Standard Gym Plan',
            dueDate: existingMember?.dueDate,
            streakDays: nextStreak,
            status: existingMember?.status || 'Due',
            lastVisitDate: date,
        });

        const memberLogs = await getAttendanceFromDb({ phone: formattedPhone });

        return NextResponse.json({
            success: true,
            alreadyCheckedIn: false,
            attendance: record,
            member: updatedMember,
            attendanceLogs: memberLogs,
        });
    } catch (err: any) {
        console.error('[POST Attendance Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to record attendance check-in' },
            { status: 500 }
        );
    }
}
