"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { currentGym } from "@/gymConfig";

interface Member {
    id: string;
    name: string;
    phone: string;
    plan: string;
    dueDate: string;
    streakDays: number;
    status: "Due" | "Paid" | "Overdue";
}

export default function MemberLoginPage() {
    const router = useRouter();

    // Step state: 'PHONE' | 'OTP'
    const [authStep, setAuthStep] = useState<"PHONE" | "OTP">("PHONE");

    // Inputs
    const [phone, setPhone] = useState("9004884885");
    const [otpInput, setOtpInput] = useState("");

    // UI state
    const [errorMsg, setErrorMsg] = useState("");
    const [successMsg, setSuccessMsg] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [countdown, setCountdown] = useState(30);
    const [canResend, setCanResend] = useState(false);

    // Resend OTP Countdown timer
    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (authStep === "OTP" && countdown > 0) {
            timer = setInterval(() => {
                setCountdown((prev) => prev - 1);
            }, 1000);
        } else if (countdown === 0) {
            setCanResend(true);
        }
        return () => clearInterval(timer);
    }, [authStep, countdown]);

    // Step 1: Validate 10-Digit Mobile & Send Real WhatsApp OTP (Server-Generated)
    const handleSendOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg("");
        setSuccessMsg("");

        const cleanPhone = phone.replace(/[^0-9]/g, "");

        // 10-Digit Legitimate Indian Mobile Format Validation
        const indianMobileRegex = /^[6-9]\d{9}$/;
        if (!indianMobileRegex.test(cleanPhone)) {
            setErrorMsg("Kripya 10 digits ka valid mobile number enter karein (6, 7, 8, 9 se start hona chahiye).");
            return;
        }

        setIsLoading(true);

        try {
            const res = await fetch("/api/auth/send-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ phone: cleanPhone }),
            });

            const data = await res.json();

            if (res.ok && data.success) {
                setAuthStep("OTP");
                setCountdown(30);
                setCanResend(false);
                setSuccessMsg("✓ WhatsApp par real OTP code bhej diya gaya hai! Chat check karein.");
            } else {
                setErrorMsg(data.error || "Meta WhatsApp se message bhejne me dikkat aayi.");
            }
        } catch {
            setErrorMsg("Backend server tak request nahi pahunch saki. Terminal check karein.");
        } finally {
            setIsLoading(false);
        }
    };

    // Step 2: Verify Real OTP via Server-Side API (No Client Backdoor)
    const handleVerifyOtp = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg("");
        setIsLoading(true);

        const cleanPhone = phone.replace(/[^0-9]/g, "");

        try {
            const res = await fetch("/api/auth/verify-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ phone: cleanPhone, otp: otpInput.trim() }),
            });

            const data = await res.json();

            if (res.ok && data.success) {
                let membersList: Member[] = [];

                // 1. Fetch live DB roster so fresh devices get real Paid status & dueDate
                try {
                    const dbRes = await fetch("/api/members");
                    const dbData = await dbRes.json();
                    if (dbRes.ok && Array.isArray(dbData?.members) && dbData.members.length > 0) {
                        membersList = dbData.members;
                        localStorage.setItem("ironcore_members_db", JSON.stringify(membersList));
                    }
                } catch {
                    // fallback to localStorage if API fetch fails
                }

                if (membersList.length === 0) {
                    const storedMembers = localStorage.getItem("ironcore_members_db");
                    if (storedMembers) {
                        try {
                            membersList = JSON.parse(storedMembers);
                        } catch {
                            membersList = [];
                        }
                    }
                }

                const matchedMember = membersList.find((m) => {
                    const mClean = (m.phone || "").replace(/[^0-9]/g, "").slice(-10);
                    return mClean === cleanPhone;
                });

                const activeUser: Member = matchedMember || {
                    id: `mem_91${cleanPhone}`,
                    name: cleanPhone.endsWith("84885") ? "Kshitij Pilankar" : "Athlete Member",
                    phone: `91${cleanPhone}`,
                    plan: "Smart Athlete Pass",
                    dueDate: "2026-11-20",
                    streakDays: 1,
                    status: "Due",
                };

                localStorage.setItem("ironcore_active_member", JSON.stringify(activeUser));
                localStorage.setItem("ironcore_member_session", "authenticated");

                router.push("/portal");
            } else {
                setErrorMsg(data.error || "Galat OTP! Kripya WhatsApp par aaya hua 4-digit code enter karein.");
            }
        } catch {
            setErrorMsg("Server verification failed. Please try again.");
        } finally {
            setIsLoading(false);
        }
    };

    // Resend Real OTP Handler (Server-Generated)
    const handleResendOtp = async () => {
        if (!canResend) return;
        setErrorMsg("");
        setIsLoading(true);

        const cleanPhone = phone.replace(/[^0-9]/g, "");

        try {
            const res = await fetch("/api/auth/send-otp", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ phone: cleanPhone }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setCountdown(30);
                setCanResend(false);
                setSuccessMsg("✓ Naya WhatsApp OTP deliver ho gaya hai!");
            } else {
                setErrorMsg(data.error || "Resend failed.");
            }
        } catch {
            setErrorMsg("Network error during resend.");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-surface-subtle text-ink flex flex-col justify-between p-6 font-sans">
            {/* Top Navbar */}
            <div className="max-w-md mx-auto w-full flex items-center justify-between">
                <Link href="/" className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-primary-soft border border-primary/30 flex items-center justify-center text-sm font-semibold text-primary-ink">
                        IC
                    </div>
                    <span className="font-semibold text-sm tracking-wider uppercase">
                        {currentGym.name}
                    </span>
                </Link>
                <div className="flex items-center gap-3">
                    <Link
                        href="/trainer/login"
                        className="text-xs text-ink-subtle hover:text-primary-ink transition font-mono"
                    >
                        Trainer Portal →
                    </Link>
                    <Link
                        href="/admin/login"
                        className="text-xs text-ink-subtle hover:text-ink-muted transition font-mono"
                    >
                        Admin Portal →
                    </Link>
                </div>
            </div>

            {/* Main Authentication Card */}
            <div className="max-w-md mx-auto w-full bg-surface border border-line rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
                <div className="space-y-1.5 text-center">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-primary-ink font-bold">
                        Athlete Access Gateway
                    </span>
                    <h1 className="text-2xl font-semibold tracking-tight text-ink uppercase">
                        Member Sign In
                    </h1>
                    <p className="text-xs text-ink-muted">
                        {authStep === "PHONE"
                            ? "Apna registered 10-digit WhatsApp number enter karke real OTP mangwayein."
                            : `+91 ${phone} par bheja gaya 4-digit verification code enter karein.`}
                    </p>
                </div>

                {/* Error Alert */}
                {errorMsg && (
                    <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger-ink text-xs font-semibold text-center leading-relaxed">
                        {errorMsg}
                    </div>
                )}

                {/* Success Alert */}
                {successMsg && (
                    <div className="p-3 rounded-xl bg-primary-soft border border-primary/30 text-primary-ink text-xs font-semibold text-center leading-relaxed">
                        {successMsg}
                    </div>
                )}

                {/* STEP 1: ONLY PHONE NUMBER FIELD */}
                {authStep === "PHONE" && (
                    <form onSubmit={handleSendOtp} className="space-y-4 text-xs">
                        <div>
                            <label className="text-ink-muted font-semibold block mb-1.5">
                                Registered WhatsApp Mobile Number
                            </label>
                            <div className="relative flex items-center">
                                <span className="absolute left-3.5 text-xs font-mono text-ink-muted border-r border-line-strong pr-2">
                                    +91
                                </span>
                                <input
                                    type="tel"
                                    maxLength={10}
                                    required
                                    placeholder="9004884885"
                                    value={phone}
                                    onChange={(e) => {
                                        const onlyNums = e.target.value.replace(/[^0-9]/g, "");
                                        setPhone(onlyNums);
                                    }}
                                    className="w-full bg-surface-subtle border border-line rounded-xl pl-16 pr-4 py-3 text-ink placeholder-ink-subtle focus:outline-none focus:border-primary text-sm font-mono tracking-wider"
                                />
                            </div>
                            <span className="text-[11px] text-ink-subtle font-mono mt-1 block">
                                Verified number: 9004884885
                            </span>
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading || phone.length !== 10}
                            className="w-full py-3.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                        >
                            {isLoading ? "Connecting to Meta API..." : "Send WhatsApp OTP →"}
                        </button>
                    </form>
                )}

                {/* STEP 2: ONLY OTP FIELD */}
                {authStep === "OTP" && (
                    <form onSubmit={handleVerifyOtp} className="space-y-4 text-xs">
                        <div>
                            <div className="flex items-center justify-between mb-1.5">
                                <label className="text-ink-muted font-semibold">
                                    4-Digit Verification Code
                                </label>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setAuthStep("PHONE");
                                        setOtpInput("");
                                        setErrorMsg("");
                                        setSuccessMsg("");
                                    }}
                                    className="text-[11px] text-primary-ink hover:underline font-semibold cursor-pointer"
                                >
                                    Edit number
                                </button>
                            </div>

                            <input
                                type="text"
                                maxLength={4}
                                required
                                autoFocus
                                placeholder="••••"
                                value={otpInput}
                                onChange={(e) => {
                                    const nums = e.target.value.replace(/[^0-9]/g, "");
                                    setOtpInput(nums);
                                }}
                                className="w-full bg-surface-subtle border border-line rounded-xl px-4 py-3 text-ink placeholder-ink-subtle focus:outline-none focus:border-primary text-center tracking-[0.5em] text-xl font-mono"
                            />
                        </div>

                        <button
                            type="submit"
                            disabled={isLoading || otpInput.length !== 4}
                            className="w-full py-3.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold text-xs uppercase tracking-wider transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                        >
                            {isLoading ? "Validating Code..." : "Verify & Sign In →"}
                        </button>

                        {/* Resend Section */}
                        <div className="pt-2 flex items-center justify-between text-[11px] font-mono text-ink-muted">
                            <span>Didn't receive WhatsApp text?</span>
                            {canResend ? (
                                <button
                                    type="button"
                                    onClick={handleResendOtp}
                                    className="text-primary-ink font-bold hover:underline cursor-pointer"
                                >
                                    Resend WhatsApp OTP
                                </button>
                            ) : (
                                <span className="text-ink-subtle">Resend in {countdown}s</span>
                            )}
                        </div>
                    </form>
                )}

                {/* Bottom Help Links */}
                <div className="pt-4 border-t border-line text-center space-y-2">
                    <p className="text-[11px] text-ink-muted">
                        Naya admission ya unregistered number? Front desk se contact karein.
                    </p>
                    <a
                        href={`https://wa.me/${currentGym.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                            "Hi IronCore Desk, mujhe member login activate karne me help chahiye."
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-primary-ink font-semibold hover:underline inline-block"
                    >
                        Contact Desk on WhatsApp ↗
                    </a>
                </div>
            </div>

            <div className="text-center text-xs text-ink-subtle font-mono">
                IronCore Access Management • Meta Business Platform v20.0
            </div>
        </div>
    );
}