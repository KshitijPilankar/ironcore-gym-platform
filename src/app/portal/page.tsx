"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Ticket, Flame, Check, QrCode, Trophy, Target, Scale, Activity, Dumbbell, FileText, MessageCircle, Phone, Send, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { currentGym } from "@/gymConfig";
import RazorpayPaymentBtn from "@/components/RazorpayPaymentBtn";

interface WeightEntry {
    date: string;
    weightKg: number;
}

interface Member {
    id: string;
    name: string;
    phone: string;
    plan: string;
    dueDate: string;
    streakDays: number;
    status: "Due" | "Paid" | "Overdue";
    targetWeightKg?: number;
    weightHistory?: WeightEntry[];
}

interface ChatMessage {
    id: string;
    sender: "member" | "admin";
    text: string;
    timestamp: string;
    status?: "sent" | "delivered" | "read";
    isTemplate?: boolean;
}

interface ChatMember {
    id: string;
    name: string;
    phone: string;
    plan: string;
    streakDays: number;
    avatarBg: string;
    unreadCount: number;
    metaWindowActive: boolean;
    windowHoursRemaining: number;
    dueDate: string;
    lastMessage: string;
    lastTime: string;
    messages: ChatMessage[];
}

const DEFAULT_MEMBER: Member = {
    id: "mem-kshitij",
    name: "Kshitij Pilankar",
    phone: "919004884885",
    plan: "Smart Pass",
    dueDate: "2026-11-20",
    streakDays: 2,
    status: "Due",
    targetWeightKg: 70,
    weightHistory: [
        { date: "2026-10-25", weightKg: 73.2 },
        { date: "2026-10-28", weightKg: 72.4 },
        { date: "2026-11-01", weightKg: 71.8 },
    ],
};

export default function MemberPortalDashboard() {
    const router = useRouter();
    const [member, setMember] = useState<Member>(DEFAULT_MEMBER);
    const [targetWeight, setTargetWeight] = useState<number>(70);
    const [loggedWeight, setLoggedWeight] = useState<string>("");
    const [hasCheckedInToday, setHasCheckedInToday] = useState<boolean>(false);
    const [weightLogs, setWeightLogs] = useState<WeightEntry[]>(DEFAULT_MEMBER.weightHistory || []);
    const [leaderboard, setLeaderboard] = useState<Member[]>([]);
    const [isMounted, setIsMounted] = useState<boolean>(false);
    const [renewDurationId, setRenewDurationId] = useState<"1m" | "3m" | "12m">("1m");
    const [assignedWorkout, setAssignedWorkout] = useState<{
        title: string;
        trainerName: string;
        exercises: { id: string; name: string; sets: number; reps: string; notes?: string }[];
    } | null>(null);
    const [completedExIds, setCompletedExIds] = useState<string[]>([]);
    const [dietSummary, setDietSummary] = useState<{
        goal: string;
        calories: number;
        proteinG: number;
        carbsG: number;
        fatG: number;
    } | null>(null);

    const calculateDaysLeft = (dueDateStr: string): number => {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const due = new Date(dueDateStr);
            due.setHours(0, 0, 0, 0);
            const diffTime = due.getTime() - today.getTime();
            return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        } catch {
            return 0;
        }
    };

    const handleSignOut = async () => {
        try {
            await fetch("/api/auth/logout", { method: "POST" });
        } catch (e) {
            console.error("Logout error:", e);
        }
        if (typeof window !== "undefined") {
            localStorage.removeItem("ironcore_active_member");
            localStorage.removeItem("ironcore_member_session");
        }
        router.push("/login");
    };

    // Chat Drawer States
    const [isChatOpen, setIsChatOpen] = useState<boolean>(false);
    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [chatInput, setChatInput] = useState<string>("");
    const [hasUnreadSupport, setHasUnreadSupport] = useState<boolean>(true);
    const chatEndRef = useRef<HTMLDivElement | null>(null);

    // 1. Resilient active member & session loader with fallback
    useEffect(() => {
        let activeMember: Member = DEFAULT_MEMBER;

        try {
            // Read active member & session from localStorage
            const storedSession = typeof window !== "undefined" ? localStorage.getItem("ironcore_member_session") : null;
            const storedActive = typeof window !== "undefined" ? localStorage.getItem("ironcore_active_member") : null;

            if (storedActive) {
                try {
                    const parsed = JSON.parse(storedActive);
                    if (parsed && typeof parsed === "object" && parsed.name) {
                        activeMember = {
                            ...DEFAULT_MEMBER,
                            ...parsed,
                        };
                    }
                } catch (parseErr) {
                    console.warn("Corrupted ironcore_active_member in localStorage, using default", parseErr);
                }
            } else {
                // If ironcore_active_member is absent, check ironcore_members_db
                const storedMembers = typeof window !== "undefined" ? localStorage.getItem("ironcore_members_db") : null;
                if (storedMembers) {
                    try {
                        const membersList: Member[] = JSON.parse(storedMembers);
                        if (Array.isArray(membersList) && membersList.length > 0) {
                            activeMember = {
                                ...DEFAULT_MEMBER,
                                ...membersList[0],
                            };
                        }
                    } catch (dbErr) {
                        console.warn("Failed to parse ironcore_members_db", dbErr);
                    }
                }
            }

            // Sync back to localStorage for persistence
            if (typeof window !== "undefined") {
                if (!storedActive) {
                    localStorage.setItem("ironcore_active_member", JSON.stringify(activeMember));
                }
                if (!storedSession) {
                    localStorage.setItem("ironcore_member_session", "authenticated");
                }
            }

            setMember(activeMember);
            setTargetWeight(activeMember.targetWeightKg || 70);

            const defaultLogs: WeightEntry[] =
                activeMember.weightHistory && activeMember.weightHistory.length > 0
                    ? activeMember.weightHistory
                    : [
                        { date: "2026-10-25", weightKg: 73.2 },
                        { date: "2026-10-28", weightKg: 72.4 },
                        { date: "2026-11-01", weightKg: 71.8 },
                    ];
            setWeightLogs(defaultLogs);

            // Check-in status check for today
            if (typeof window !== "undefined") {
                const checkinDate = localStorage.getItem("ironcore_last_checkin_date");
                const today = new Date().toISOString().split("T")[0];
                if (checkinDate === today) {
                    setHasCheckedInToday(true);
                }
            }

            // Load or initialize member chat thread from CRM chat roster
            const memberName = activeMember.name || "Kshitij Pilankar";
            if (typeof window !== "undefined") {
                const savedRoster = localStorage.getItem("ironcore_crm_chat_roster");
                if (savedRoster) {
                    try {
                        const roster: ChatMember[] = JSON.parse(savedRoster);
                        const matching = roster.find(
                            (m) => m.name.toLowerCase() === memberName.toLowerCase()
                        );
                        if (matching && matching.messages && matching.messages.length > 0) {
                            setChatMessages(matching.messages);
                        } else {
                            initDefaultChat(memberName);
                        }
                    } catch (err) {
                        console.error("Failed to load chat roster", err);
                        initDefaultChat(memberName);
                    }
                } else {
                    initDefaultChat(memberName);
                }
            } else {
                initDefaultChat(memberName);
            }
            // Load dynamic leaderboard from members database
            if (typeof window !== "undefined") {
                const storedRoster = localStorage.getItem("ironcore_members_db");
                if (storedRoster) {
                    try {
                        const parsedList: Member[] = JSON.parse(storedRoster);
                        if (Array.isArray(parsedList) && parsedList.length > 0) {
                            const sorted = [...parsedList]
                                .sort((a, b) => (b.streakDays || 0) - (a.streakDays || 0))
                                .slice(0, 3);
                            setLeaderboard(sorted);
                        }
                    } catch {
                        // ignore
                    }
                }
            }

            // Also fetch fresh from /api/members for cross-device sync
            fetch("/api/members")
                .then((r) => r.json())
                .then((data) => {
                    if (data?.members && Array.isArray(data.members) && data.members.length > 0) {
                        const sorted = [...data.members]
                            .sort((a: any, b: any) => (b.streakDays || 0) - (a.streakDays || 0))
                            .slice(0, 3);
                        setLeaderboard(sorted);
                    }
                })
                .catch(() => {});

            // Fetch Trainer-Assigned Workout & Diet Summary
            const targetPhone = activeMember.phone || "919004884885";
            const todayKey = new Intl.DateTimeFormat("en-CA", {
                timeZone: "Asia/Kolkata",
                year: "numeric",
                month: "2-digit",
                day: "2-digit",
            }).format(new Date());
            const checklistStorageKey = `ironcore_daily_checklist_${todayKey}_${targetPhone.replace(/[^0-9]/g, "").slice(-10)}`;
            try {
                const savedChecks = localStorage.getItem(checklistStorageKey);
                if (savedChecks) setCompletedExIds(JSON.parse(savedChecks));
            } catch {
                // ignore
            }

            fetch(`/api/assigned-workouts?phone=${encodeURIComponent(targetPhone)}`)
                .then((r) => r.json())
                .then((data) => {
                    if (data?.assignedWorkout) setAssignedWorkout(data.assignedWorkout);
                })
                .catch(() => {});

            fetch(`/api/diet?phone=${encodeURIComponent(targetPhone)}`)
                .then((r) => r.json())
                .then((data) => {
                    if (data?.dietPlan) setDietSummary(data.dietPlan);
                })
                .catch(() => {});
        } catch (criticalErr) {
            console.error("Error hydrating athlete portal dashboard:", criticalErr);
            setMember(DEFAULT_MEMBER);
            setTargetWeight(70);
            setWeightLogs(DEFAULT_MEMBER.weightHistory || []);
            initDefaultChat(DEFAULT_MEMBER.name);
        } finally {
            setIsMounted(true);
        }
    }, []);

    const initDefaultChat = (name: string) => {
        const initialMsgs: ChatMessage[] = [
            {
                id: "msg-init-1",
                sender: "admin",
                text: `Hi ${name}! 👋 Welcome to IronCore Coach & Desk Support. How can we assist your training or membership today?`,
                timestamp: "10:00 AM",
                status: "read",
            },
        ];
        setChatMessages(initialMsgs);
    };

    // Scroll to bottom when messages change or chat drawer opens
    useEffect(() => {
        if (isChatOpen) {
            chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
            setHasUnreadSupport(false);
        }
    }, [chatMessages, isChatOpen]);

    // 2. Daily Check-in Handler (Synced to /api/attendance & Supabase)
    const handleDailyCheckIn = async () => {
        if (!member) return;

        const today = new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).format(new Date());

        let finalMember: Member = {
            ...member,
            streakDays: member.streakDays + 1,
        };
        let messageText = `🔥 Checked in successfully! Current streak boosted to ${finalMember.streakDays} Days.`;

        try {
            const res = await fetch("/api/attendance", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    phone: member.phone,
                    name: member.name,
                    method: "Portal",
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                if (data.member) {
                    finalMember = { ...member, ...data.member };
                }
                if (data.alreadyCheckedIn) {
                    messageText = `✓ Aap aaj pehle hi check in kar chuke hain (${data.attendance?.time || ""})! Streak: ${finalMember.streakDays} Days.`;
                } else {
                    messageText = `🔥 Checked in (${data.attendance?.batch} Batch • ${data.attendance?.time})! Streak boosted to ${finalMember.streakDays} Days.`;
                }
            }
        } catch (err) {
            console.warn("Offline fallback for daily check-in:", err);
        }

        setMember(finalMember);
        setHasCheckedInToday(true);
        localStorage.setItem("ironcore_last_checkin_date", today);
        localStorage.setItem("ironcore_active_member", JSON.stringify(finalMember));

        const storedMembers = localStorage.getItem("ironcore_members_db");
        if (storedMembers) {
            try {
                const membersList: Member[] = JSON.parse(storedMembers);
                const ten = finalMember.phone.replace(/[^0-9]/g, "").slice(-10);
                const updatedList = membersList.map((m) =>
                    m.id === member.id || m.phone?.replace(/[^0-9]/g, "").slice(-10) === ten
                        ? { ...m, streakDays: finalMember.streakDays }
                        : m
                );
                localStorage.setItem("ironcore_members_db", JSON.stringify(updatedList));
                setLeaderboard(
                    [...updatedList]
                        .sort((a, b) => (b.streakDays || 0) - (a.streakDays || 0))
                        .slice(0, 3)
                );
            } catch (err) {
                console.error("Failed to sync check-in with CRM", err);
            }
        }

        alert(messageText);
    };

    // 3. Log Body Weight Handler
    const handleAddWeightLog = (e: React.FormEvent) => {
        e.preventDefault();
        const val = parseFloat(loggedWeight);
        if (isNaN(val) || val <= 0) return;

        const today = new Date().toISOString().split("T")[0];
        const newEntry: WeightEntry = { date: today, weightKg: val };
        const updatedLogs = [newEntry, ...weightLogs];

        setWeightLogs(updatedLogs);
        setLoggedWeight("");

        if (member) {
            const updatedMember = { ...member, weightHistory: updatedLogs };
            setMember(updatedMember);

            const storedMembers = localStorage.getItem("ironcore_members_db");
            if (storedMembers) {
                try {
                    const membersList: Member[] = JSON.parse(storedMembers);
                    const updatedList = membersList.map((m) =>
                        m.id === member.id ? { ...m, weightHistory: updatedLogs } : m
                    );
                    localStorage.setItem("ironcore_members_db", JSON.stringify(updatedList));
                } catch (err) {
                    console.error("Failed to update weight in storage", err);
                }
            }
        }
    };

    // 4. Save Target Weight Goal
    const handleSaveGoal = () => {
        if (member) {
            const updatedMember = { ...member, targetWeightKg: targetWeight };
            setMember(updatedMember);

            const storedMembers = localStorage.getItem("ironcore_members_db");
            if (storedMembers) {
                try {
                    const membersList: Member[] = JSON.parse(storedMembers);
                    const updatedList = membersList.map((m) =>
                        m.id === member.id ? { ...m, targetWeightKg: targetWeight } : m
                    );
                    localStorage.setItem("ironcore_members_db", JSON.stringify(updatedList));
                } catch (err) {
                    console.error("Failed to update target weight", err);
                }
            }
        }
        alert(`🎯 Target Weight updated to ${targetWeight} kg!`);
    };

    // 5. Member sends message via slide-up chat drawer
    const handleSendMemberMessage = (e: React.FormEvent) => {
        e.preventDefault();
        const text = chatInput.trim();
        if (!text || !member) return;

        const timeStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        const newMsg: ChatMessage = {
            id: `msg-${Date.now()}`,
            sender: "member",
            text,
            timestamp: timeStr,
            status: "delivered",
        };

        const updatedMessages = [...chatMessages, newMsg];
        setChatMessages(updatedMessages);
        setChatInput("");

        const savedRoster = localStorage.getItem("ironcore_crm_chat_roster");
        if (savedRoster) {
            try {
                const roster: ChatMember[] = JSON.parse(savedRoster);
                const memberIndex = roster.findIndex(
                    (m) => m.name.toLowerCase() === member.name.toLowerCase()
                );

                if (memberIndex >= 0) {
                    roster[memberIndex] = {
                        ...roster[memberIndex],
                        lastMessage: text,
                        lastTime: timeStr,
                        unreadCount: (roster[memberIndex].unreadCount || 0) + 1,
                        messages: [...roster[memberIndex].messages, newMsg],
                    };
                    localStorage.setItem("ironcore_crm_chat_roster", JSON.stringify(roster));
                }
            } catch (err) {
                console.error("Failed to sync member message to CRM", err);
            }
        }

        setTimeout(() => {
            const replyMsg: ChatMessage = {
                id: `reply-${Date.now()}`,
                sender: "admin",
                text: "Thanks for reaching out! A coach or desk manager has received your message and will respond shortly. You can also tap 'Direct WhatsApp' above for urgent support.",
                timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                status: "read",
            };
            setChatMessages((prev) => [...prev, replyMsg]);
        }, 1200);
    };

    const directWhatsAppUrl = `https://wa.me/${currentGym.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
        `Hi ${currentGym.name} Coach, this is ${member.name} (${member.plan}). I need assistance with my workout plan & desk support.`
    )}`;

    const latestWeight = weightLogs.length > 0 ? weightLogs[0].weightKg : 72;
    const weightDifference = (latestWeight - targetWeight).toFixed(1);

    if (!isMounted) return null;

    return (
        <div className="min-h-screen bg-surface-subtle text-ink p-6 lg:p-10 font-sans relative">
            <div className="max-w-5xl mx-auto space-y-8">
                {/* Page Title & Greeting */}
                <div className="border-b border-line pb-4">
                    <span className="text-[10px] font-bold tracking-wider text-primary-ink uppercase font-mono">
                        ATHLETE PERFORMANCE HUB
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight mt-0.5">
                        Hi, <span className="text-ink">{member.name}</span>
                    </h1>
                    <p className="text-xs text-ink-muted mt-1">
                        Welcome back to your personalized training & nutrition dashboard.
                    </p>
                </div>

                {/* Membership Plan & 1-Click In-Portal Renewal Action Bar */}
                <div className="bg-surface border border-line rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg">
                    <div className="flex items-center gap-3.5">
                        <div className="w-11 h-11 rounded-xl bg-primary-soft border border-primary/30 flex items-center justify-center text-xl shrink-0">
                            <Ticket className="w-5 h-5 text-primary-ink" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs font-bold text-ink uppercase tracking-wider">
                                    {member.plan}
                                </span>
                                <span className={`text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase ${
                                    member.status === "Paid"
                                        ? "bg-primary-soft text-primary-ink border border-primary/30"
                                        : "bg-warning-soft text-warning-ink border border-warning/30"
                                }`}>
                                    {member.status}
                                </span>
                                {(() => {
                                    const days = calculateDaysLeft(member.dueDate);
                                    if (days < 0) {
                                        return (
                                            <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase bg-danger-soft text-danger-ink border border-danger/30">
                                                Overdue ({Math.abs(days)}d)
                                            </span>
                                        );
                                    } else if (days === 0) {
                                        return (
                                            <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase bg-warning-soft text-warning-ink border border-warning/30 animate-pulse">
                                                Expires Today
                                            </span>
                                        );
                                    } else if (days <= 7) {
                                        return (
                                            <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase bg-warning-soft text-warning-ink border border-warning/30">
                                                Expires in {days} Days
                                            </span>
                                        );
                                    } else {
                                        return (
                                            <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold uppercase bg-primary-soft text-primary-ink border border-primary/30">
                                                {days} Days Left
                                            </span>
                                        );
                                    }
                                })()}
                            </div>
                            <p className="text-[11px] text-ink-muted mt-0.5 font-mono">
                                Renewal Due Date: <span className="text-ink font-bold">{member.dueDate}</span>
                            </p>
                        </div>
                    </div>

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        {(() => {
                            const tier =
                                currentGym.durationTiers.find((t) => t.id === renewDurationId) ||
                                currentGym.durationTiers[0];
                            const isSmart = member.plan.toLowerCase().includes("smart");
                            const renewAmount = isSmart ? tier.smartPrice : tier.id === "1m" ? 1499 : tier.standardPrice;

                            return (
                                <>
                                    <div className="flex items-center bg-surface border border-line p-1 rounded-xl">
                                        {currentGym.durationTiers.map((t) => (
                                            <button
                                                key={t.id}
                                                type="button"
                                                onClick={() => setRenewDurationId(t.id)}
                                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono transition-all cursor-pointer ${
                                                    renewDurationId === t.id
                                                        ? "bg-primary text-white"
                                                        : "text-ink-muted hover:text-ink"
                                                }`}
                                            >
                                                {t.id.toUpperCase()}
                                            </button>
                                        ))}
                                    </div>
                                    <RazorpayPaymentBtn
                                        amount={renewAmount}
                                        planName={`${member.plan} (${tier.label})`}
                                        durationDays={tier.days}
                                        memberName={member.name}
                                        memberPhone={member.phone}
                                        buttonText={`Renew (${tier.days}d • ₹${renewAmount.toLocaleString("en-IN")})`}
                                        className="w-full sm:w-auto bg-primary hover:bg-primary-hover text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                                        onSuccess={() => {
                                            const nextDue = new Date(Date.now() + tier.days * 24 * 60 * 60 * 1000)
                                                .toISOString()
                                                .split("T")[0];
                                            const updated = { ...member, status: "Paid" as const, dueDate: nextDue };
                                            setMember(updated);
                                            localStorage.setItem("ironcore_active_member", JSON.stringify(updated));
                                        }}
                                    />
                                </>
                            );
                        })()}
                    </div>
                </div>

                {/* Hero Check-in & Streak Card */}
                <div className="bg-surface border border-line rounded-2xl p-6 sm:p-8 flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl relative overflow-hidden">
                    <div className="space-y-2 text-center md:text-left z-10">
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-warning-soft text-warning-ink border border-warning/30">
                            <Flame className="w-3.5 h-3.5" /> Snapchat-style streak
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-semibold tracking-tight text-ink">
                            {member.streakDays}{" "}
                            <span className="text-lg sm:text-xl font-normal text-ink-muted">Days Unbroken</span>
                        </h2>
                        <p className="text-xs text-ink-muted max-w-md">
                            Maintain your streak by checking in every gym day. Top 3 athletes receive Whey Protein & Merchandise rewards.
                        </p>
                    </div>

                    <div className="flex flex-col sm:flex-row items-center gap-3 w-full md:w-auto z-10">
                        <button
                            onClick={handleDailyCheckIn}
                            disabled={hasCheckedInToday}
                            className={`w-full sm:w-auto px-6 py-3.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg ${hasCheckedInToday
                                    ? "bg-surface-muted text-ink-subtle cursor-not-allowed border border-line-strong"
                                    : "bg-primary hover:bg-primary-hover text-white active:scale-95 cursor-pointer"
                                }`}
                        >
                            {hasCheckedInToday ? <Check className="w-4 h-4" /> : <QrCode className="w-4 h-4" />}
                            <span>{hasCheckedInToday ? "Checked In Today" : "Check In At Gym"}</span>
                        </button>
                    </div>
                </div>

                {/* Assigned Daily Workout Checklist & My Diet & Macros */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    {/* Aaj ka Assigned Workout Checklist */}
                    <div className="lg:col-span-7 bg-surface border border-line rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg">
                        <div className="flex items-start justify-between gap-3">
                            <div>
                                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-primary-ink">
                                    {assignedWorkout?.trainerName || "Coach Vikram"} • Today&apos;s Program
                                </span>
                                <h3 className="text-base font-semibold text-ink mt-0.5">
                                    Aaj ka assigned workout
                                </h3>
                                <p className="text-xs text-ink-muted">
                                    {assignedWorkout?.title || "Push Day — Chest, Shoulders & Triceps"}
                                </p>
                            </div>
                            {assignedWorkout && assignedWorkout.exercises.length > 0 && (
                                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-primary-soft text-primary-ink border border-primary/30">
                                    {completedExIds.length}/{assignedWorkout.exercises.length} Completed
                                </span>
                            )}
                        </div>

                        {assignedWorkout && assignedWorkout.exercises.length > 0 ? (
                            <>
                                <div className="w-full h-2 bg-surface rounded-full overflow-hidden border border-line">
                                    <div
                                        className="h-full bg-primary transition-all duration-300"
                                        style={{
                                            width: `${Math.round(
                                                (completedExIds.length / assignedWorkout.exercises.length) * 100
                                            )}%`,
                                        }}
                                    />
                                </div>

                                <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                    {assignedWorkout.exercises.map((ex) => {
                                        const done = completedExIds.includes(ex.id);
                                        return (
                                            <button
                                                key={ex.id}
                                                type="button"
                                                onClick={() => {
                                                    const next = done
                                                        ? completedExIds.filter((id) => id !== ex.id)
                                                        : [...completedExIds, ex.id];
                                                    setCompletedExIds(next);
                                                    const todayKey = new Intl.DateTimeFormat("en-CA", {
                                                        timeZone: "Asia/Kolkata",
                                                        year: "numeric",
                                                        month: "2-digit",
                                                        day: "2-digit",
                                                    }).format(new Date());
                                                    const key = `ironcore_daily_checklist_${todayKey}_${member.phone
                                                        .replace(/[^0-9]/g, "")
                                                        .slice(-10)}`;
                                                    localStorage.setItem(key, JSON.stringify(next));
                                                }}
                                                className={`w-full text-left p-3 rounded-xl border transition-all flex items-center justify-between gap-3 cursor-pointer ${
                                                    done
                                                        ? "bg-primary-soft border-primary/30 text-ink"
                                                        : "bg-surface border-line text-ink hover:border-line-strong"
                                                }`}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <span
                                                        className={`w-5 h-5 rounded-md flex items-center justify-center text-xs font-semibold border ${
                                                            done
                                                                ? "bg-primary text-white border-primary"
                                                                : "bg-surface border-line-strong text-transparent"
                                                        }`}
                                                    >
                                                        ✓
                                                    </span>
                                                    <div>
                                                        <span className={`text-xs font-bold block ${done ? "line-through text-ink-muted" : ""}`}>
                                                            {ex.name}
                                                        </span>
                                                        {ex.notes && (
                                                            <span className="text-[10px] text-ink-subtle">{ex.notes}</span>
                                                        )}
                                                    </div>
                                                </div>
                                                <span className="text-[11px] font-mono text-primary-ink font-bold whitespace-nowrap">
                                                    {ex.sets} × {ex.reps}
                                                </span>
                                            </button>
                                        );
                                    })}
                                </div>
                            </>
                        ) : (
                            <p className="text-xs text-ink-subtle py-4 font-mono">
                                Coach ne abhi tak aaj ka workout assign nahi kiya hai.
                            </p>
                        )}
                    </div>

                    {/* My Diet & Macros Card */}
                    <div className="lg:col-span-5 bg-surface border border-line rounded-2xl p-5 sm:p-6 flex flex-col justify-between space-y-4 shadow-lg">
                        <div className="space-y-3">
                            <div className="flex items-center justify-between">
                                <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-primary-ink">
                                    NUTRITION TARGETS
                                </span>
                                <span className="text-[10px] font-mono text-ink-muted">
                                    {dietSummary?.goal || "Lean Muscle"}
                                </span>
                            </div>
                            <h3 className="text-base font-semibold text-ink">My diet &amp; macros</h3>

                            <div className="bg-surface border border-line rounded-xl p-4 text-center">
                                <span className="text-[10px] uppercase font-bold text-ink-muted block">
                                    Daily Calorie Target
                                </span>
                                <div className="text-3xl font-semibold text-ink font-mono mt-0.5">
                                    {(dietSummary?.calories || 2400).toLocaleString("en-IN")}{" "}
                                    <span className="text-xs font-normal text-primary-ink">kcal</span>
                                </div>
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center font-mono">
                                <div className="bg-surface border border-line rounded-xl p-2.5">
                                    <span className="text-[10px] text-ink-muted block">Protein</span>
                                    <span className="text-sm font-semibold text-primary-ink">{dietSummary?.proteinG || 165}g</span>
                                </div>
                                <div className="bg-surface border border-line rounded-xl p-2.5">
                                    <span className="text-[10px] text-ink-muted block">Carbs</span>
                                    <span className="text-sm font-semibold text-sky-700">{dietSummary?.carbsG || 280}g</span>
                                </div>
                                <div className="bg-surface border border-line rounded-xl p-2.5">
                                    <span className="text-[10px] text-ink-muted block">Fat</span>
                                    <span className="text-sm font-semibold text-warning-ink">{dietSummary?.fatG || 65}g</span>
                                </div>
                            </div>
                        </div>

                        <Link
                            href="/portal/diet"
                            className="w-full py-2.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white font-semibold text-xs uppercase tracking-wider text-center transition-all shadow-md"
                        >
                            View Full 4-Meal Diet Chart →
                        </Link>
                    </div>
                </div>

                {/* Dynamic Gym Streak Leaderboard */}
                <div className="bg-surface border border-line rounded-2xl p-5 sm:p-6 space-y-4 shadow-lg">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-line pb-3">
                        <div className="flex items-center gap-2">
                            <Trophy className="w-5 h-5 text-warning-ink" />
                            <div>
                                <h3 className="text-sm font-bold text-ink">Monthly Streak Cup Leaderboard</h3>
                                <p className="text-[11px] text-ink-muted">Live rankings of the top 3 most consistent IronCore athletes</p>
                            </div>
                        </div>
                        <div className="self-start sm:self-auto bg-surface border border-line text-ink-muted text-[10px] font-semibold px-3 py-1 rounded-full font-mono">
                            Prize: 1x Isolate Whey Tub
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {(leaderboard.length > 0 ? leaderboard : [
                            { id: "1", name: "Sneha Patel", streakDays: 31, plan: "Standard Gym" },
                            { id: "2", name: "Aman Sharma", streakDays: 24, plan: "Smart Fitness" },
                            { id: "3", name: "Sachin Pilankar", streakDays: 18, plan: "Standard Gym" }
                        ] as Member[]).slice(0, 3).map((topAthlete, idx) => {
                            const rankColor = idx === 0 ? "text-primary-ink" : idx === 1 ? "text-ink-muted" : "text-warning-ink";
                            const isMe = topAthlete.name.toLowerCase() === member.name.toLowerCase();

                            return (
                                <div
                                    key={topAthlete.id || idx}
                                    className={`bg-surface border rounded-xl p-3.5 flex items-center justify-between transition-all ${
                                        isMe ? "border-primary/60 shadow-md" : "border-line"
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <Trophy className={`w-4 h-4 ${rankColor}`} />
                                        <div>
                                            <div className="flex items-center gap-1.5">
                                                <span className={`text-[10px] font-bold uppercase tracking-wider font-mono ${rankColor}`}>
                                                    Rank #{idx + 1}
                                                </span>
                                                {isMe && (
                                                    <span className="bg-primary-soft text-primary-ink text-[9px] font-bold px-1.5 py-0.2 rounded">
                                                        YOU
                                                    </span>
                                                )}
                                            </div>
                                            <span className="text-xs font-semibold text-ink block truncate max-w-[120px]">
                                                {topAthlete.name}
                                            </span>
                                        </div>
                                    </div>
                                    <span className="text-xs font-bold text-warning-ink font-mono flex items-center gap-1">
                                        <Flame className="w-3.5 h-3.5" /> {topAthlete.streakDays || 0}d
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Metric Modules: Target Weight & Log Weight */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Target Weight Goal Module */}
                    <div className="bg-surface border border-line rounded-2xl p-6 space-y-5">
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                                    <Target className="w-4 h-4 text-primary-ink" /> Target weight goal
                                </h3>
                                <p className="text-xs text-ink-subtle mt-0.5">
                                    Set and manage your target physique weight
                                </p>
                            </div>
                            <span className="text-xs font-bold font-mono px-2.5 py-1 rounded-md bg-surface border border-line text-primary-ink">
                                Current: {latestWeight} kg
                            </span>
                        </div>

                        <div className="bg-surface border border-line rounded-xl p-5 text-center space-y-3">
                            <span className="text-[11px] font-semibold tracking-wider text-ink-muted uppercase">
                                Goal Physique Weight
                            </span>
                            <div className="text-4xl font-semibold text-ink font-mono">
                                {targetWeight} <span className="text-lg font-normal text-ink-subtle">kg</span>
                            </div>
                            <input
                                type="range"
                                min="45"
                                max="120"
                                step="0.5"
                                value={targetWeight}
                                onChange={(e) => setTargetWeight(parseFloat(e.target.value))}
                                className="w-full accent-primary cursor-pointer"
                            />
                            <div className="flex justify-between text-[10px] text-ink-subtle font-mono">
                                <span>45 kg</span>
                                <span>Delta: {weightDifference} kg to goal</span>
                                <span>120 kg</span>
                            </div>
                        </div>

                        <button
                            onClick={handleSaveGoal}
                            className="w-full bg-surface hover:bg-surface-subtle border border-line text-ink font-semibold text-xs py-2.5 rounded-xl transition-all cursor-pointer"
                        >
                            Save Target Goal
                        </button>
                    </div>

                    {/* Daily Body Weight Logger */}
                    <div className="bg-surface border border-line rounded-2xl p-6 space-y-5">
                        <div>
                            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
                                <Scale className="w-4 h-4 text-primary-ink" /> Log daily body weight
                            </h3>
                            <p className="text-xs text-ink-subtle mt-0.5">
                                Track morning weigh-ins for consistent body composition
                            </p>
                        </div>

                        <form onSubmit={handleAddWeightLog} className="flex gap-2">
                            <input
                                type="number"
                                step="0.1"
                                required
                                placeholder="Enter today's weight (kg)..."
                                value={loggedWeight}
                                onChange={(e) => setLoggedWeight(e.target.value)}
                                className="flex-1 bg-surface border border-line rounded-xl px-3.5 py-2.5 text-xs text-ink placeholder-ink-subtle focus:outline-none focus:border-primary"
                            />
                            <button
                                type="submit"
                                className="bg-primary hover:bg-primary-hover text-white font-semibold text-xs px-4 py-2.5 rounded-xl transition-all shadow-md cursor-pointer"
                            >
                                Log Entry
                            </button>
                        </form>

                        <div className="space-y-2 pt-1">
                            <span className="text-[10px] font-bold text-ink-subtle uppercase tracking-wider block">
                                Recent Weigh-ins
                            </span>
                            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                                {weightLogs.map((log, idx) => (
                                    <div
                                        key={idx}
                                        className="flex items-center justify-between bg-surface border border-line rounded-lg px-3.5 py-2 text-xs"
                                    >
                                        <span className="font-mono text-ink-muted">{log.date}</span>
                                        <span className="font-bold text-ink font-mono">
                                            {log.weightKg.toFixed(1)} kg
                                        </span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>

                {/* 4-Column Feature Hub Navigation: Uniform Styling across all 4 cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                    {/* Card 1: 3D Muscle Volume Heatmap */}
                    <div className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between hover:border-primary/30 transition-all group">
                        <div>
                            <Activity className="w-5 h-5 text-primary-ink" />
                            <h4 className="text-sm font-bold text-ink mt-2 group-hover:text-primary-ink transition-colors">
                                3D Muscle Heatmap
                            </h4>
                            <p className="text-xs text-ink-subtle mt-1">
                                Weekly volume load mapped across full-body muscle anatomy.
                            </p>
                        </div>
                        <div className="pt-4">
                            <Link
                                href="/portal/stats"
                                className="inline-block w-full text-center bg-surface group-hover:bg-primary group-hover:text-white border border-line text-ink-muted font-semibold text-xs py-2 rounded-lg transition-all"
                            >
                                View Stats →
                            </Link>
                        </div>
                    </div>

                    {/* Card 2: 5,600+ Exercise Engine */}
                    <div className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between hover:border-primary/30 transition-all group">
                        <div>
                            <Dumbbell className="w-5 h-5 text-primary-ink" />
                            <h4 className="text-sm font-bold text-ink mt-2 group-hover:text-primary-ink transition-colors">
                                5,600+ Exercise Engine
                            </h4>
                            <p className="text-xs text-ink-subtle mt-1">
                                Filter by equipment, barbell, dumbbell, and calisthenics.
                            </p>
                        </div>
                        <div className="pt-4">
                            <Link
                                href="/portal/exercises"
                                className="inline-block w-full text-center bg-surface group-hover:bg-primary group-hover:text-white border border-line text-ink-muted font-semibold text-xs py-2 rounded-lg transition-all"
                            >
                                Explore →
                            </Link>
                        </div>
                    </div>

                    {/* Card 3: Workout History & PDF Reports */}
                    <div className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between hover:border-primary/30 transition-all group">
                        <div>
                            <FileText className="w-5 h-5 text-primary-ink" />
                            <h4 className="text-sm font-bold text-ink mt-2 group-hover:text-primary-ink transition-colors">
                                Workout History & Logbook
                            </h4>
                            <p className="text-xs text-ink-subtle mt-1">
                                Review past sessions, progressive overload, and print PDF reports.
                            </p>
                        </div>
                        <div className="pt-4">
                            <Link
                                href="/portal/history"
                                className="inline-block w-full text-center bg-surface group-hover:bg-primary group-hover:text-white border border-line text-ink-muted font-semibold text-xs py-2 rounded-lg transition-all"
                            >
                                History →
                            </Link>
                        </div>
                    </div>

                    {/* Card 4: Coach & Desk Support (Consistent structure & smooth hover matching Cards 1-3) */}
                    <div className="bg-surface border border-line rounded-xl p-5 flex flex-col justify-between hover:border-primary/30 transition-all group">
                        <div>
                            <MessageCircle className="w-5 h-5 text-primary-ink" />
                            <h4 className="text-sm font-bold text-ink mt-2 group-hover:text-primary-ink transition-colors">
                                Coach & Desk Support
                            </h4>
                            <p className="text-xs text-ink-subtle mt-1">
                                Instant 24/7 direct WhatsApp desk & trainer assistance.
                            </p>
                        </div>
                        <div className="pt-4">
                            <Link
                                href="/portal/support"
                                className="inline-block w-full text-center bg-surface group-hover:bg-primary group-hover:text-white border border-line text-ink-muted font-semibold text-xs py-2 rounded-lg transition-all"
                            >
                                Open Chat →
                            </Link>
                        </div>
                    </div>
                </div>
            </div>

            {/* ========================================================================= */}
            {/* FLOATING CHAT WIDGET & MINI SLIDE-UP CHAT DRAWER                          */}
            {/* ========================================================================= */}

            {/* Mini Slide-Up Chat Drawer */}
            {isChatOpen && (
                <div className="fixed bottom-36 lg:bottom-24 right-4 sm:right-6 z-50 w-[92vw] sm:w-[380px] h-[520px] max-h-[calc(100vh-10rem)] lg:max-h-[82vh] bg-surface border border-line rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-bottom-5 duration-200">
                    {/* Drawer Header */}
                    <div className="p-4 bg-surface border-b border-line flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="relative">
                                <div className="w-10 h-10 rounded-2xl bg-primary-soft border border-primary/30 flex items-center justify-center text-lg font-semibold text-primary-ink">
                                    <Dumbbell className="w-5 h-5" />
                                </div>
                                <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-primary border-2 border-line" />
                            </div>
                            <div>
                                <h3 className="font-semibold text-sm text-ink flex items-center gap-1.5">
                                    IronCore Coach & Desk
                                </h3>
                                <span className="text-[10px] text-ink-muted font-mono block">
                                    Online • Replies in &lt; 5 mins
                                </span>
                            </div>
                        </div>

                        <div className="flex items-center gap-2">
                            <Link
                                href="/portal/support"
                                className="text-[10px] text-primary-ink hover:underline font-semibold"
                                title="Expand to full screen"
                            >
                                Full Screen ↗
                            </Link>
                            <button
                                onClick={() => setIsChatOpen(false)}
                                className="w-8 h-8 rounded-xl bg-surface-subtle hover:bg-surface-muted text-ink-muted hover:text-ink flex items-center justify-center text-sm font-bold transition-colors cursor-pointer"
                                title="Close chat drawer"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    {/* Direct WhatsApp Quick Launch Banner */}
                    <div className="px-4 py-2.5 bg-surface-subtle border-b border-line flex items-center justify-between">
                        <span className="text-[11px] text-ink-muted flex items-center gap-1">
                            <Phone className="w-3 h-3" /> Need instant voice or call?
                        </span>
                        <a
                            href={directWhatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[11px] font-bold bg-primary hover:bg-primary-hover text-white px-2.5 py-1 rounded-lg transition-all flex items-center gap-1"
                        >
                            <span>WhatsApp</span>
                            <span>↗</span>
                        </a>
                    </div>

                    {/* Messages Thread Canvas */}
                    <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-surface-subtle">
                        <div className="flex justify-center my-1">
                            <span className="bg-surface border border-line text-ink-subtle text-[10px] font-mono px-2.5 py-0.5 rounded-full">
                                Encrypted IronCore Live Support
                            </span>
                        </div>

                        {chatMessages.map((msg) => {
                            const isMe = msg.sender === "member";
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                                >
                                    <div
                                        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs shadow-md leading-relaxed ${isMe
                                                ? "bg-primary-soft border border-primary/30 text-success-ink rounded-tr-xs"
                                                : "bg-surface border border-line text-ink rounded-tl-xs"
                                            }`}
                                    >
                                        <p>{msg.text}</p>
                                        <div
                                            className={`text-[9px] font-mono mt-1 text-right ${isMe ? "text-primary-ink/80" : "text-ink-subtle"
                                                }`}
                                        >
                                            {msg.timestamp} {isMe && "✓✓"}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={chatEndRef} />
                    </div>

                    {/* Quick Question Chips */}
                    <div className="px-3 py-2 bg-surface border-t border-line flex items-center gap-1.5 overflow-x-auto scrollbar-none text-[10px]">
                        <button
                            onClick={() => setChatInput("Can I freeze my membership next week?")}
                            className="px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-surface-muted text-ink-muted border border-line-strong whitespace-nowrap cursor-pointer"
                        >
                            Freeze membership
                        </button>
                        <button
                            onClick={() => setChatInput("Need advice on my daily protein intake.")}
                            className="px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-surface-muted text-ink-muted border border-line-strong whitespace-nowrap cursor-pointer"
                        >
                            Protein guidance
                        </button>
                        <button
                            onClick={() => setChatInput("When does my Smart Pass renew?")}
                            className="px-2.5 py-1 rounded-lg bg-surface-subtle hover:bg-surface-muted text-ink-muted border border-line-strong whitespace-nowrap cursor-pointer"
                        >
                            Renewal query
                        </button>
                    </div>

                    {/* Bottom Message Input */}
                    <div className="p-3 bg-surface border-t border-line">
                        <form onSubmit={handleSendMemberMessage} className="flex items-center gap-2">
                            <input
                                type="text"
                                placeholder="Message IronCore Coach & Desk..."
                                value={chatInput}
                                onChange={(e) => setChatInput(e.target.value)}
                                className="flex-1 bg-surface-subtle border border-line rounded-xl px-3.5 py-2 text-xs text-ink placeholder-ink-subtle focus:outline-none focus:border-primary"
                            />
                            <button
                                type="submit"
                                disabled={!chatInput.trim()}
                                className="bg-primary hover:bg-primary-hover disabled:opacity-40 text-white font-semibold text-xs px-3.5 py-2 rounded-xl transition-all shadow-md active:scale-95 cursor-pointer"
                            >
                                <Send className="w-4 h-4" />
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Neon Green Floating Action Button */}
            <button
                onClick={() => setIsChatOpen(!isChatOpen)}
                className="fixed bottom-20 lg:bottom-6 right-6 z-50 w-14 h-14 rounded-full bg-primary hover:bg-primary-hover text-white shadow-2xl flex items-center justify-center transition-all active:scale-95 group border-2 border-white cursor-pointer"
                title="Chat with Gym / Coach"
            >
                {/* Unread Indicator Dot */}
                {hasUnreadSupport && !isChatOpen && (
                    <span className="absolute top-0 right-0 w-3.5 h-3.5 rounded-full bg-danger border-2 border-white" />
                )}

                {isChatOpen ? (
                    <X className="w-6 h-6" />
                ) : (
                    <MessageCircle className="w-6 h-6 group-hover:scale-110 transition-transform" />
                )}
            </button>
        </div>
    );
}