import { NextRequest, NextResponse } from "next/server";
import { createGateQrToken, verifySignedToken } from "@/lib/auth-store";

export async function GET(req: NextRequest) {
    try {
        const adminToken = req.cookies.get("ironcore_admin_token")?.value;
        const trainerToken = req.cookies.get("ironcore_trainer_token")?.value;

        const isAdmin = adminToken ? verifySignedToken(adminToken).valid : false;
        const isTrainer = trainerToken ? verifySignedToken(trainerToken).valid : false;

        if (!isAdmin && !isTrainer) {
            return NextResponse.json(
                { error: "Unauthorized: Admin or Trainer session required for Gate QR Kiosk." },
                { status: 401 }
            );
        }

        const { token, issuedAt, expiresAt } = createGateQrToken();

        return NextResponse.json(
            {
                success: true,
                token,
                issuedAt,
                expiresAt,
                refreshIntervalMs: 30000,
                ttlMs: 45000,
            },
            {
                headers: {
                    "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
                },
            }
        );
    } catch (err: any) {
        console.error("[GET QR Token Error]:", err);
        return NextResponse.json(
            { error: err?.message || "Failed to generate rotating gate QR token" },
            { status: 500 }
        );
    }
}
