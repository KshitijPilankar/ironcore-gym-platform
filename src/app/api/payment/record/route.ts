import crypto from 'crypto';
import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { savePaymentToDb, saveMemberToDb, getMemberByPhoneFromDb } from '@/lib/db';
import { PaymentTransaction } from '@/lib/payment-store';
import { sendWelcomeWhatsAppMessage } from '@/lib/whatsapp';
import { verifySignedToken } from '@/lib/auth-store';

// A checkout payment can only be recorded through this route shortly after it was made.
const PAYMENT_RECORD_WINDOW_MS = 30 * 60 * 1000;

function unauthorized(error: string) {
    return NextResponse.json({ error }, { status: 401 });
}

function inferDurationDays(explicitDays: any, planName?: string): number {
    const parsed = Number(explicitDays);
    if (!isNaN(parsed) && parsed > 0) return parsed;
    const p = (planName || '').toLowerCase();
    if (p.includes('12 mahine') || p.includes('365') || p.includes('12m')) return 365;
    if (p.includes('3 mahine') || p.includes('90') || p.includes('3m')) return 90;
    return 30;
}

function isAdminRequest(req: Request): boolean {
    const match = (req.headers.get('cookie') || '').match(/ironcore_admin_token=([^;]+)/);
    if (!match) return false;
    const session = verifySignedToken(match[1]);
    return session.valid && session.payload?.role === 'admin';
}

type RecordInput = {
    tx: PaymentTransaction;
    durationDays: number;
};

/**
 * Builds the transaction from a verified Razorpay checkout payment:
 * 1. the checkout signature HMAC(order_id|payment_id, RAZORPAY_KEY_SECRET) must match,
 * 2. Razorpay must report the payment as authorized/captured against that order, recently.
 * Amount, plan, duration and member details come from Razorpay and the server-created
 * order's notes, never from the request body. Returns null when verification fails.
 */
async function verifyCheckoutPayment(body: any): Promise<RecordInput | null> {
    const { paymentId, orderId, signature } = body;
    if (
        typeof paymentId !== 'string' || !paymentId ||
        typeof orderId !== 'string' || !orderId ||
        typeof signature !== 'string' || !signature
    ) {
        return null;
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
    const keySecret = process.env.RAZORPAY_KEY_SECRET;
    if (!keyId || !keySecret) {
        console.error('[Record Payment Error]: Razorpay credentials are not configured');
        return null;
    }

    const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
    const expectedBuf = Buffer.from(expected);
    const givenBuf = Buffer.from(signature);
    if (expectedBuf.length !== givenBuf.length || !crypto.timingSafeEqual(expectedBuf, givenBuf)) {
        return null;
    }

    const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
    let payment: any;
    let order: any;
    try {
        [payment, order] = await Promise.all([
            razorpay.payments.fetch(paymentId),
            razorpay.orders.fetch(orderId),
        ]);
    } catch (err) {
        console.error('[Record Payment Error]: Razorpay lookup failed', err);
        return null;
    }

    const isPaid = payment?.status === 'captured' || payment?.status === 'authorized';
    const createdAtMs = Number(payment?.created_at) * 1000;
    const isRecent = Number.isFinite(createdAtMs) && Date.now() - createdAtMs <= PAYMENT_RECORD_WINDOW_MS;
    if (!isPaid || payment?.order_id !== orderId || order?.id !== orderId || !isRecent) {
        return null;
    }

    const notes = order?.notes || {};
    const planName = notes.planName || 'Gym Membership';
    const now = new Date();

    return {
        durationDays: inferDurationDays(notes.durationDays, planName),
        tx: {
            id: `pay_${Date.now()}`,
            paymentId,
            orderId,
            amount: Number(payment.amount) / 100,
            planName,
            memberPhone: notes.memberPhone || '',
            memberName: notes.memberName || '',
            date: now.toISOString().split('T')[0],
            time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            status: 'Captured',
        },
    };
}

/** Cash/desk payments entered by a signed-in admin (admin CRM "record cash payment"). */
function adminDeskPayment(body: any): RecordInput | null {
    const { paymentId, orderId, amount, planName, memberPhone, memberName, date, time, status } = body;
    if (typeof paymentId !== 'string' || !paymentId) return null;

    return {
        durationDays: inferDurationDays(body.durationDays, planName),
        tx: {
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
        },
    };
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));

        // Razorpay checkout payments must carry a valid signature; only an admin session
        // may record a payment without one (cash desk).
        const hasCheckoutProof = Boolean(body?.signature);
        let input: RecordInput | null = null;
        if (hasCheckoutProof) {
            input = await verifyCheckoutPayment(body);
        } else if (isAdminRequest(req)) {
            input = adminDeskPayment(body);
        }

        if (!input) {
            return unauthorized('Payment could not be verified.');
        }

        const { tx, durationDays } = input;
        await savePaymentToDb(tx);

        // Sync member status to Paid & preserve existing streakDays
        if (tx.memberPhone && tx.memberName) {
            const existingMember = await getMemberByPhoneFromDb(tx.memberPhone);
            const nextDueDate = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)
                .toISOString()
                .split('T')[0];

            await saveMemberToDb({
                id: existingMember?.id || `mem_${tx.memberPhone.replace(/[^0-9]/g, '')}`,
                name: tx.memberName,
                phone: tx.memberPhone,
                plan: tx.planName || 'Smart Athlete Pass',
                dueDate: nextDueDate,
                streakDays: existingMember?.streakDays ?? 1,
                status: 'Paid',
            });

            // Trigger WhatsApp confirmation in background
            sendWelcomeWhatsAppMessage({
                phone: tx.memberPhone,
                name: tx.memberName,
                plan: tx.planName || 'Smart Athlete Pass',
                amount: tx.amount,
                dueDate: nextDueDate,
                durationDays,
            }).catch(() => {});
        }

        return NextResponse.json({ success: true, transaction: tx });
    } catch (err: any) {
        console.error('[Record Payment Error]:', err);
        return NextResponse.json({ error: 'Failed to record payment' }, { status: 500 });
    }
}
