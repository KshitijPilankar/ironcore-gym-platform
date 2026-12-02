import { NextResponse } from 'next/server';
import { getDietPlanFromDb, saveDietPlanToDb, formatPhone91 } from '@/lib/db';

export async function GET(req: Request) {
    try {
        const { searchParams } = new URL(req.url);
        const phone = searchParams.get('phone') || undefined;
        const dietPlan = await getDietPlanFromDb(phone);
        return NextResponse.json({ success: true, dietPlan });
    } catch (err: any) {
        console.error('[GET Diet Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to fetch diet plan' },
            { status: 500 }
        );
    }
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const { memberPhone, memberName, goal, calories, proteinG, carbsG, fatG, meals } = body;

        if (!memberPhone || !memberName) {
            return NextResponse.json(
                { error: 'memberPhone and memberName are required.' },
                { status: 400 }
            );
        }

        const formattedPhone = formatPhone91(memberPhone) || memberPhone;
        const saved = await saveDietPlanToDb({
            id: `diet_${formattedPhone}`,
            memberPhone: formattedPhone,
            memberName: String(memberName).trim(),
            goal: goal || 'Fat Loss & Lean Muscle',
            calories: Number(calories) || 2000,
            proteinG: Number(proteinG) || 150,
            carbsG: Number(carbsG) || 200,
            fatG: Number(fatG) || 60,
            meals: Array.isArray(meals) ? meals : [],
        });

        return NextResponse.json({ success: true, dietPlan: saved });
    } catch (err: any) {
        console.error('[POST Diet Error]:', err);
        return NextResponse.json(
            { error: err.message || 'Failed to save diet plan' },
            { status: 500 }
        );
    }
}
