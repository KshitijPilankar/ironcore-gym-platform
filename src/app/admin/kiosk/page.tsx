"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
    ShieldCheck,
    Clock,
    Users,
    Maximize2,
    Minimize2,
    ArrowLeft,
    RefreshCw,
    LogIn,
    LogOut,
    Wifi,
} from "lucide-react";
import { currentGym } from "@/gymConfig";

interface AttendanceFeedItem {
    id: string;
    memberPhone: string;
    memberName: string;
    date: string;
    time: string;
    checkOutTime?: string;
    durationMins?: number;
    batch: string;
    method: string;
}

const REFRESH_INTERVAL_MS = 30_000;

function getIstToday(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

function getIstClock(): { time: string; dateLabel: string } {
    const now = new Date();
    const time = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
    }).format(now);

    const dateLabel = new Intl.DateTimeFormat("en-IN", {
        timeZone: "Asia/Kolkata",
        weekday: "short",
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(now);

    return { time, dateLabel };
}

function formatDuration(mins?: number): string {
    if (typeof mins !== "number" || isNaN(mins)) return "";
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

export default function AdminGateKioskPage() {
    const [qrDataUrl, setQrDataUrl] = useState<string>("");
    const [tokenIssuedAt, setTokenIssuedAt] = useState<number>(0);
    const [secondsLeft, setSecondsLeft] = useState<number>(30);
    const [progressPct, setProgressPct] = useState<number>(100);
    const [tokenError, setTokenError] = useState<string | null>(null);
    const [isRefreshingToken, setIsRefreshingToken] = useState<boolean>(false);

    const [istClock, setIstClock] = useState<{ time: string; dateLabel: string }>({
        time: "--:--:--",
        dateLabel: "",
    });
    const [todayLogs, setTodayLogs] = useState<AttendanceFeedItem[]>([]);
    const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
    const isFetchingTokenRef = useRef(false);

    const fetchRotatingToken = useCallback(async () => {
        if (isFetchingTokenRef.current) return;
        isFetchingTokenRef.current = true;
        setIsRefreshingToken(true);

        try {
            const res = await fetch("/api/attendance/qr-token", {
                cache: "no-store",
            });
            const data = await res.json();

            if (!res.ok || !data?.token) {
                setTokenError(data?.error || "Unable to load Gate QR token.");
                return;
            }

            const dataUrl = await QRCode.toDataURL(data.token, {
                width: 380,
                margin: 2,
                errorCorrectionLevel: "M",
                color: {
                    dark: "#09090b",
                    light: "#ffffff",
                },
            });

            setQrDataUrl(dataUrl);
            setTokenIssuedAt(Date.now());
            setSecondsLeft(30);
            setProgressPct(100);
            setTokenError(null);
        } catch {
            setTokenError("Network error while refreshing Gate QR.");
        } finally {
            isFetchingTokenRef.current = false;
            setIsRefreshingToken(false);
        }
    }, []);

    const fetchTodayFeed = useCallback(async () => {
        try {
            const today = getIstToday();
            const res = await fetch(`/api/attendance?date=${encodeURIComponent(today)}`, {
                cache: "no-store",
            });
            const data = await res.json();
            if (res.ok && Array.isArray(data?.attendance)) {
                setTodayLogs(data.attendance);
            }
        } catch {
            // silent retry on next poll
        }
    }, []);

    // Initial load + 30s token rotation + 4s live feed polling + 250ms clock/progress tick
    useEffect(() => {
        setIstClock(getIstClock());
        fetchRotatingToken();
        fetchTodayFeed();

        const feedTimer = setInterval(fetchTodayFeed, 4000);
        const clockTimer = setInterval(() => {
            setIstClock(getIstClock());
        }, 1000);

        return () => {
            clearInterval(feedTimer);
            clearInterval(clockTimer);
        };
    }, [fetchRotatingToken, fetchTodayFeed]);

    // Smooth 30-second countdown bar & auto-refresh
    useEffect(() => {
        if (!tokenIssuedAt) return;
        const ticker = setInterval(() => {
            const elapsed = Date.now() - tokenIssuedAt;
            const remainingMs = Math.max(0, REFRESH_INTERVAL_MS - elapsed);
            const pct = Math.max(0, Math.min(100, (remainingMs / REFRESH_INTERVAL_MS) * 100));
            setProgressPct(pct);
            setSecondsLeft(Math.ceil(remainingMs / 1000));

            if (elapsed >= REFRESH_INTERVAL_MS) {
                fetchRotatingToken();
            }
        }, 200);

        return () => clearInterval(ticker);
    }, [tokenIssuedAt, fetchRotatingToken]);

    const toggleFullscreen = () => {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
        } else {
            document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
        }
    };

    // Build last 5 events (in or out)
    const liveFeed = todayLogs.slice(0, 5);
    const inGymCount = todayLogs.filter((l) => !l.checkOutTime).length;

    return (
        <div className="min-h-screen bg-[#07080a] text-white flex flex-col justify-between p-4 sm:p-6 lg:p-8 selection:bg-[#00ff87]/30">
            {/* Top Kiosk Bar */}
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800/80 pb-4">
                <div className="flex items-center gap-3">
                    <Link
                        href="/admin"
                        className="p-2.5 rounded-xl bg-[#141518] border border-zinc-800 hover:border-zinc-700 text-zinc-400 hover:text-white transition-all"
                        title="Back to Admin CRM"
                    >
                        <ArrowLeft className="w-4 h-4" />
                    </Link>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-[#00ff87]">
                                <span className="w-2 h-2 rounded-full bg-[#00ff87] animate-pulse" />
                                ANTI-PROXY LIVE GATE KIOSK
                            </span>
                        </div>
                        <h1 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                            {currentGym.name} <span className="text-zinc-500 font-semibold">• Reception</span>
                        </h1>
                    </div>
                </div>

                <div className="flex items-center gap-3 sm:gap-4">
                    {/* Live IST Clock */}
                    <div className="bg-[#121317] border border-zinc-800 rounded-xl px-4 py-2 text-right">
                        <div className="text-lg sm:text-xl font-black font-mono text-[#00ff87] leading-none">
                            {istClock.time}
                        </div>
                        <div className="text-[10px] font-mono text-zinc-400 uppercase mt-1">
                            IST • {istClock.dateLabel}
                        </div>
                    </div>

                    <button
                        onClick={toggleFullscreen}
                        className="p-2.5 rounded-xl bg-[#141518] border border-zinc-800 hover:border-[#00ff87]/50 text-zinc-300 hover:text-[#00ff87] transition-all cursor-pointer"
                        title={isFullscreen ? "Exit Fullscreen" : "Enter Fullscreen"}
                    >
                        {isFullscreen ? <Minimize2 className="w-5 h-5" /> : <Maximize2 className="w-5 h-5" />}
                    </button>
                </div>
            </header>

            {/* Main Kiosk Split */}
            <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center py-6 max-w-7xl w-full mx-auto">
                {/* Left: Large Rotating QR Code */}
                <div className="lg:col-span-7 flex flex-col items-center justify-center">
                    <div className="w-full max-w-md bg-[#111216] border border-zinc-800 rounded-3xl p-6 sm:p-8 flex flex-col items-center text-center shadow-2xl shadow-[#00ff87]/5">
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#00ff87]/10 border border-[#00ff87]/30 text-[#00ff87] text-[11px] font-mono font-bold uppercase tracking-wider mb-4">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            <span>Dynamic HMAC Gate Pass</span>
                        </div>

                        <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                            Scan to Check-In / Out
                        </h2>
                        <p className="text-xs sm:text-sm text-zinc-400 mt-1 mb-6">
                            Open <span className="text-[#00ff87] font-semibold">Member Portal → Scan QR</span> on your phone
                        </p>

                        {/* High-Contrast QR Frame */}
                        <div className="relative p-4 rounded-2xl bg-white shadow-xl shadow-[#00ff87]/15 border-4 border-[#00ff87]">
                            {qrDataUrl ? (
                                <img
                                    src={qrDataUrl}
                                    alt="IronCore Live Gate QR"
                                    className="w-64 h-64 sm:w-72 sm:h-72 object-contain"
                                />
                            ) : (
                                <div className="w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center bg-zinc-100 text-zinc-800 font-mono text-xs">
                                    {tokenError ? tokenError : "Generating secure QR..."}
                                </div>
                            )}

                            {isRefreshingToken && (
                                <div className="absolute top-2 right-2 bg-black/80 text-[#00ff87] p-1.5 rounded-full">
                                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                </div>
                            )}
                        </div>

                        {/* 30-Second Countdown Progress Bar */}
                        <div className="w-full mt-6 space-y-2">
                            <div className="flex items-center justify-between text-xs font-mono">
                                <span className="text-zinc-400 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-[#00ff87]" />
                                    <span>Auto-rotates in</span>
                                </span>
                                <span
                                    className={`font-black ${
                                        secondsLeft <= 6 ? "text-amber-400" : "text-[#00ff87]"
                                    }`}
                                >
                                    {secondsLeft}s
                                </span>
                            </div>
                            <div className="w-full h-2.5 bg-zinc-800 rounded-full overflow-hidden">
                                <div
                                    className={`h-full transition-all duration-200 rounded-full ${
                                        secondsLeft <= 6 ? "bg-amber-400" : "bg-[#00ff87]"
                                    }`}
                                    style={{ width: `${progressPct}%` }}
                                />
                            </div>
                            <p className="text-[10px] font-mono text-zinc-500 pt-1">
                                Screenshots expire in 45s • Proxy check-ins blocked
                            </p>
                        </div>
                    </div>
                </div>

                {/* Right: Live Stats & Last 5 Entry Feed */}
                <div className="lg:col-span-5 space-y-5">
                    {/* Today's Live Counts */}
                    <div className="grid grid-cols-2 gap-4">
                        <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-5">
                            <div className="flex items-center justify-between text-zinc-400 text-xs font-semibold uppercase tracking-wider">
                                <span>Today&apos;s Check-Ins</span>
                                <Users className="w-4 h-4 text-[#00ff87]" />
                            </div>
                            <div className="text-4xl font-black font-mono text-white mt-2">
                                {todayLogs.length}
                            </div>
                            <div className="text-[11px] text-zinc-500 font-mono mt-1">
                                Total IST gate entries
                            </div>
                        </div>

                        <div className="bg-[#111216] border border-[#00ff87]/30 rounded-2xl p-5">
                            <div className="flex items-center justify-between text-[#00ff87] text-xs font-semibold uppercase tracking-wider">
                                <span>In Gym Now</span>
                                <span className="w-2.5 h-2.5 rounded-full bg-[#00ff87] animate-pulse" />
                            </div>
                            <div className="text-4xl font-black font-mono text-[#00ff87] mt-2">
                                {inGymCount}
                            </div>
                            <div className="text-[11px] text-zinc-400 font-mono mt-1">
                                Active floor athletes
                            </div>
                        </div>
                    </div>

                    {/* Live Entry Feed (Last 5) */}
                    <div className="bg-[#111216] border border-zinc-800 rounded-2xl p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between border-b border-zinc-800/80 pb-3">
                            <div className="flex items-center gap-2">
                                <Wifi className="w-4 h-4 text-[#00ff87]" />
                                <h3 className="text-sm font-extrabold uppercase tracking-wider text-white">
                                    Live Entry Feed
                                </h3>
                            </div>
                            <span className="text-[10px] font-mono text-zinc-500 uppercase">
                                Last 5 Scans
                            </span>
                        </div>

                        {liveFeed.length === 0 ? (
                            <div className="py-10 text-center text-xs font-mono text-zinc-500">
                                Waiting for first athlete scan today...
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {liveFeed.map((item) => {
                                    const checkedOut = Boolean(item.checkOutTime);
                                    return (
                                        <div
                                            key={item.id}
                                            className="flex items-center justify-between bg-[#18191e] border border-zinc-800/90 rounded-xl px-4 py-3"
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div
                                                    className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                                        checkedOut
                                                            ? "bg-sky-500/15 text-sky-400 border border-sky-500/30"
                                                            : "bg-[#00ff87]/15 text-[#00ff87] border border-[#00ff87]/30"
                                                    }`}
                                                >
                                                    {checkedOut ? (
                                                        <LogOut className="w-4 h-4" />
                                                    ) : (
                                                        <LogIn className="w-4 h-4" />
                                                    )}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="font-bold text-sm text-white truncate">
                                                        {item.memberName}
                                                    </div>
                                                    <div className="text-[11px] font-mono text-zinc-400">
                                                        In: {item.time}
                                                        {checkedOut && ` • Out: ${item.checkOutTime}`}
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="text-right shrink-0 ml-2">
                                                {checkedOut ? (
                                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-sky-500/15 text-sky-300 border border-sky-500/30">
                                                        Exited {formatDuration(item.durationMins)}
                                                    </span>
                                                ) : (
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-[#00ff87]/15 text-[#00ff87] border border-[#00ff87]/30">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-[#00ff87] animate-pulse" />
                                                        In Gym
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {/* Footer */}
            <footer className="text-center text-[11px] font-mono text-zinc-600 pt-2 border-t border-zinc-900">
                IRONCORE ANTI-PROXY GATE SYSTEM • HMAC-SHA256 VERIFIED
            </footer>
        </div>
    );
}
