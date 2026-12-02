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
        <div className="min-h-screen bg-[#070708] text-white flex flex-col justify-between p-6 font-sans selection:bg-[#00ff87]/30">
            {/* Top Navbar */}
            <div className="max-w-md mx-auto w-full flex items-center justify-between">
                <Link href="/" className="flex items-center gap-2">
                    <div className="w-8 h-8 rounded-lg bg-[#00ff87]/15 border border-[#00ff87]/40 flex items-center justify-center text-sm font-black text-[#00ff87]">
                        IC
                    </div>
                    <span className="font-extrabold text-sm tracking-wider uppercase">
                        {currentGym.name}
                    </span>
                </Link>
                <Link
                    href="/login"
                    className="text-xs text-zinc-500 hover:text-zinc-300 transition font-mono"
                >
                    Member App →
                </Link>
            </div>

            {/* Main Trainer Card */}
            <div className="max-w-md mx-auto w-full bg-[#121316] border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
                <div className="space-y-1.5 text-center">
                    <span className="text-[10px] font-mono uppercase tracking-widest text-[#00ff87] font-bold bg-[#00ff87]/10 border border-[#00ff87]/20 px-2.5 py-0.5 rounded-full inline-block">
                        Coach &amp; Trainer Console
                    </span>
                    <h1 className="text-2xl font-black tracking-tight text-white uppercase mt-2">
                        Trainer Sign In
                    </h1>
                    <p className="text-xs text-zinc-400">
                        Manage assigned athletes, build custom macro diet plans, and push daily workout checklists.
                    </p>
                </div>

                {errorMsg && (
                    <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs font-semibold text-center">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleTrainerLogin} className="space-y-4 text-xs">
                    <div>
                        <label className="text-zinc-400 font-semibold block mb-1">
                            Trainer Email Address
                        </label>
                        <input
                            type="email"
                            required
                            placeholder="trainer@ironcore.fit"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:outline-none focus:border-[#00ff87] text-sm font-mono"
                        />
                    </div>

                    <div>
                        <label className="text-zinc-400 font-semibold block mb-1">
                            Trainer Password
                        </label>
                        <input
                            type="password"
                            required
                            placeholder="••••••••••••"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-4 py-3 text-white placeholder-zinc-500 focus:outline-none focus:border-[#00ff87] text-sm font-mono"
                        />
                        <span className="text-[10px] text-zinc-500 font-mono mt-1 block">
                            Demo login: trainer@ironcore.fit / trainer2026
                        </span>
                    </div>

                    <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full py-3.5 rounded-xl bg-[#00ff87] hover:bg-[#00e57a] disabled:opacity-50 text-black font-black text-xs uppercase tracking-wider transition-all shadow-lg shadow-[#00ff87]/20 flex items-center justify-center gap-2 cursor-pointer active:scale-98"
                    >
                        {isLoading ? "Verifying Coach Clearance..." : "Enter Trainer Portal →"}
                    </button>
                </form>

                <div className="p-3 rounded-xl bg-[#181a20] border border-zinc-800/80 text-[11px] text-zinc-400 flex items-center justify-between">
                    <span>🏋️ Certified IronCore Coaches</span>
                    <Link href="/admin/login" className="text-[#00ff87] hover:underline font-mono">
                        Owner CRM →
                    </Link>
                </div>
            </div>

            <div className="text-center text-xs text-zinc-600 font-mono">
                IronCore Coaching Engine • Role-Based Access Control
            </div>
        </div>
    );
}
