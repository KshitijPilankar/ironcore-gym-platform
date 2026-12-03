import { NextResponse } from 'next/server';
import { getPaymentsFromDb } from '@/lib/db';
import { verifySignedToken } from '@/lib/auth-store';

export async function GET(req: Request) {
    try {
        // Payment history includes member names and phones: admin session required.
        const match = (req.headers.get('cookie') || '').match(/ironcore_admin_token=([^;]+)/);
        const session = match ? verifySignedToken(match[1]) : { valid: false, payload: undefined };
        if (!session.valid || session.payload?.role !== 'admin') {
            return NextResponse.json({ error: 'Unauthorized: Admin session required' }, { status: 401 });
        }

        const transactions = await getPaymentsFromDb();
        return NextResponse.json({ success: true, transactions });
    } catch (err: any) {
        console.error('[Get Transactions Error]:', err);
        return NextResponse.json({ error: 'Failed to fetch transactions' }, { status: 500 });
    }
}
