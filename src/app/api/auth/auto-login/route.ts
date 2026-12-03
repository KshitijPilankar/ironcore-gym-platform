import crypto from "crypto";
import { NextResponse } from "next/server";
import Razorpay from "razorpay";
import { createSignedToken } from "@/lib/auth-store";

// A payment can only be exchanged for a session shortly after it was made.
const PAYMENT_LOGIN_WINDOW_MS = 30 * 60 * 1000;

function unauthorized(error: string) {
    return NextResponse.json({ error }, { status: 401 });
}

function lastTenDigits(value: unknown): string {
    return String(value || "").replace(/[^0-9]/g, "").slice(-10);
}

/**
 * Issues a member session only for a verified Razorpay payment made for this phone:
 * 1. the checkout signature HMAC(order_id|payment_id, RAZORPAY_KEY_SECRET) must match,
 * 2. Razorpay must report the payment as authorized/captured against that order, recently,
 * 3. the server-created order's memberPhone note must match the requested phone.
 * Phone-only requests are rejected with 401.
 */
export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const { phone, name, paymentId, orderId, signature } = body;

        if (!phone || typeof phone !== "string") {
            return NextResponse.json(
                { error: "Phone number is required for auto-login." },
                { status: 400 }
            );
        }

        if (
            typeof paymentId !== "string" || !paymentId ||
            typeof orderId !== "string" || !orderId ||
            typeof signature !== "string" || !signature
        ) {
            return unauthorized("A verified payment is required for auto-login.");
        }

        const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;
        const keySecret = process.env.RAZORPAY_KEY_SECRET;
        if (!keyId || !keySecret) {
            console.error("[Auto-login Error]: Razorpay credentials are not configured");
            return unauthorized("Payment verification is unavailable.");
        }

        // 1. Verify Razorpay checkout signature (timing-safe)
        const expected = crypto
            .createHmac("sha256", keySecret)
            .update(`${orderId}|${paymentId}`)
            .digest("hex");
        const expectedBuf = Buffer.from(expected);
        const givenBuf = Buffer.from(signature);
        if (expectedBuf.length !== givenBuf.length || !crypto.timingSafeEqual(expectedBuf, givenBuf)) {
            return unauthorized("Payment signature is invalid.");
        }

        const tenDigit = lastTenDigits(phone);
        if (tenDigit.length !== 10) {
            return unauthorized("Payment does not match this phone number.");
        }

        // 2 + 3. Confirm with Razorpay that the payment is real, recent and belongs to this phone's order
        const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
        const [payment, order]: [any, any] = await Promise.all([
            razorpay.payments.fetch(paymentId),
            razorpay.orders.fetch(orderId),
        ]);

        const isPaid = payment?.status === "captured" || payment?.status === "authorized";
        const createdAtMs = Number(payment?.created_at) * 1000;
        const isRecent = Number.isFinite(createdAtMs) && Date.now() - createdAtMs <= PAYMENT_LOGIN_WINDOW_MS;

        if (!isPaid || payment?.order_id !== orderId || !isRecent) {
            return unauthorized("Payment could not be verified.");
        }
        if (lastTenDigits(order?.notes?.memberPhone) !== tenDigit) {
            return unauthorized("Payment does not match this phone number.");
        }

        const recipientPhone = `91${tenDigit}`;

        // Issue cryptographically signed member session token
        const token = createSignedToken({
            id: recipientPhone,
            role: "member",
        });

        const response = NextResponse.json({
            success: true,
            phone: recipientPhone,
            name: name || "Athlete Member",
            role: "member",
        });

        // Set HttpOnly member session cookie (7 days)
        response.cookies.set({
            name: "ironcore_member_token",
            value: token,
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 7 * 24 * 60 * 60,
        });

        return response;
    } catch (err: any) {
        console.error("[Auto-login Error]:", err);
        return unauthorized("Payment could not be verified.");
    }
}
