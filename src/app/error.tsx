"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";

export default function GlobalError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("[IronCore Global Error Caught]:", error);
    }, [error]);

    return (
        <div className="min-h-screen bg-surface-subtle text-ink flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-surface border border-danger/30 rounded-3xl p-8 sm:p-10 text-center space-y-6 shadow-2xl relative overflow-hidden">
                {/* Background glow */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-danger-soft blur-3xl pointer-events-none" />

                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-danger-soft border border-danger/30 text-danger-ink text-2xl font-semibold shadow-lg shadow-red-500/10">
                    <AlertTriangle className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-danger-ink font-bold bg-danger-soft border border-danger/30 px-3 py-1 rounded-full inline-block">
                        SYSTEM FAULT RECOVERED
                    </span>
                    <h1 className="text-2xl font-semibold text-ink tracking-tight uppercase mt-1">
                        Something Went Wrong
                    </h1>
                    <p className="text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
                        An unexpected application runtime error occurred. Your athlete credentials and logged sets remain safe in your session.
                    </p>
                </div>

                <div className="space-y-2.5 pt-2">
                    <button
                        onClick={() => reset()}
                        className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white font-semibold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                    >
                        <RotateCcw className="w-4 h-4" />
                        <span>Try Again (Reset View)</span>
                    </button>

                    <Link
                        href="/portal"
                        className="w-full py-3 px-4 rounded-xl bg-surface-subtle hover:bg-surface-muted text-ink-muted font-bold text-xs uppercase tracking-wider transition-all border border-line flex items-center justify-center gap-2"
                    >
                        <Home className="w-4 h-4" />
                        <span>Return to Athlete Hub</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
