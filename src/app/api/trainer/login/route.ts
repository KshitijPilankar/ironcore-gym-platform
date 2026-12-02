import { NextResponse } from "next/server";
import crypto from "crypto";
import { createSignedToken } from "@/lib/auth-store";

function safeCompare(a: string, b: string): boolean {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(req: Request) {
    try {
        const body = await req.json().catch(() => ({}));
        const { email, password } = body;

        if (!email || !password) {
            return NextResponse.json(
                { error: "Trainer email and password are required." },
                { status: 400 }
            );
        }

        const expectedEmail = (process.env.TRAINER_EMAIL || "trainer@ironcore.fit").toLowerCase();
        const expectedPassword = process.env.TRAINER_PASSWORD || "trainer2026";

        const emailMatch = safeCompare(email.trim().toLowerCase(), expectedEmail);
        const passwordMatch = safeCompare(password, expectedPassword);

        if (!emailMatch || !passwordMatch) {
            return NextResponse.json(
                { error: "Invalid Trainer Email or Password." },
                { status: 401 }
            );
        }

        const trainerToken = createSignedToken({
            id: expectedEmail,
            role: "trainer",
        });

        const response = NextResponse.json({
            success: true,
            role: "trainer",
            trainerName: "Coach Vikram",
        });

        response.cookies.set({
            name: "ironcore_trainer_token",
            value: trainerToken,
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "lax",
            path: "/",
            maxAge: 7 * 24 * 60 * 60, // 7 days
        });

        return response;
    } catch (error: any) {
        console.error("Internal Server Error in trainer login:", error);
        return NextResponse.json(
            { error: "Internal server error occurred during trainer authentication." },
            { status: 500 }
        );
    }
}
