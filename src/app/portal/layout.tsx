"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dumbbell, LayoutDashboard, Dumbbell as ExerciseIcon, History, CreditCard, User, LogOut, QrCode, Utensils } from "lucide-react";
import { currentGym } from "@/gymConfig";

interface NavItem {
    name: string;
    href: string;
    icon: React.ReactNode;
}

export default function PortalLayout({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const router = useRouter();
    const [memberName, setMemberName] = useState<string>("Athlete");

    useEffect(() => {
        try {
            const stored = localStorage.getItem("ironcore_active_member");
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed?.name) setMemberName(parsed.name);
            }
        } catch {
            // fallback
        }
    }, [pathname]);

    const handleSignOut = async () => {
        try {
            await fetch("/api/auth/logout", { method: "POST" });
        } catch (e) {
            console.error("Sign out error", e);
        }
        if (typeof window !== "undefined") {
            localStorage.removeItem("ironcore_active_member");
            localStorage.removeItem("ironcore_member_session");
        }
        router.push("/login");
    };

    const navItems: NavItem[] = [
        {
            name: "Hub",
            href: "/portal",
            icon: <LayoutDashboard className="w-4 h-4" />,
        },
        {
            name: "QR Gate",
            href: "/portal/qr",
            icon: <QrCode className="w-4 h-4" />,
        },
        {
            name: "Exercises",
            href: "/portal/exercises",
            icon: <ExerciseIcon className="w-4 h-4" />,
        },
        {
            name: "History",
            href: "/portal/history",
            icon: <History className="w-4 h-4" />,
        },
        {
            name: "Diet",
            href: "/portal/diet",
            icon: <Utensils className="w-4 h-4" />,
        },
        {
            name: "Billing",
            href: "/portal/billing",
            icon: <CreditCard className="w-4 h-4" />,
        },
        {
            name: "Profile",
            href: "/portal/profile",
            icon: <User className="w-4 h-4" />,
        },
    ];

    return (
        <div className="min-h-screen bg-surface-subtle text-ink flex flex-col font-sans">
            {/* Persistent Top Navigation Bar */}
            <header className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md border-b border-line">
                <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
                    {/* Brand */}
                    <Link href="/portal" className="flex items-center gap-3 rounded-lg">
                        <div className="w-8 h-8 rounded-lg bg-ink text-white flex items-center justify-center">
                            <Dumbbell className="w-4 h-4" />
                        </div>
                        <div className="flex flex-col gap-0.5">
                            <span className="font-semibold text-sm tracking-tight text-ink leading-none">
                                {currentGym.shortName}
                            </span>
                            <span className="text-xs text-ink-subtle leading-none">
                                Member portal
                            </span>
                        </div>
                    </Link>

                    {/* Desktop Navigation Links */}
                    <nav aria-label="Portal" className="hidden lg:flex items-center gap-1">
                        {navItems.map((item) => {
                            const isActive = pathname === item.href;
                            return (
                                <Link
                                    key={item.href}
                                    href={item.href}
                                    aria-current={isActive ? "page" : undefined}
                                    className={`flex items-center gap-2 px-2.5 xl:px-3 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors ${
                                        isActive
                                            ? "bg-primary-soft text-primary-ink"
                                            : "text-ink-muted hover:text-ink hover:bg-surface-muted"
                                    }`}
                                >
                                    {item.icon}
                                    <span>{item.name}</span>
                                </Link>
                            );
                        })}
                    </nav>

                    {/* Right User Actions */}
                    <div className="flex items-center gap-3">
                        <span className="hidden sm:block lg:hidden xl:block text-sm font-medium text-ink-muted max-w-[10rem] truncate">
                            {memberName}
                        </span>

                        <button
                            onClick={handleSignOut}
                            className="h-9 px-3 rounded-lg border border-line bg-surface text-sm font-medium whitespace-nowrap shrink-0 text-ink-muted hover:text-danger hover:border-danger/40 hover:bg-danger-soft transition-colors flex items-center gap-2 cursor-pointer"
                            title="Sign out of Athlete Portal"
                        >
                            <LogOut className="w-4 h-4" />
                            <span className="hidden sm:inline">Sign out</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Main Content Area */}
            <main className="flex-1 pb-20 lg:pb-10">
                {children}
            </main>

            {/* Mobile Bottom Tab Bar */}
            <nav aria-label="Portal" className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-surface/95 backdrop-blur-md border-t border-line px-1 pt-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] flex items-center justify-around">
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            aria-current={isActive ? "page" : undefined}
                            className={`flex flex-col items-center justify-center gap-1 min-w-0 flex-1 py-1 rounded-lg transition-colors ${
                                isActive
                                    ? "text-primary-ink font-semibold"
                                    : "text-ink-subtle hover:text-ink font-medium"
                            }`}
                        >
                            {item.icon}
                            <span className="text-[10px] leading-none tracking-tight truncate max-w-full">
                                {item.name}
                            </span>
                        </Link>
                    );
                })}
            </nav>
        </div>
    );
}
