import React from "react";
import Link from "next/link";
import { Dumbbell, ArrowLeft, Home, LayoutDashboard } from "lucide-react";
import { currentGym } from "@/gymConfig";

export default function NotFound() {
    return (
        <div className="min-h-screen bg-surface-subtle text-ink flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-surface border border-line rounded-3xl p-8 sm:p-10 text-center space-y-6 shadow-2xl relative overflow-hidden">
                {/* Background glow */}
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-primary-soft blur-3xl pointer-events-none" />

                <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-primary-soft border border-primary/30 text-primary-ink text-2xl font-semibold shadow-lg">
                    <Dumbbell className="w-8 h-8" />
                </div>

                <div className="space-y-2">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-primary-ink font-bold bg-primary-soft border border-primary/30 px-3 py-1 rounded-full inline-block">
                        ERROR 404
                    </span>
                    <h1 className="text-3xl font-semibold text-ink tracking-tight uppercase mt-1">
                        Station Not Found
                    </h1>
                    <p className="text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
                        The exercise, portal route, or page you are looking for has been moved or doesn't exist in the {currentGym.name} platform.
                    </p>
                </div>

                <div className="space-y-2.5 pt-2">
                    <Link
                        href="/portal"
                        className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white font-semibold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer"
                    >
                        <LayoutDashboard className="w-4 h-4" />
                        <span>Go to Athlete Dashboard</span>
                    </Link>

                    <Link
                        href="/"
                        className="w-full py-3 px-4 rounded-xl bg-surface-subtle hover:bg-surface-muted text-ink-muted font-bold text-xs uppercase tracking-wider transition-all border border-line flex items-center justify-center gap-2"
                    >
                        <Home className="w-4 h-4" />
                        <span>Return to Main Site</span>
                    </Link>
                </div>
            </div>
        </div>
    );
}
