import { NextResponse } from 'next/server';
import { savePaymentToDb, saveMemberToDb, getMemberByPhoneFromDb } from '@/lib/db';
import { PaymentTransaction } from '@/lib/payment-store';
import { sendWelcomeWhatsAppMessage } from '@/lib/whatsapp';

function inferDurationDays(explicitDays: any, planName?: string): number {
    const parsed = Number(explicitDays);
    if (!isNaN(parsed) && parsed > 0) return parsed;
    const p = (planName || '').toLowerCase();
    if (p.includes('12 mahine') || p.includes('365') || p.includes('12m')) return 365;
    if (p.includes('3 mahine') || p.includes('90') || p.includes('3m')) return 90;
    return 30;
}

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const {
            paymentId,
            orderId,
            amount,
            planName,
            memberPhone,
            memberName,
            date,
            time,
            status,
            durationDays: rawDurationDays,
        } = body;

        if (!paymentId) {
            return NextResponse.json({ error: 'paymentId is required' }, { status: 400 });
        }

        const durationDays = inferDurationDays(rawDurationDays, planName);

        const tx: PaymentTransaction = {
            id: `pay_${Date.now()}`,
            paymentId,
            orderId: orderId || '',
            amount: Number(amount) || 0,
            planName: planName || 'Gym Membership',
            memberPhone: memberPhone || '',
            memberName: memberName || '',
            date: date || new Date().toISOString().split('T')[0],
            time: time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: status || 'Captured',
        };

        await savePaymentToDb(tx);

        // If member details are present, sync member status to Paid & preserve existing streakDays
        if (memberPhone && memberName) {
            const existingMember = await getMemberByPhoneFromDb(memberPhone);
            const nextDueDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)
                .toISOString()
                .split('T')[0];

            await saveMemberToDb({
                id: existingMember?.id || `mem_${memberPhone.replace(/[^0-9]/g, '')}`,
                name: memberName,
                phone: memberPhone,
                plan: planName || 'Smart Athlete Pass',
                dueDate: nextDueDate,
                streakDays: existingMember?.streakDays ?? 1,
                status: 'Paid',
            });

            // Trigger WhatsApp confirmation in background
            sendWelcomeWhatsAppMessage({
                phone: memberPhone,
                name: memberName,
                plan: planName || 'Smart Athlete Pass',
                amount: Number(amount) || 0,
                dueDate: nextDueDate,
                durationDays,
            }).catch(() => {});
        }

        return NextResponse.json({ success: true, transaction: tx });
    } catch (err: any) {
        console.error('[Record Payment Error]:', err);
        return NextResponse.json({ error: err.message || 'Failed to record payment' }, { status: 500 });
    }
}
