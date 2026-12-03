import { NextResponse } from 'next/server';
import {
    getAttendanceFromDb,
    saveAttendanceToDb,
    updateAttendanceCheckOutInDb,
    getMemberByPhoneFromDb,
    saveMemberToDb,
    formatPhone91,
    normalizePhoneTen,
    AttendanceRecord,
} from '@/lib/db';
import { verifyGateQrToken } from '@/lib/auth-store';

function getIstParts(): { date: string; time: string; batch: 'Morning' | 'Evening'; minutesOfDay: number } {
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

    const minuteStr = new Intl.DateTimeFormat('en-US', {
        timeZone: 'Asia/Kolkata',
        minute: 'numeric',
    }).format(now);

    const hour = parseInt(hourStr, 10) || 0;
    const minute = parseInt(minuteStr, 10) || 0;
    const batch: 'Morning' | 'Evening' = hour < 12 ? 'Morning' : 'Evening';

    return { date, time, batch, minutesOfDay: hour * 60 + minute };
}

function parseTimeToMinutes(timeStr?: string): number | null {
    if (!timeStr) return null;
    const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return null;

    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    const period = match[3].toUpperCase();

    if (period === 'PM' && hour < 12) hour += 12;
    if (period === 'AM' && hour === 12) hour = 0;

    return hour * 60 + minute;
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
        const { phone, name, method, qrToken, action } = body;

        const rawTen = normalizePhoneTen(phone || '');
        if (!rawTen || rawTen.length < 10) {
            return NextResponse.json(
                { error: 'Valid 10-digit phone number is required for attendance check-in.' },
                { status: 400 }
            );
        }

        const formattedPhone = formatPhone91(rawTen);
        const { date, time, batch, minutesOfDay } = getIstParts();

        const existingTodayLogs = await getAttendanceFromDb({ phone: formattedPhone, date });
        const existingMember = await getMemberByPhoneFromDb(formattedPhone);

        // 1. Explicit Check-Out button OR Smart Check-Out via live QR scan
        if (action === 'checkout') {
            if (existingTodayLogs.length === 0) {
                return NextResponse.json(
                    { error: 'No active check-in found for today to check out from.' },
                    { status: 400 }
                );
            }

            const todayRecord = existingTodayLogs[0];
            if (todayRecord.checkOutTime) {
                const memberLogs = await getAttendanceFromDb({ phone: formattedPhone });
                return NextResponse.json({
                    success: true,
                    alreadyCheckedIn: true,
                    alreadyCheckedOut: true,
                    message: 'Already checked out today!',
                    attendance: todayRecord,
                    member: existingMember,
                    attendanceLogs: memberLogs,
                });
            }

            const checkInMins = parseTimeToMinutes(todayRecord.time);
            const durationMins =
                checkInMins !== null ? Math.max(0, minutesOfDay - checkInMins) : 0;

            const updatedRecord = await updateAttendanceCheckOutInDb(
                todayRecord.id,
                formattedPhone,
                date,
                time,
                durationMins
            );
            const memberLogs = await getAttendanceFromDb({ phone: formattedPhone });

            return NextResponse.json({
                success: true,
                checkedOut: true,
                alreadyCheckedIn: true,
                attendance: updatedRecord || {
                    ...todayRecord,
                    checkOutTime: time,
                    durationMins,
                },
                member: existingMember,
                attendanceLogs: memberLogs,
            });
        }

        // 2. Member already checked in today
        if (existingTodayLogs.length > 0) {
            const todayRecord = existingTodayLogs[0];

            // Smart Check-Out when scanning a live QR again while still in gym
            if (!todayRecord.checkOutTime && qrToken) {
                const tokenCheck = verifyGateQrToken(qrToken, formattedPhone);
                if (!tokenCheck.valid) {
                    return NextResponse.json(
                        { error: tokenCheck.error || 'QR expired — please scan the live screen at reception' },
                        { status: 400 }
                    );
                }

                const checkInMins = parseTimeToMinutes(todayRecord.time);
                const durationMins =
                    checkInMins !== null ? Math.max(0, minutesOfDay - checkInMins) : 0;

                const updatedRecord = await updateAttendanceCheckOutInDb(
                    todayRecord.id,
                    formattedPhone,
                    date,
                    time,
                    durationMins
                );
                const memberLogs = await getAttendanceFromDb({ phone: formattedPhone });

                return NextResponse.json({
                    success: true,
                    checkedOut: true,
                    alreadyCheckedIn: true,
                    attendance: updatedRecord || {
                        ...todayRecord,
                        checkOutTime: time,
                        durationMins,
                    },
                    member: existingMember,
                    attendanceLogs: memberLogs,
                });
            }

            const memberLogs = await getAttendanceFromDb({ phone: formattedPhone });
            return NextResponse.json({
                success: true,
                alreadyCheckedIn: true,
                alreadyCheckedOut: Boolean(todayRecord.checkOutTime),
                message: todayRecord.checkOutTime
                    ? 'Already checked in and checked out today!'
                    : 'Already checked in today!',
                attendance: todayRecord,
                member: existingMember,
                attendanceLogs: memberLogs,
            });
        }

        // 3. New Check-In: Require and verify rotating HMAC Gate QR token
        const tokenCheck = verifyGateQrToken(qrToken, formattedPhone);
        if (!tokenCheck.valid) {
            return NextResponse.json(
                { error: tokenCheck.error || 'QR expired — please scan the live screen at reception' },
                { status: 400 }
            );
        }

        const resolvedName = name?.trim() || existingMember?.name || 'Athlete Member';
        const record: AttendanceRecord = {
            id: `att_${Date.now()}_${rawTen.slice(-4)}`,
            memberPhone: formattedPhone,
            memberName: resolvedName,
            date,
            time,
            batch,
            method: method === 'Portal' || method === 'Desk' ? method : 'QR',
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
            checkedOut: false,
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
