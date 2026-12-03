"use client";

import React, { useState, useEffect, Suspense, useRef, useCallback } from "react";
import Link from "next/link";
import {
    QrCode,
    CheckCircle2,
    AlertTriangle,
    Flame,
    Clock,
    CalendarDays,
    Sparkles,
    Camera,
    CameraOff,
    LogOut,
    RefreshCw,
    ShieldCheck,
} from "lucide-react";

interface AttendanceItem {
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

interface MemberData {
    id: string;
    name: string;
    phone: string;
    plan: string;
    dueDate: string;
    streakDays: number;
    status: "Due" | "Paid" | "Overdue";
    lastVisitDate?: string;
}

function getIstToday(): string {
    return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
}

function getCurrentWeekDays(): { label: string; date: string; isToday: boolean }[] {
    const todayStr = getIstToday();
    const today = new Date(`${todayStr}T00:00:00`);
    const dayOfWeek = today.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const labels = ["M", "T", "W", "T", "F", "S", "S"];

    return labels.map((label, idx) => {
        const d = new Date(today);
        d.setDate(today.getDate() + mondayOffset + idx);
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
            d.getDate()
        ).padStart(2, "0")}`;
        return { label, date: iso, isToday: iso === todayStr };
    });
}

function formatDuration(mins?: number): string {
    if (typeof mins !== "number" || isNaN(mins)) return "0m";
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

const SCANNER_ELEMENT_ID = "ironcore-qr-reader";

function QrGateInner() {
    const [isMounted, setIsMounted] = useState(false);
    const [member, setMember] = useState<MemberData | null>(null);
    const [logs, setLogs] = useState<AttendanceItem[]>([]);
    const [todayDate, setTodayDate] = useState("");
    const [weekDays, setWeekDays] = useState<{ label: string; date: string; isToday: boolean }[]>([]);

    const [isSubmitting, setIsSubmitting] = useState(false);
    const [scannerState, setScannerState] = useState<"idle" | "starting" | "scanning" | "error">("idle");
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [checkinFeedback, setCheckinFeedback] = useState<{
        type: "success" | "info" | "error";
        text: string;
    } | null>(null);

    const scannerInstanceRef = useRef<any>(null);
    const scanLockRef = useRef<boolean>(false);

    useEffect(() => {
        setIsMounted(true);
        const istToday = getIstToday();
        setTodayDate(istToday);
        setWeekDays(getCurrentWeekDays());

        let active: MemberData = {
            id: "mem_kshitij",
            name: "Kshitij Pilankar",
            phone: "919004884885",
            plan: "Smart Athlete Pass",
            dueDate: istToday,
            streakDays: 14,
            status: "Paid",
        };

        try {
            const stored = localStorage.getItem("ironcore_active_member");
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed?.phone) active = { ...active, ...parsed };
            }
        } catch {
            // fallback
        }

        setMember(active);

        fetch(`/api/attendance?phone=${encodeURIComponent(active.phone)}`)
            .then((r) => r.json())
            .then((data) => {
                if (data?.attendance && Array.isArray(data.attendance)) {
                    setLogs(data.attendance);
                }
            })
            .catch(() => {});

        fetch("/api/members")
            .then((r) => r.json())
            .then((data) => {
                if (data?.members && Array.isArray(data.members)) {
                    const ten = active.phone.replace(/[^0-9]/g, "").slice(-10);
                    const matched = data.members.find(
                        (m: MemberData) => m.phone.replace(/[^0-9]/g, "").slice(-10) === ten
                    );
                    if (matched) {
                        setMember(matched);
                        localStorage.setItem("ironcore_active_member", JSON.stringify(matched));
                    }
                }
            })
            .catch(() => {});
    }, []);

    const stopScanner = useCallback(async () => {
        const scanner = scannerInstanceRef.current;
        if (scanner) {
            try {
                if (scanner.isScanning) {
                    await scanner.stop();
                }
                scanner.clear();
            } catch {
                // ignore cleanup errors
            }
            scannerInstanceRef.current = null;
        }
        setScannerState((prev) => (prev === "error" ? "error" : "idle"));
    }, []);

    useEffect(() => {
        return () => {
            stopScanner();
        };
    }, [stopScanner]);

    const submitAttendance = useCallback(
        async (payload: { qrToken?: string; action?: "checkout" }) => {
            if (!member || isSubmitting) return;
            setIsSubmitting(true);
            setCheckinFeedback(null);

            try {
                const res = await fetch("/api/attendance", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        phone: member.phone,
                        name: member.name,
                        method: "QR",
                        ...payload,
                    }),
                });

                const data = await res.json();
                if (res.ok && data.success) {
                    if (data.attendanceLogs) {
                        setLogs(data.attendanceLogs);
                    } else if (data.attendance) {
                        setLogs((prev) => {
                            const exists = prev.some((l) => l.id === data.attendance.id);
                            return exists
                                ? prev.map((l) => (l.id === data.attendance.id ? data.attendance : l))
                                : [data.attendance, ...prev];
                        });
                    }

                    if (data.member) {
                        setMember(data.member);
                        localStorage.setItem("ironcore_active_member", JSON.stringify(data.member));
                    }

                    if (data.attendance?.date) {
                        localStorage.setItem("ironcore_last_checkin_date", data.attendance.date);
                    }

                    if (data.checkedOut) {
                        setCheckinFeedback({
                            type: "info",
                            text: `👋 Checked Out at ${data.attendance?.checkOutTime}! Workout Duration: ${formatDuration(
                                data.attendance?.durationMins
                            )}.`,
                        });
                    } else if (data.alreadyCheckedOut) {
                        setCheckinFeedback({
                            type: "info",
                            text: `✓ Aap aaj ka session complete kar chuke hain (${data.attendance?.time} – ${data.attendance?.checkOutTime}).`,
                        });
                    } else if (data.alreadyCheckedIn) {
                        setCheckinFeedback({
                            type: "info",
                            text: `✓ Aap aaj (${data.attendance?.time || ""}) check-in kar chuke hain! (${data.attendance?.batch} Batch)`,
                        });
                    } else {
                        setCheckinFeedback({
                            type: "success",
                            text: `🔥 Live Gate QR Verified! ${data.attendance?.batch} Batch (${data.attendance?.time}) — Streak boosted to ${
                                data.member?.streakDays || member.streakDays + 1
                            } Days!`,
                        });
                    }
                } else {
                    setCheckinFeedback({
                        type: "error",
                        text: data.error || "QR verification failed. Please scan the live screen at reception.",
                    });
                }
            } catch {
                setCheckinFeedback({
                    type: "error",
                    text: "Network error while verifying Gate QR.",
                });
            } finally {
                setIsSubmitting(false);
                scanLockRef.current = false;
            }
        },
        [member, isSubmitting]
    );

    const startScanner = useCallback(async () => {
        if (scannerState === "starting" || scannerState === "scanning") return;

        setCameraError(null);
        setScannerState("starting");
        scanLockRef.current = false;

        try {
            if (typeof window !== "undefined" && !window.isSecureContext && window.location.hostname !== "localhost") {
                setScannerState("error");
                setCameraError("Camera access requires HTTPS. Please open the portal over a secure HTTPS connection.");
                return;
            }

            if (!navigator?.mediaDevices?.getUserMedia) {
                setScannerState("error");
                setCameraError("Your browser does not support camera scanning. Try Chrome or Safari.");
                return;
            }

            const { Html5Qrcode } = await import("html5-qrcode");
            await stopScanner();

            const scanner = new Html5Qrcode(SCANNER_ELEMENT_ID, { verbose: false });
            scannerInstanceRef.current = scanner;

            await scanner.start(
                { facingMode: "environment" },
                {
                    fps: 10,
                    qrbox: { width: 220, height: 220 },
                    aspectRatio: 1.0,
                },
                async (decodedText: string) => {
                    if (scanLockRef.current) return;
                    scanLockRef.current = true;
                    await stopScanner();
                    await submitAttendance({ qrToken: decodedText });
                },
                () => {
                    // ignore per-frame non-QR decode misses
                }
            );

            setScannerState("scanning");
        } catch (err: any) {
            const msg = String(err?.message || err || "");
            setScannerState("error");
            if (/NotAllowedError|Permission|denied/i.test(msg)) {
                setCameraError(
                    "Camera permission denied. Please allow camera access in your browser settings and tap Retry."
                );
            } else if (/NotFoundError|DevicesNotFoundError|Requested device not found/i.test(msg)) {
                setCameraError("No camera detected on this device.");
            } else {
                setCameraError("Could not start camera scanner. Please close other camera apps and retry.");
            }
        }
    }, [scannerState, stopScanner, submitAttendance]);

    if (!isMounted || !member) return null;

    const todayLog = logs.find((l) => l.date === todayDate);
    const hasCheckedInToday = Boolean(todayLog);
    const hasCheckedOutToday = Boolean(todayLog?.checkOutTime);

    return (
        <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto space-y-6">
            {/* Header */}
            <div className="border-b border-zinc-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <span className="text-[10px] font-bold tracking-widest text-[#00ff87] uppercase font-mono">
                        ANTI-PROXY LIVE GATE SCANNER
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-0.5 flex items-center gap-2">
                        <QrCode className="w-7 h-7 text-[#00ff87]" />
                        <span>Scan Gym Gate QR</span>
                    </h1>
                    <p className="text-xs text-zinc-400 mt-1">
                        Point your camera at the rotating QR screen at reception to Check-In or Check-Out.
                    </p>
                </div>

                <Link
                    href="/portal"
                    className="self-start sm:self-auto text-xs font-semibold text-zinc-400 hover:text-white bg-[#181a20] border border-zinc-800 px-3.5 py-2 rounded-xl transition-all"
                >
                    ← Hub
                </Link>
            </div>

            {/* Expired / Due Plan Alert Banner */}
            {member.status !== "Paid" && (
                <div className="bg-red-500/10 border border-red-500/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                        <div>
                            <h3 className="text-xs sm:text-sm font-extrabold text-red-300 uppercase tracking-wide">
                                Membership {member.status} • Renewal Required
                            </h3>
                            <p className="text-xs text-red-200/80 mt-0.5">
                                Aapka {member.plan} ({member.dueDate}) due/expired hai. Uninterrupted gate entry ke liye pass turant renew karein.
                            </p>
                        </div>
                    </div>
                    <Link
                        href="/portal/billing"
                        className="self-start sm:self-auto bg-red-500 hover:bg-red-400 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition-all whitespace-nowrap"
                    >
                        Renew Pass Now →
                    </Link>
                </div>
            )}

            {/* Live Feedback Banner */}
            {checkinFeedback && (
                <div
                    className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2.5 border ${
                        checkinFeedback.type === "success"
                            ? "bg-[#00ff87]/15 border-[#00ff87]/40 text-[#00ff87]"
                            : checkinFeedback.type === "info"
                                ? "bg-sky-500/15 border-sky-500/40 text-sky-300"
                                : "bg-red-500/15 border-red-500/40 text-red-400"
                    }`}
                >
                    <Sparkles className="w-4 h-4 shrink-0" />
                    <span>{checkinFeedback.text}</span>
                </div>
            )}

            {/* Main 2-Column Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left: UPI-Style Camera Scanner Box */}
                <div className="lg:col-span-5 bg-[#141518] border border-zinc-800/80 rounded-2xl p-5 sm:p-6 flex flex-col items-center text-center space-y-4 shadow-xl">
                    <div className="flex items-center gap-2 text-[10px] font-mono font-bold uppercase tracking-widest text-[#00ff87]">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>UPI-STYLE GATE SCANNER</span>
                    </div>

                    {/* Scanner Viewport */}
                    <div className="relative w-full max-w-[300px] aspect-square rounded-2xl overflow-hidden bg-[#0a0b0d] border border-zinc-800 flex items-center justify-center">
                        <div id={SCANNER_ELEMENT_ID} className="w-full h-full" />

                        {/* Neon Green UPI Corner Brackets Overlay */}
                        <div className="pointer-events-none absolute inset-4">
                            <span className="absolute top-0 left-0 w-7 h-7 border-t-4 border-l-4 border-[#00ff87] rounded-tl-lg" />
                            <span className="absolute top-0 right-0 w-7 h-7 border-t-4 border-r-4 border-[#00ff87] rounded-tr-lg" />
                            <span className="absolute bottom-0 left-0 w-7 h-7 border-b-4 border-l-4 border-[#00ff87] rounded-bl-lg" />
                            <span className="absolute bottom-0 right-0 w-7 h-7 border-b-4 border-r-4 border-[#00ff87] rounded-br-lg" />
                            {scannerState === "scanning" && (
                                <div className="absolute inset-x-2 top-1/2 h-0.5 bg-gradient-to-r from-transparent via-[#00ff87] to-transparent shadow-[0_0_12px_#00ff87] animate-pulse" />
                            )}
                        </div>

                        {/* Idle / Error / Loading Overlay */}
                        {scannerState !== "scanning" && (
                            <div className="absolute inset-0 bg-[#0a0b0d]/90 flex flex-col items-center justify-center p-5 space-y-3">
                                {scannerState === "error" ? (
                                    <>
                                        <CameraOff className="w-10 h-10 text-red-400" />
                                        <p className="text-xs text-red-300 leading-relaxed">{cameraError}</p>
                                    </>
                                ) : scannerState === "starting" ? (
                                    <>
                                        <RefreshCw className="w-8 h-8 text-[#00ff87] animate-spin" />
                                        <p className="text-xs font-mono text-zinc-300">Starting rear camera...</p>
                                    </>
                                ) : (
                                    <>
                                        <Camera className="w-10 h-10 text-[#00ff87]" />
                                        <p className="text-xs text-zinc-300">
                                            {hasCheckedInToday && !hasCheckedOutToday
                                                ? "Scan the Gate QR again to Check Out, or tap Exit Gym below."
                                                : hasCheckedOutToday
                                                    ? "Today's workout session is complete!"
                                                    : "Tap below to open camera and scan the reception Gate QR."}
                                        </p>
                                    </>
                                )}
                            </div>
                        )}
                    </div>

                    {/* Camera Action Buttons */}
                    <div className="w-full space-y-2.5">
                        {scannerState === "scanning" ? (
                            <button
                                onClick={stopScanner}
                                className="w-full py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border border-zinc-700 transition-all flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <CameraOff className="w-4 h-4" />
                                <span>Close Camera</span>
                            </button>
                        ) : (
                            <button
                                onClick={startScanner}
                                disabled={isSubmitting || hasCheckedOutToday}
                                className={`w-full py-3.5 px-5 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                                    hasCheckedOutToday
                                        ? "bg-zinc-800 text-zinc-500 border border-zinc-700 cursor-not-allowed"
                                        : "bg-[#00ff87] hover:bg-[#00e57a] text-black shadow-lg shadow-[#00ff87]/20 active:scale-95 cursor-pointer"
                                }`}
                            >
                                <Camera className="w-4 h-4" />
                                <span>
                                    {isSubmitting
                                        ? "Verifying..."
                                        : scannerState === "error"
                                            ? "Retry Camera"
                                            : hasCheckedInToday && !hasCheckedOutToday
                                                ? "Scan Gate QR to Check Out"
                                                : "Scan Gym Gate QR"}
                                </span>
                            </button>
                        )}

                        {/* In-Gym Status & Direct Check-Out Button */}
                        {hasCheckedInToday && !hasCheckedOutToday && (
                            <div className="bg-[#181a20] border border-[#00ff87]/30 rounded-xl p-3.5 space-y-3 text-left">
                                <div className="flex items-center justify-between">
                                    <span className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold text-[#00ff87]">
                                        <span className="w-2 h-2 rounded-full bg-[#00ff87] animate-pulse" />
                                        IN GYM SINCE {todayLog?.time}
                                    </span>
                                    <span className="text-[10px] font-mono text-zinc-400">
                                        {todayLog?.batch}
                                    </span>
                                </div>

                                <button
                                    onClick={() => submitAttendance({ action: "checkout" })}
                                    disabled={isSubmitting}
                                    className="w-full py-2.5 px-4 rounded-xl font-bold text-xs uppercase tracking-wider bg-sky-500/15 hover:bg-sky-500/25 text-sky-300 border border-sky-500/40 transition-all flex items-center justify-center gap-2 cursor-pointer"
                                >
                                    <LogOut className="w-4 h-4" />
                                    <span>Check Out / Exit Gym</span>
                                </button>
                            </div>
                        )}

                        {hasCheckedOutToday && (
                            <div className="bg-[#181a20] border border-sky-500/30 rounded-xl p-3.5 text-left space-y-1">
                                <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                                    <CheckCircle2 className="w-4 h-4 text-[#00ff87]" />
                                    <span>Today&apos;s Session Completed</span>
                                </div>
                                <div className="text-[11px] font-mono text-zinc-400">
                                    In: {todayLog?.time} • Out: {todayLog?.checkOutTime} • Duration:{" "}
                                    <span className="text-white font-bold">
                                        {formatDuration(todayLog?.durationMins)}
                                    </span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: 7-Day Weekly Tracker & Recent Gate History */}
                <div className="lg:col-span-7 space-y-6">
                    {/* Streak & 7-Day Weekly Attendance Pills */}
                    <div className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-6 space-y-5 shadow-xl">
                        <div className="flex items-center justify-between flex-wrap gap-3">
                            <div>
                                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                    <CalendarDays className="w-4 h-4 text-[#00ff87]" />
                                    <span>Weekly Attendance (M – S)</span>
                                </h3>
                                <p className="text-xs text-zinc-400 mt-0.5">
                                    Every green tick keeps your unbroken gym streak alive.
                                </p>
                            </div>

                            <div className="bg-[#1b1c20] border border-amber-500/30 px-3.5 py-2 rounded-xl flex items-center gap-2">
                                <Flame className="w-4 h-4 text-amber-400" />
                                <span className="text-sm font-black text-amber-400 font-mono">
                                    {member.streakDays}d Streak
                                </span>
                            </div>
                        </div>

                        <div className="grid grid-cols-7 gap-2">
                            {weekDays.map((day) => {
                                const dayLog = logs.find((l) => l.date === day.date);
                                const attended = Boolean(dayLog);
                                return (
                                    <div
                                        key={day.date}
                                        className={`rounded-xl p-2.5 sm:p-3 flex flex-col items-center justify-center gap-1.5 border transition-all ${
                                            attended
                                                ? "bg-[#00ff87]/15 border-[#00ff87]/50 text-[#00ff87]"
                                                : day.isToday
                                                    ? "bg-[#1b1c20] border-amber-500/50 text-amber-300"
                                                    : "bg-[#181a20] border-zinc-800/80 text-zinc-500"
                                        }`}
                                    >
                                        <span className="text-[11px] font-black font-mono">{day.label}</span>
                                        <div
                                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black ${
                                                attended
                                                    ? "bg-[#00ff87] text-black"
                                                    : "bg-zinc-900 border border-zinc-700 text-zinc-600"
                                            }`}
                                        >
                                            {attended ? "✓" : "•"}
                                        </div>
                                        <span className="text-[9px] font-mono opacity-80">
                                            {day.date.slice(5)}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Recent Check-In History */}
                    <div className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-6 space-y-4 shadow-xl">
                        <div className="flex items-center justify-between">
                            <h3 className="text-sm font-bold text-white flex items-center gap-2">
                                <Clock className="w-4 h-4 text-[#00ff87]" />
                                <span>Recent Check-In Logs ({logs.length})</span>
                            </h3>
                            <span className="text-[10px] font-mono text-zinc-500 uppercase">IST Verified</span>
                        </div>

                        {logs.length === 0 ? (
                            <div className="text-center py-8 text-xs text-zinc-500 font-mono">
                                No check-in logs recorded yet. Scan the live Gate QR at reception to log today&apos;s visit!
                            </div>
                        ) : (
                            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                                {logs.slice(0, 14).map((log) => (
                                    <div
                                        key={log.id}
                                        className="flex items-center justify-between bg-[#181a20] border border-zinc-800/80 rounded-xl px-4 py-2.5 text-xs"
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="w-2 h-2 rounded-full bg-[#00ff87]" />
                                            <div>
                                                <span className="font-mono font-bold text-white block">
                                                    {log.date}
                                                </span>
                                                <span className="text-[10px] text-zinc-400 font-mono">
                                                    In: {log.time}
                                                    {log.checkOutTime ? ` • Out: ${log.checkOutTime}` : " • In Gym"}
                                                    {typeof log.durationMins === "number"
                                                        ? ` (${formatDuration(log.durationMins)})`
                                                        : ""}
                                                </span>
                                            </div>
                                        </div>

                                        <span
                                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase ${
                                                log.batch === "Morning"
                                                    ? "bg-amber-500/15 text-amber-300 border border-amber-500/30"
                                                    : "bg-indigo-500/15 text-indigo-300 border border-indigo-500/30"
                                            }`}
                                        >
                                            {log.batch}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}

export default function QrGatePage() {
    return (
        <Suspense
            fallback={
                <div className="p-10 text-center text-xs font-mono text-zinc-400">
                    Loading Smart Gate QR Scanner...
                </div>
            }
        >
            <QrGateInner />
        </Suspense>
    );
}
