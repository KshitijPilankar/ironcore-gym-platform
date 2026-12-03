"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { currentGym } from "@/gymConfig";

export default function TrainerLoginPage() {
    const router = useRouter();
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [errorMsg, setErrorMsg] = useState("");
    const [isLoading, setIsLoading] = useState(false);

    const handleTrainerLogin = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg("");
        setIsLoading(true);

        try {
            const res = await fetch("/api/trainer/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ email: email.trim(), password }),
            });

            const data = await res.json();

            if (res.ok && data.success) {
                localStorage.setItem("ironcore_trainer_session", data.trainerName || "Coach Vikram");
                router.push("/trainer");
            } else {
                setErrorMsg(data.error || "Invalid Trainer Email or Password.");
            }
        } catch {
            setErrorMsg("Authentication server unreachable. Please try again.");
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
                <Link
                    href="/login"
                    className="text-xs text-ink-subtle hover:text-ink-muted transition font-mono"
                >
                    Member App →
                </Link>
            </div>

            {/* Main Trainer Card */}
            <div className="max-w-md mx-auto w-full bg-surface border border-line rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
                <div className="space-y-1.5 text-center">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-primary-ink font-bold bg-primary-soft border border-primary/30 px-2.5 py-0.5 rounded-full inline-block">
                        Coach &amp; Trainer Console
                    </span>
                    <h1 className="text-2xl font-semibold tracking-tight text-ink mt-2">
                        Trainer Sign In
                    </h1>
                    <p className="text-xs text-ink-muted">
                        Manage assigned athletes, build custom macro diet plans, and push daily workout checklists.
                    </p>
                </div>

                {errorMsg && (
                    <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger-ink text-xs font-semibold text-center">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleTrainerLogin} className="space-y-4 text-xs">
                    <div>
                        <label className="text-ink-muted font-semibold block mb-1">
                            Trainer Email Address
                        </label>
                        <input
                            type="email"
                            required
                            placeholder="trainer@ironcore.fit"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full bg-surface-subtle border border-line rounded-xl px-4 py-3 text-ink placeholder-ink-subtle focus:outline-none focus:border-primary text-sm font-mono"
                        />
                    </div>

                    <div>
                        <label className="text-ink-muted font-semibold block mb-1">
                            Trainer Password
                        </label>
                        <input
                            type="password"
                            required
                            placeholder="••••••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-surface-subtle border border-line rounded-xl px-4 py-3 text-ink placeholder-ink-subtle focus:outline-none focus:border-primary text-sm font-mono"
                        />
                        {process.env.NEXT_PUBLIC_DEMO_MODE === "true" && (
                            <span className="text-[10px] text-ink-subtle font-mono mt-1 block">
                                Demo login: trainer@ironcore.fit / trainer2026
                            </span>
                        )}
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full py-3.5 rounded-xl bg-primary hover:bg-primary-hover disabled:opacity-50 text-white font-semibold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                    >
                        {isLoading ? "Verifying Coach Clearance..." : "Enter Trainer Portal →"}
                    </button>
                </form>

                <div className="p-3 rounded-xl bg-surface-subtle border border-line text-[11px] text-ink-muted flex items-center justify-between">
                    <span>Certified IronCore coaches</span>
                    <Link href="/admin/login" className="text-primary-ink hover:underline font-mono">
                        Owner CRM →
                    </Link>
                </div>
            </div>

            <div className="text-center text-xs text-ink-subtle font-mono">
                IronCore Coaching Engine • Role-Based Access Control
            </div>
        </div>
    );
}
