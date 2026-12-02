"use client";

import React, { useState, useEffect, Suspense, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { QrCode, CheckCircle2, AlertTriangle, Printer, Flame, Clock, CalendarDays, Sparkles } from "lucide-react";
import { currentGym } from "@/gymConfig";

interface AttendanceItem {
    id: string;
    memberPhone: string;
    memberName: string;
    date: string;
    time: string;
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

const GATE_CHECKIN_URL = "https://ironcore-gym-platform.vercel.app/portal/qr?checkin=1";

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
    const dayOfWeek = today.getDay(); // 0=Sun, 1=Mon ... 6=Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const labels = ["M", "T", "W", "T", "F", "S", "S"];

    return labels.map((label, idx) => {
        const d = new Date(today);
        d.setDate(today.getDate() + mondayOffset + idx);
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
        return { label, date: iso, isToday: iso === todayStr };
    });
}

function QrGateInner() {
    const searchParams = useSearchParams();
    const autoCheckInParam = searchParams.get("checkin") === "1";

    const [isMounted, setIsMounted] = useState(false);
    const [member, setMember] = useState<MemberData | null>(null);
    const [logs, setLogs] = useState<AttendanceItem[]>([]);
    const [todayDate, setTodayDate] = useState("");
    const [weekDays, setWeekDays] = useState<{ label: string; date: string; isToday: boolean }[]>([]);
    const [isCheckingIn, setIsCheckingIn] = useState(false);
    const [checkinFeedback, setCheckinFeedback] = useState<{
        type: "success" | "info" | "error";
        text: string;
    } | null>(null);
    const autoTriggeredRef = useRef(false);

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

        // Fetch existing attendance logs for this athlete
        fetch(`/api/attendance?phone=${encodeURIComponent(active.phone)}`)
            .then((r) => r.json())
            .then((data) => {
                if (data?.attendance && Array.isArray(data.attendance)) {
                    setLogs(data.attendance);
                }
            })
            .catch(() => {});

        // Fetch latest member status from /api/members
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

    const handleCheckIn = async (targetMember?: MemberData) => {
        const m = targetMember || member;
        if (!m || isCheckingIn) return;

        setIsCheckingIn(true);
        setCheckinFeedback(null);

        try {
            const res = await fetch("/api/attendance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    phone: m.phone,
                    name: m.name,
                    method: "QR",
                }),
            });

            const data = await res.json();
            if (res.ok && data.success) {
                if (data.attendanceLogs) {
                    setLogs(data.attendanceLogs);
                } else if (data.attendance) {
                    setLogs((prev) => {
                        const exists = prev.some((l) => l.date === data.attendance.date);
                        return exists ? prev : [data.attendance, ...prev];
                    });
                }

                if (data.member) {
                    setMember(data.member);
                    localStorage.setItem("ironcore_active_member", JSON.stringify(data.member));

                    const storedMembers = localStorage.getItem("ironcore_members_db");
                    if (storedMembers) {
                        try {
                            const list = JSON.parse(storedMembers);
                            if (Array.isArray(list)) {
                                const ten = data.member.phone.replace(/[^0-9]/g, "").slice(-10);
                                const updatedList = list.map((item: any) =>
                                    item.phone?.replace(/[^0-9]/g, "").slice(-10) === ten
                                        ? { ...item, ...data.member }
                                        : item
                                );
                                localStorage.setItem("ironcore_members_db", JSON.stringify(updatedList));
                            }
                        } catch {
                            // ignore
                        }
                    }
                }

                if (data.attendance?.date) {
                    localStorage.setItem("ironcore_last_checkin_date", data.attendance.date);
                }

                if (data.alreadyCheckedIn) {
                    setCheckinFeedback({
                        type: "info",
                        text: `✓ Aap aaj (${data.attendance?.time || ""}) pehle hi check-in kar chuke hain! (${data.attendance?.batch} Batch)`,
                    });
                } else {
                    setCheckinFeedback({
                        type: "success",
                        text: `🔥 Gate QR Check-In Verified! ${data.attendance?.batch} Batch (${data.attendance?.time}) — Streak boosted to ${data.member?.streakDays || m.streakDays + 1} Days!`,
                    });
                }
            } else {
                setCheckinFeedback({
                    type: "error",
                    text: data.error || "Check-in record karne me dikkat aayi.",
                });
            }
        } catch {
            setCheckinFeedback({
                type: "error",
                text: "Network error while checking in.",
            });
        } finally {
            setIsCheckingIn(false);
        }
    };

    // Auto-trigger check-in if scanned from Gate QR (?checkin=1)
    useEffect(() => {
        if (isMounted && autoCheckInParam && member && !autoTriggeredRef.current) {
            autoTriggeredRef.current = true;
            handleCheckIn(member);
        }
    }, [isMounted, autoCheckInParam, member]);

    if (!isMounted || !member) return null;

    const todayLog = logs.find((l) => l.date === todayDate);
    const hasCheckedInToday = Boolean(todayLog);
    const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=${encodeURIComponent(
        GATE_CHECKIN_URL
    )}&color=00ff87&bgcolor=0e0e10&margin=12`;

    return (
        <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto space-y-6">
            {/* Header */}
            <div className="border-b border-zinc-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                <div>
                    <span className="text-[10px] font-bold tracking-widest text-[#00ff87] uppercase font-mono">
                        SMART GATE ATTENDANCE
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-0.5 flex items-center gap-2">
                        <QrCode className="w-7 h-7 text-[#00ff87]" />
                        <span>Gate QR Check-In</span>
                    </h1>
                    <p className="text-xs text-zinc-400 mt-1">
                        Scan the reception standee QR or tap below to log your IST entry time, batch, and daily streak.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <button
                        onClick={() => window.print()}
                        className="text-xs font-semibold text-zinc-200 hover:text-white bg-[#181a20] hover:bg-zinc-800 border border-zinc-800 px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                    >
                        <Printer className="w-3.5 h-3.5 text-[#00ff87]" />
                        <span>Print Gate QR Poster</span>
                    </button>
                    <Link
                        href="/portal"
                        className="text-xs font-semibold text-zinc-400 hover:text-white bg-[#181a20] border border-zinc-800 px-3.5 py-2 rounded-xl transition-all"
                    >
                        ← Hub
                    </Link>
                </div>
            </div>

            {/* Expired / Due Plan Alert Banner */}
            {member.status !== "Paid" && (
                <div className="bg-red-500/10 border border-red-500/40 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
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

            {/* Live Check-In Feedback Banner */}
            {checkinFeedback && (
                <div
                    className={`p-4 rounded-2xl text-xs font-bold flex items-center gap-2.5 border print:hidden ${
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
                {/* Left: Scannable / Printable Gate QR Card */}
                <div className="lg:col-span-5 bg-[#141518] border border-zinc-800/80 rounded-2xl p-6 flex flex-col items-center text-center space-y-5 shadow-xl print:bg-white print:text-black print:border-black">
                    <div className="space-y-1">
                        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#00ff87] print:text-black">
                            {currentGym.name} • FRONT DESK GATE
                        </span>
                        <h2 className="text-lg font-black text-white print:text-black">
                            Scan to Mark Attendance
                        </h2>
                        <p className="text-[11px] text-zinc-400 print:text-zinc-700">
                            Point phone camera at this QR code upon entering the gym floor.
                        </p>
                    </div>

                    <div className="p-4 rounded-2xl bg-[#0e0e10] border-2 border-[#00ff87]/40 shadow-lg shadow-[#00ff87]/10">
                        <img
                            src={qrImageUrl}
                            alt="IronCore Gate Check-In QR"
                            width={210}
                            height={210}
                            className="rounded-lg"
                        />
                    </div>

                    <div className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-[10px] font-mono text-zinc-400 truncate print:text-black print:bg-zinc-100">
                        {GATE_CHECKIN_URL}
                    </div>

                    <button
                        onClick={() => handleCheckIn()}
                        disabled={isCheckingIn || hasCheckedInToday}
                        className={`w-full py-3.5 px-5 rounded-xl font-extrabold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 print:hidden ${
                            hasCheckedInToday
                                ? "bg-zinc-800 text-[#00ff87] border border-[#00ff87]/40 cursor-default"
                                : "bg-[#00ff87] hover:bg-[#00e57a] text-black shadow-lg shadow-[#00ff87]/20 active:scale-95 cursor-pointer"
                        }`}
                    >
                        {isCheckingIn ? (
                            <span>Verifying Gate Entry...</span>
                        ) : hasCheckedInToday ? (
                            <>
                                <CheckCircle2 className="w-4 h-4" />
                                <span>Checked In Today ({todayLog?.time})</span>
                            </>
                        ) : (
                            <>
                                <QrCode className="w-4 h-4" />
                                <span>Scan Gate QR / Check In Now</span>
                            </>
                        )}
                    </button>
                </div>

                {/* Right: 7-Day Weekly Tracker & Recent Gate History */}
                <div className="lg:col-span-7 space-y-6 print:hidden">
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
                                No check-in logs recorded yet. Tap &quot;Check In Now&quot; to log today&apos;s visit!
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
                                                    {log.time} • via {log.method}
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
                                            {log.batch} Batch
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
