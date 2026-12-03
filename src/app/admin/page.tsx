"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { QrCode, Dumbbell, MessageCircle, Banknote, LogOut, CheckCircle2, Info, AlertTriangle, CreditCard, Sun, Moon, BarChart3, Users, ClipboardList, UserX, Loader2, Send, Download, Flame, Check, Smartphone, Trophy, UserPlus, Pencil, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";

interface Member {
    id: string;
    name: string;
    phone: string;
    plan: string;
    dueDate: string;
    streakDays: number;
    status: "Due" | "Paid" | "Overdue";
    lastVisitDate?: string;
}

interface AttendanceLog {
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

interface PaymentTx {
    id: string;
    paymentId: string;
    orderId?: string;
    amount: number;
    planName: string;
    memberPhone?: string;
    memberName?: string;
    date: string;
    time: string;
    status: string;
}

const DEFAULT_MEMBERS: Member[] = [
    {
        id: "0",
        name: "Kshitij Pilankar",
        phone: "919004884885",
        plan: "Smart Pass",
        dueDate: "2026-11-12",
        streakDays: 12,
        status: "Due",
    },
    {
        id: "1",
        name: "Sneha Pilankar",
        phone: "919087799948",
        plan: "Smart Pass",
        dueDate: "2026-11-28",
        streakDays: 20,
        status: "Due",
    },
    {
        id: "2",
        name: "Sachin Pilankar",
        phone: "919876543210",
        plan: "Smart Pass",
        dueDate: "2026-11-05",
        streakDays: 18,
        status: "Due",
    },
    {
        id: "3",
        name: "Aman Sharma",
        phone: "919876543211",
        plan: "Smart Pass",
        dueDate: "2026-11-04",
        streakDays: 24,
        status: "Due",
    },
    {
        id: "4",
        name: "Rohan Verma",
        phone: "919876543212",
        plan: "Standard",
        dueDate: "2026-11-02",
        streakDays: 14,
        status: "Due",
    },
    {
        id: "5",
        name: "Sneha Patel",
        phone: "919876543213",
        plan: "Smart Pass",
        dueDate: "2026-11-20",
        streakDays: 31,
        status: "Paid",
    },
    {
        id: "6",
        name: "Vikram Malhotra",
        phone: "919876543214",
        plan: "Smart Pass",
        dueDate: "2026-10-28",
        streakDays: 9,
        status: "Overdue",
    },
];

export default function GymAdminDashboard() {
    const router = useRouter();
    const [members, setMembers] = useState<Member[]>(DEFAULT_MEMBERS);
    const [payments, setPayments] = useState<PaymentTx[]>([]);
    const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
    const [activeTab, setActiveTab] = useState<"members" | "payments" | "attendance" | "absent">("members");
    const [searchQuery, setSearchQuery] = useState("");
    const [sendingId, setSendingId] = useState<string | null>(null);
    const [sentId, setSentId] = useState<string | null>(null);
    const [isAddModalOpen, setIsAddModalOpen] = useState(false);

    // Edit Member Modal State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingMember, setEditingMember] = useState<Member | null>(null);

    // Cash / Desk Payment Modal State
    const [isCashModalOpen, setIsCashModalOpen] = useState(false);
    const [cashForm, setCashForm] = useState({
        memberId: "",
        name: "",
        phone: "",
        plan: "Smart Athlete Pass",
        durationId: "1m" as "1m" | "3m" | "12m",
        amount: "1999",
        mode: "Cash at Desk",
        notes: "",
    });

    const [feedbackToast, setFeedbackToast] = useState<{
        type: "success" | "warning" | "error";
        text: string;
        actionUrl?: string;
    } | null>(null);
    const [isMounted, setIsMounted] = useState(false);
    const [isBulkSending, setIsBulkSending] = useState(false);
    const [bulkProgress, setBulkProgress] = useState<{ current: number; total: number } | null>(null);
    const [isAbsentSending, setIsAbsentSending] = useState(false);
    const [absentProgress, setAbsentProgress] = useState<{ current: number; total: number } | null>(null);

    // Form State
    const [newMember, setNewMember] = useState({
        name: "",
        phone: "",
        plan: "Smart Pass",
        dueDate: "",
        streakDays: 1,
    });

    useEffect(() => {
        setIsMounted(true);

        // 1. Load CRM Members from storage
        let initialMembers = DEFAULT_MEMBERS;
        const saved = localStorage.getItem("ironcore_members_db");
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                if (Array.isArray(parsed) && parsed.length > 0) {
                    initialMembers = parsed;
                }
            } catch (err) {
                console.error("Failed to parse stored members:", err);
            }
        }

        // 2. Load payments from local storage
        let localPayments: PaymentTx[] = [];
        try {
            const savedPayments = localStorage.getItem("ironcore_payments_db");
            if (savedPayments) {
                const parsed = JSON.parse(savedPayments);
                if (Array.isArray(parsed)) {
                    localPayments = parsed;
                }
            }
        } catch (err) {
            console.error("Failed to parse stored payments:", err);
        }

        // 3. Fetch server/Supabase synced members
        fetch("/api/members")
            .then((r) => r.json())
            .then((data) => {
                if (data?.members && Array.isArray(data.members) && data.members.length > 0) {
                    const phoneMap = new Map<string, Member>();
                    data.members.forEach((m: Member) => {
                        const key = m.phone.replace(/[^0-9]/g, "").slice(-10);
                        phoneMap.set(key, m);
                    });
                    initialMembers.forEach((m) => {
                        const key = m.phone.replace(/[^0-9]/g, "").slice(-10);
                        if (!phoneMap.has(key)) phoneMap.set(key, m);
                    });
                    const synced = Array.from(phoneMap.values());
                    initialMembers = synced;
                    setMembers(synced);
                    localStorage.setItem("ironcore_members_db", JSON.stringify(synced));
                }
            })
            .catch(() => {});

        // 4. Fetch server-logged transactions and merge
        fetch("/api/payment/transactions")
            .then((r) => r.json())
            .then((data) => {
                const serverPayments: PaymentTx[] = data?.transactions || [];
                const map = new Map<string, PaymentTx>();
                [...localPayments, ...serverPayments].forEach((p) => {
                    if (p.paymentId) map.set(p.paymentId, p);
                });
                const merged = Array.from(map.values());
                setPayments(merged);

                // Auto-sync: If member has a captured payment, mark them as Paid
                const updatedMembers = initialMembers.map((m) => {
                    const cleanPhone = m.phone.replace(/[^0-9]/g, "");
                    const hasPaid = merged.some(
                        (p) =>
                            p.memberPhone &&
                            (p.memberPhone.includes(cleanPhone) ||
                                cleanPhone.includes(p.memberPhone.slice(-10)))
                    );
                    if (hasPaid && m.status !== "Paid") {
                        return { ...m, status: "Paid" as const };
                    }
                    return m;
                });
                setMembers(updatedMembers);
                localStorage.setItem("ironcore_members_db", JSON.stringify(updatedMembers));
            })
            .catch(() => {
                setPayments(localPayments);
                setMembers(initialMembers);
            });

        // 5. Fetch attendance logs for Roz ki Report, Aaj ki Attendance, and 7-day chart
        fetch("/api/attendance")
            .then((r) => r.json())
            .then((data) => {
                if (data?.attendance && Array.isArray(data.attendance)) {
                    setAttendanceLogs(data.attendance);
                }
            })
            .catch(() => {});
    }, []);

    const updateMembersState = (updatedList: Member[]) => {
        setMembers(updatedList);
        localStorage.setItem("ironcore_members_db", JSON.stringify(updatedList));
    };

    const handleAddMember = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newMember.name || !newMember.phone || !newMember.dueDate) {
            alert("Kripya sabhi zaroori fields bharein!");
            return;
        }

        const cleanPhone = newMember.phone.replace(/[^0-9]/g, "");
        const formattedPhone = cleanPhone.startsWith("91") ? cleanPhone : `91${cleanPhone}`;

        const memberToAdd: Member = {
            id: Date.now().toString(),
            name: newMember.name.trim(),
            phone: formattedPhone,
            plan: newMember.plan,
            dueDate: newMember.dueDate,
            streakDays: Number(newMember.streakDays) || 1,
            status: "Due",
        };

        const updated = [memberToAdd, ...members];
        updateMembersState(updated);

        // Sync with backend DB
        fetch("/api/members", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(memberToAdd),
        }).catch(() => {});

        setNewMember({
            name: "",
            phone: "",
            plan: "Smart Pass",
            dueDate: "",
            streakDays: 1,
        });
        setIsAddModalOpen(false);
    };

    const handleAdminLogout = async () => {
        try {
            await fetch("/api/auth/logout", { method: "POST" });
        } catch (e) {
            console.error("Admin logout error:", e);
        }
        if (typeof window !== "undefined") {
            localStorage.removeItem("ironcore_admin_session");
        }
        router.push("/admin/login");
    };

    const handleOpenEdit = (member: Member) => {
        setEditingMember({ ...member });
        setIsEditModalOpen(true);
    };

    const handleSaveEdit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingMember) return;

        const updated = members.map((m) =>
            m.id === editingMember.id ? editingMember : m
        );
        updateMembersState(updated);

        // Sync with backend DB
        fetch("/api/members", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(editingMember),
        }).catch(() => {});

        setIsEditModalOpen(false);
        setFeedbackToast({
            type: "success",
            text: `✓ Member "${editingMember.name}" details updated successfully.`,
        });
    };

    const handleDeleteMember = (member: Member) => {
        const confirmed = window.confirm(
            `Are you sure you want to remove member "${member.name}" (+${member.phone}) from active roster?\nThis action cannot be undone.`
        );
        if (!confirmed) return;

        const updated = members.filter((m) => m.id !== member.id);
        updateMembersState(updated);

        // Sync deletion with backend DB
        fetch(`/api/members?id=${encodeURIComponent(member.id)}`, {
            method: "DELETE",
        }).catch(() => {});

        setFeedbackToast({
            type: "success",
            text: `✓ Member "${member.name}" removed from active roster.`,
        });
    };

    const getDurationDaysAndPrice = (plan: string, durationId: "1m" | "3m" | "12m") => {
        const isSmart = plan.toLowerCase().includes("smart") || plan.toLowerCase().includes("elite");
        if (durationId === "3m") return { days: 90, label: "3 Mahine", price: isSmart ? "5499" : "3999" };
        if (durationId === "12m") return { days: 365, label: "12 Mahine", price: isSmart ? "17999" : "12999" };
        return { days: 30, label: "1 Mahina", price: isSmart ? "1999" : "1499" };
    };

    const handleOpenCashModal = (member?: Member) => {
        if (member) {
            const isSmart = member.plan.toLowerCase().includes("smart");
            setCashForm({
                memberId: member.id,
                name: member.name,
                phone: member.phone,
                plan: isSmart ? "Smart Athlete Pass" : "Standard Gym Plan",
                durationId: "1m",
                amount: isSmart ? "1999" : "1499",
                mode: "Cash at Desk",
                notes: "",
            });
        } else {
            setCashForm({
                memberId: "",
                name: "",
                phone: "",
                plan: "Smart Athlete Pass",
                durationId: "1m",
                amount: "1999",
                mode: "Cash at Desk",
                notes: "",
            });
        }
        setIsCashModalOpen(true);
    };

    const handleRecordCashPayment = async (e: React.FormEvent) => {
        e.preventDefault();

        const clean = cashForm.phone.replace(/[^0-9]/g, "");
        const rawTen = clean.length > 10 ? clean.slice(-10) : clean;
        const recipientPhone = `91${rawTen}`;
        const cleanAmount = parseFloat(cashForm.amount) || 0;
        const now = new Date();
        const { days: durationDays, label: durationLabel } = getDurationDaysAndPrice(
            cashForm.plan,
            cashForm.durationId
        );
        const dueDateDynamic = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)
            .toISOString()
            .split("T")[0];

        // 1. Create Cash Payment Transaction
        const cashTx: PaymentTx & { durationDays?: number } = {
            id: `cash_${Date.now()}`,
            paymentId: `CASH_${Date.now().toString().slice(-6)}`,
            orderId: `desk_${Date.now().toString().slice(-6)}`,
            amount: cleanAmount,
            planName: `${cashForm.plan} (${durationLabel} • ${cashForm.mode})`,
            memberPhone: recipientPhone,
            memberName: cashForm.name.trim(),
            date: now.toISOString().split("T")[0],
            time: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
            status: `Captured (${cashForm.mode})`,
            durationDays,
        };

        // 2. Append to payments list and save in localStorage
        const updatedPayments = [cashTx, ...payments];
        setPayments(updatedPayments);
        if (typeof window !== "undefined") {
            localStorage.setItem("ironcore_payments_db", JSON.stringify(updatedPayments));
        }

        // 3. Post to backend record API for server-side store
        fetch("/api/payment/record", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(cashTx),
        }).catch(() => {});

        // 4. Upsert/Update Member to Paid with dynamic duration dueDate (preserving existing streakDays)
        let updatedMembersList = [...members];
        const matchIdx = updatedMembersList.findIndex(
            (m) =>
                (cashForm.memberId && m.id === cashForm.memberId) ||
                (m.phone && (m.phone.includes(rawTen) || rawTen.includes(m.phone.replace(/[^0-9]/g, "").slice(-10))))
        );

        if (matchIdx >= 0) {
            updatedMembersList[matchIdx] = {
                ...updatedMembersList[matchIdx],
                name: cashForm.name.trim() || updatedMembersList[matchIdx].name,
                plan: `${cashForm.plan} (${durationLabel})`,
                status: "Paid",
                dueDate: dueDateDynamic,
            };
        } else {
            const newMemberRecord: Member = {
                id: `mem-${Date.now()}`,
                name: cashForm.name.trim(),
                phone: recipientPhone,
                plan: `${cashForm.plan} (${durationLabel})`,
                dueDate: dueDateDynamic,
                streakDays: 1,
                status: "Paid",
            };
            updatedMembersList.unshift(newMemberRecord);
        }

        updateMembersState(updatedMembersList);

        setIsCashModalOpen(false);
        setFeedbackToast({
            type: "success",
            text: `✓ Recorded ₹${cleanAmount.toLocaleString("en-IN")} via ${cashForm.mode} for ${cashForm.name}. Membership marked Paid for ${durationDays} days!`,
        });
    };

    // Helper: Formats 100% personalized message url for WhatsApp Web
    const buildPersonalizedWhatsAppUrl = (m: Member) => {
        const renewalPrice = m.plan === "Smart Pass" ? "1,999" : "1,499";
        const message =
            `🏋️ *IronCore Fitness • Membership Renewal Alert*\n\n` +
            `Hi *${m.name}*! 👋\n\n` +
            `Aapka *${m.plan}* subscription *${m.dueDate}* ko renew hone wala hai.\n\n` +
            `🔥 *Workout Streak:* *${m.streakDays} Days Unbroken!*\n` +
            `Top 3 consistency leaderboard me bane rehne aur monthly rewards ke liye apna pass time par renew karein.\n\n` +
            `💳 *Renewal Amount:* ₹${renewalPrice}/month\n` +
            `⚡ *Payment:* Gym front desk par UPI scan karein ya online renew karein.\n\n` +
            `Stay Strong! 💪`;
        return `https://wa.me/${m.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(message)}`;
    };

    // Smart Dispatch Handler: Meta Cloud API -> Auto-fallback to WhatsApp Web on sandbox whitelist error
    const handleSmartReminderDispatch = async (member: Member) => {
        setSendingId(member.id);
        setFeedbackToast(null);

        const fallbackUrl = buildPersonalizedWhatsAppUrl(member);

        try {
            const res = await fetch("/api/whatsapp/send-reminder", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: member.name,
                    phone: member.phone,
                    plan: member.plan,
                    dueDate: member.dueDate,
                    streakDays: member.streakDays,
                    amount: member.plan === "Smart Pass" ? "1,999" : "1,499",
                }),
            });

            const data = await res.json();

            if (res.ok && data.success) {
                // Success directly through Meta Cloud API
                setSentId(member.id);
                setFeedbackToast({
                    type: "success",
                    text: `✓ Meta Cloud API: Personalized reminder WhatsApp par successfully deliver ho gaya to ${member.name} (+${member.phone})`,
                });
                setTimeout(() => setSentId(null), 4000);
            } else {
                // Auto Fallback: Check if it's the Meta Sandbox #131030 error
                const isSandboxError =
                    typeof data.error === "string" &&
                    (data.error.includes("131030") || data.error.includes("allowed list"));

                if (isSandboxError) {
                    // Open WhatsApp Web immediately in a new tab without requiring sandbox whitelist
                    window.open(fallbackUrl, "_blank");

                    setSentId(member.id);
                    setFeedbackToast({
                        type: "warning",
                        text: `⚡ Meta Sandbox restriction bypassed: WhatsApp Web auto-launch ho gaya hai with pre-filled message for ${member.name}!`,
                        actionUrl: fallbackUrl,
                    });
                    setTimeout(() => setSentId(null), 4000);
                } else {
                    setFeedbackToast({
                        type: "error",
                        text: `API Error: ${data.error || "Failed to dispatch"}. Direct WhatsApp Web use karein.`,
                        actionUrl: fallbackUrl,
                    });
                }
            }
        } catch {
            // Network fallback
            window.open(fallbackUrl, "_blank");
            setFeedbackToast({
                type: "warning",
                text: `Network unreachable: WhatsApp Web auto-launch ho gaya hai for ${member.name}.`,
                actionUrl: fallbackUrl,
            });
        } finally {
            setSendingId(null);
        }
    };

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

    const handleBulkRemindAllDue = async () => {
        const targets = members.filter((m) => m.status === "Due" || m.status === "Overdue");
        if (targets.length === 0) {
            alert("No members are currently due or overdue!");
            return;
        }

        const confirmed = window.confirm(
            `Are you sure you want to send WhatsApp renewal reminders to all ${targets.length} due/overdue athletes?`
        );
        if (!confirmed) return;

        setIsBulkSending(true);
        setBulkProgress({ current: 0, total: targets.length });

        let successCount = 0;
        let fallbackCount = 0;

        for (let i = 0; i < targets.length; i++) {
            const target = targets[i];
            setBulkProgress({ current: i + 1, total: targets.length });

            try {
                const res = await fetch("/api/whatsapp/send-reminder", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name: target.name,
                        phone: target.phone,
                        plan: target.plan,
                        dueDate: target.dueDate,
                        streakDays: target.streakDays,
                        amount: target.plan === "Smart Pass" ? "1,999" : "1,499",
                    }),
                });

                const data = await res.json();
                if (res.ok && data.success) {
                    successCount++;
                } else {
                    fallbackCount++;
                    if (i === 0) {
                        window.open(buildPersonalizedWhatsAppUrl(target), "_blank");
                    }
                }
            } catch {
                fallbackCount++;
                if (i === 0) {
                    window.open(buildPersonalizedWhatsAppUrl(target), "_blank");
                }
            }

            // Small delay between calls to avoid hitting rate limits
            await new Promise((resolve) => setTimeout(resolve, 600));
        }

        setIsBulkSending(false);
        setBulkProgress(null);

        setFeedbackToast({
            type: successCount > 0 ? "success" : "warning",
            text: `✓ Bulk dispatch complete: ${successCount} delivered via Meta Cloud API${fallbackCount > 0 ? `, ${fallbackCount} fallback via WhatsApp Web` : ""}.`,
        });
    };

    const handleExportRosterCSV = () => {
        if (members.length === 0) {
            alert("No member data to export!");
            return;
        }

        const headers = ["ID", "Name", "Phone", "Plan", "Due Date", "Days Left", "Streak (Days)", "Status"];
        const rows = members.map((m) => {
            const daysLeft = calculateDaysLeft(m.dueDate);
            return [
                `"${m.id}"`,
                `"${(m.name || "").replace(/"/g, '""')}"`,
                `"'+${m.phone}"`,
                `"${(m.plan || "").replace(/"/g, '""')}"`,
                `"${m.dueDate || ""}"`,
                `"${daysLeft}"`,
                `"${m.streakDays || 0}"`,
                `"${m.status || ""}"`,
            ];
        });

        const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `ironcore_members_roster_${new Date().toISOString().split("T")[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const handleExportRevenueCSV = () => {
        if (payments.length === 0) {
            alert("No payment transactions to export!");
            return;
        }

        const headers = ["ID", "Payment ID", "Order ID", "Member Name", "Member Phone", "Plan Name", "Amount (INR)", "Date", "Time", "Status"];
        const rows = payments.map((p) => {
            return [
                `"${p.id || ""}"`,
                `"${p.paymentId || ""}"`,
                `"${p.orderId || ""}"`,
                `"${(p.memberName || "").replace(/"/g, '""')}"`,
                `"'+${p.memberPhone || ""}"`,
                `"${(p.planName || "").replace(/"/g, '""')}"`,
                `"${p.amount || 0}"`,
                `"${p.date || ""}"`,
                `"${p.time || ""}"`,
                `"${p.status || ""}"`,
            ];
        });

        const csvContent = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
        const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", `ironcore_revenue_transactions_${new Date().toISOString().split("T")[0]}.csv`);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    const getIstToday = () =>
        new Intl.DateTimeFormat("en-CA", {
            timeZone: "Asia/Kolkata",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        }).format(new Date());

    const getDaysAbsent = (lastVisitDate?: string): number => {
        if (!lastVisitDate) return 999;
        try {
            const todayStr = getIstToday();
            const today = new Date(`${todayStr}T00:00:00`);
            const visit = new Date(`${lastVisitDate}T00:00:00`);
            return Math.max(0, Math.floor((today.getTime() - visit.getTime()) / (1000 * 60 * 60 * 24)));
        } catch {
            return 999;
        }
    };

    const buildAbsentWhatsAppUrl = (m: Member) => {
        const msg = `Hi ${m.name}! Sab theek? Aapka plan abhi baaki hai, kal milte hain gym mein! 💪🏋️`;
        return `https://wa.me/${m.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(msg)}`;
    };

    const handleSendSingleAbsentMessage = async (m: Member) => {
        setSendingId(m.id);
        const reengageMsg = `Hi ${m.name}! Sab theek? Aapka plan abhi baaki hai, kal milte hain gym mein! 💪🏋️`;
        const fallbackUrl = buildAbsentWhatsAppUrl(m);
        try {
            const res = await fetch("/api/whatsapp/send-reminder", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: m.name,
                    phone: m.phone,
                    plan: m.plan,
                    dueDate: m.dueDate,
                    streakDays: m.streakDays,
                    customMessage: reengageMsg,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setSentId(m.id);
                setFeedbackToast({
                    type: "success",
                    text: `✓ Re-engagement message sent to ${m.name} via Meta Cloud API!`,
                });
                setTimeout(() => setSentId(null), 4000);
            } else {
                window.open(fallbackUrl, "_blank");
                setFeedbackToast({
                    type: "warning",
                    text: `⚡ WhatsApp Web opened for ${m.name} with re-engagement message.`,
                    actionUrl: fallbackUrl,
                });
            }
        } catch {
            window.open(fallbackUrl, "_blank");
        } finally {
            setSendingId(null);
        }
    };

    const handleBulkReengageAbsent = async (targets: Member[]) => {
        if (targets.length === 0) {
            alert("Koi absent member (7+ days) nahi hai!");
            return;
        }
        const confirmed = window.confirm(
            `Send "Sab theek? Aapka plan abhi baaki hai, kal milte hain gym mein!" to ${targets.length} absent members?`
        );
        if (!confirmed) return;

        setIsAbsentSending(true);
        setAbsentProgress({ current: 0, total: targets.length });

        let successCount = 0;
        let fallbackCount = 0;

        for (let i = 0; i < targets.length; i++) {
            const m = targets[i];
            setAbsentProgress({ current: i + 1, total: targets.length });
            const reengageMsg = `Hi ${m.name}! Sab theek? Aapka plan abhi baaki hai, kal milte hain gym mein! 💪🏋️`;

            try {
                const res = await fetch("/api/whatsapp/send-reminder", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                        name: m.name,
                        phone: m.phone,
                        plan: m.plan,
                        dueDate: m.dueDate,
                        streakDays: m.streakDays,
                        customMessage: reengageMsg,
                    }),
                });
                const data = await res.json();
                if (res.ok && data.success) {
                    successCount++;
                } else {
                    fallbackCount++;
                    if (i === 0) window.open(buildAbsentWhatsAppUrl(m), "_blank");
                }
            } catch {
                fallbackCount++;
                if (i === 0) window.open(buildAbsentWhatsAppUrl(m), "_blank");
            }
            await new Promise((r) => setTimeout(r, 600));
        }

        setIsAbsentSending(false);
        setAbsentProgress(null);
        setFeedbackToast({
            type: successCount > 0 ? "success" : "warning",
            text: `✓ Churn Radar Dispatch Complete: ${successCount} sent via Meta API${fallbackCount > 0 ? `, ${fallbackCount} fallback via WhatsApp Web` : ""}.`,
        });
    };

    const filteredMembers = members.filter(
        (m) =>
            m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            m.phone.includes(searchQuery)
    );

    const filteredPayments = payments.filter(
        (p) =>
            p.paymentId.toLowerCase().includes(searchQuery.toLowerCase()) ||
            (p.memberPhone && p.memberPhone.includes(searchQuery)) ||
            (p.planName && p.planName.toLowerCase().includes(searchQuery.toLowerCase())) ||
            (p.memberName && p.memberName.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const istToday = isMounted ? getIstToday() : "";
    const todayAttendance = attendanceLogs.filter((a) => a.date === istToday);
    const todayMorningCount = todayAttendance.filter((a) => a.batch === "Morning").length;
    const todayEveningCount = todayAttendance.filter((a) => a.batch === "Evening").length;

    const absentMembers = members.filter((m) => getDaysAbsent(m.lastVisitDate) >= 7);
    const filteredAbsentMembers = absentMembers.filter(
        (m) =>
            m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            m.phone.includes(searchQuery)
    );

    const isCashTx = (p: PaymentTx) =>
        p.paymentId?.startsWith("CASH_") ||
        (p.status || "").toLowerCase().includes("cash") ||
        (p.status || "").toLowerCase().includes("desk");

    const totalRevenue = payments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
    const cashRevenue = payments.reduce((sum, p) => sum + (isCashTx(p) ? Number(p.amount) || 0 : 0), 0);
    const onlineRevenue = totalRevenue - cashRevenue;
    const todayRevenue = payments
        .filter((p) => p.date === istToday)
        .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

    const pendingFeesAmount = members
        .filter((m) => m.status === "Due" || m.status === "Overdue")
        .reduce((sum, m) => sum + (m.plan.toLowerCase().includes("smart") ? 1999 : 1499), 0);

    const sevenDayChartData = isMounted
        ? Array.from({ length: 7 }).map((_, idx) => {
              const offset = idx - 6;
              const d = new Date(Date.now() + offset * 24 * 60 * 60 * 1000);
              const iso = new Intl.DateTimeFormat("en-CA", {
                  timeZone: "Asia/Kolkata",
                  year: "numeric",
                  month: "2-digit",
                  day: "2-digit",
              }).format(d);
              const weekday = new Intl.DateTimeFormat("en-US", {
                  timeZone: "Asia/Kolkata",
                  weekday: "short",
              }).format(d);
              const count = attendanceLogs.filter((a) => a.date === iso).length;
              return { iso, weekday, count, isToday: offset === 0 };
          })
        : [];
    const maxChartCount = Math.max(1, ...sevenDayChartData.map((d) => d.count));

    if (!isMounted) return null;

    return (
        <div className="min-h-screen bg-surface-subtle text-ink p-6 lg:p-10 font-sans">
            <div className="max-w-6xl mx-auto space-y-8">
                {/* Navigation & Header */}
                <div>
                    <Link
                        href="/"
                        className="text-xs text-ink-muted hover:text-ink transition-colors flex items-center gap-1 mb-3"
                    >
                        ← Back to IronCore Site
                    </Link>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                                IRONCORE CRM &{" "}
                                <span className="text-primary-ink">WHATSAPP BILLING</span>
                            </h1>
                            <p className="text-xs sm:text-sm text-ink-muted mt-1">
                                Manage memberships, collect renewals, and track top gym streaks.
                            </p>
                        </div>

                        <div className="flex items-center gap-2.5 sm:gap-3 flex-wrap">
                            <Link
                                href="/admin/kiosk"
                                className="bg-surface hover:bg-surface-subtle text-primary-ink border border-primary/60 hover:border-primary font-bold text-xs px-3.5 py-2.5 rounded-lg flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                            >
                                <QrCode className="w-4 h-4" /> Gate QR Kiosk
                            </Link>

                            <Link
                                href="/trainer"
                                className="bg-surface hover:bg-surface-subtle text-ink border border-line hover:border-primary/60 font-bold text-xs px-3.5 py-2.5 rounded-lg flex items-center gap-1.5 transition-all shadow-sm"
                            >
                                <Dumbbell className="w-4 h-4" /> Trainer Portal
                            </Link>

                            <Link
                                href="/admin/chat"
                                className="bg-surface hover:bg-surface-subtle text-primary-ink border border-primary/30 hover:border-primary font-bold text-xs px-3.5 py-2.5 rounded-lg flex items-center gap-1.5 transition-all shadow-md active:scale-95"
                            >
                                <MessageCircle className="w-4 h-4" /> Member Live Chat
                            </Link>

                            <button
                                onClick={() => handleOpenCashModal()}
                                className="bg-surface hover:bg-surface-subtle text-warning-ink border border-warning/30 hover:border-warning font-bold text-xs px-3.5 py-2.5 rounded-lg flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
                            >
                                <Banknote className="w-4 h-4" /> Record Cash / Desk
                            </button>

                            <button
                                onClick={() => setIsAddModalOpen(true)}
                                className="bg-primary hover:bg-primary-hover text-white font-semibold text-xs px-3.5 py-2.5 rounded-lg flex items-center gap-1.5 transition-all shadow-lg active:scale-95 cursor-pointer"
                            >
                                <span>+</span> Add Member
                            </button>

                            <button
                                onClick={handleAdminLogout}
                                className="bg-surface hover:bg-danger-soft hover:border-danger/30 hover:text-danger-ink text-ink-muted font-semibold text-xs px-3.5 py-2.5 rounded-lg border border-line transition-all flex items-center gap-1.5 cursor-pointer shadow-sm active:scale-95"
                                title="Sign out of Owner CRM"
                            >
                                <LogOut className="w-4 h-4" /> Sign Out
                            </button>
                        </div>
                    </div>
                </div>

                {/* Feedback Toast Notification Banner */}
                {feedbackToast && (
                    <div
                        className={`p-4 rounded-2xl text-xs font-semibold flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-200 shadow-xl ${feedbackToast.type === "success"
                                ? "bg-primary-soft border border-primary/30 text-primary-ink"
                                : feedbackToast.type === "warning"
                                    ? "bg-warning-soft border border-warning/30 text-warning-ink"
                                    : "bg-danger-soft border border-danger/30 text-danger-ink"
                            }`}
                    >
                        <div className="flex items-center gap-2.5">
                            <span className="text-sm">
                                {feedbackToast.type === "success"
                                    ? <CheckCircle2 className="w-4 h-4" />
                                    : feedbackToast.type === "warning"
                                        ? <Info className="w-4 h-4" />
                                        : <AlertTriangle className="w-4 h-4" />}
                            </span>
                            <span className="leading-relaxed">{feedbackToast.text}</span>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-auto">
                            {feedbackToast.actionUrl && (
                                <a
                                    href={feedbackToast.actionUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-primary hover:bg-primary-hover text-white px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shadow-md flex items-center gap-1.5 whitespace-nowrap"
                                >
                                    <span>Open WhatsApp Web</span>
                                    <span>↗</span>
                                </a>
                            )}
                            <button
                                onClick={() => setFeedbackToast(null)}
                                className="text-ink-muted hover:text-ink px-2 py-1 text-xs cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                )}

                {/* Roz ki Report — Real-Time KPIs (Zero Hardcoded Offsets) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {/* KPI 1: Collections & Cash vs Online Split */}
                    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm relative overflow-hidden">
                        <div className="flex items-center justify-between">
                            <span className="text-[11px] font-semibold tracking-wider text-primary-ink uppercase">
                                Roz ki Report • Collections
                            </span>
                            <span className="flex items-center gap-1 text-[9px] font-mono text-primary-ink bg-primary-soft px-2 py-0.5 rounded-full border border-primary/30">
                                <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" /> Live
                            </span>
                        </div>
                        <div className="text-3xl font-semibold text-ink mt-1 font-mono">
                            ₹{totalRevenue.toLocaleString("en-IN")}
                        </div>
                        <div className="text-[10px] text-ink-muted mt-1.5 font-mono flex items-center justify-between gap-2 border-t border-line pt-1.5">
                            <span className="inline-flex items-center gap-1"><CreditCard className="w-3.5 h-3.5" /> Online: ₹{onlineRevenue.toLocaleString("en-IN")}</span>
                            <span className="inline-flex items-center gap-1"><Banknote className="w-3.5 h-3.5" /> Cash: ₹{cashRevenue.toLocaleString("en-IN")}</span>
                        </div>
                        <span className="text-[10px] text-primary-ink mt-0.5 block font-mono">
                            Today: ₹{todayRevenue.toLocaleString("en-IN")} • {payments.length} tx
                        </span>
                    </div>

                    {/* KPI 2: Pending Fees (Due + Overdue) */}
                    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-warning-ink uppercase">
                            Pending Fees (Baaki)
                        </span>
                        <div className="text-3xl font-semibold text-ink mt-1 font-mono">
                            ₹{pendingFeesAmount.toLocaleString("en-IN")}
                        </div>
                        <span className="text-[10px] text-ink-muted mt-1.5 block font-mono">
                            {members.filter((m) => m.status === "Due" || m.status === "Overdue").length} due / overdue athletes
                        </span>
                    </div>

                    {/* KPI 3: Aaj ki Attendance */}
                    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-sky-700 uppercase">
                            Aaj ki Attendance
                        </span>
                        <div className="text-3xl font-semibold text-ink mt-1 font-mono">
                            {todayAttendance.length} <span className="text-sm font-normal text-ink-muted">check-ins</span>
                        </div>
                        <div className="text-[10px] text-ink-muted mt-1.5 font-mono flex items-center gap-3">
                            <span className="text-warning-ink inline-flex items-center gap-1"><Sun className="w-3.5 h-3.5" /> Morning: {todayMorningCount}</span>
                            <span className="text-indigo-700 inline-flex items-center gap-1"><Moon className="w-3.5 h-3.5" /> Evening: {todayEveningCount}</span>
                        </div>
                    </div>

                    {/* KPI 4: Real Active Roster & Absent Radar */}
                    <div className="bg-surface border border-line rounded-xl p-5 shadow-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-success-ink uppercase">
                            Total Roster &amp; Smart Pass
                        </span>
                        <div className="text-3xl font-semibold text-ink mt-1 font-mono">
                            {members.length}{" "}
                            <span className="text-sm font-normal text-ink-muted">
                                ({members.filter((m) => m.plan.toLowerCase().includes("smart")).length} Smart)
                            </span>
                        </div>
                        <span className="text-[10px] text-danger-ink mt-1.5 block font-mono">
                            <AlertTriangle className="w-3.5 h-3.5 inline -mt-0.5 mr-1" />{absentMembers.length} gayab members (7+ days absent)
                        </span>
                    </div>
                </div>

                {/* 7-Day Attendance Bar Chart */}
                <div className="bg-surface border border-line rounded-xl p-5 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-ink flex items-center gap-2">
                                <BarChart3 className="w-4 h-4" /> 7-Day Gym Footfall Trend
                            </h3>
                            <p className="text-[11px] text-ink-muted">
                                Daily verified QR Gate &amp; Athlete Portal check-ins across the last 7 days
                            </p>
                        </div>
                        <span className="text-[10px] font-mono text-primary-ink bg-primary-soft border border-primary/30 px-2.5 py-1 rounded-full self-start sm:self-auto">
                            {attendanceLogs.length} Total Logged Visits
                        </span>
                    </div>

                    <div className="grid grid-cols-7 gap-2 sm:gap-4 items-end h-32 pt-4 px-1 border-t border-line">
                        {sevenDayChartData.map((bar) => {
                            const heightPct = Math.max(12, Math.round((bar.count / maxChartCount) * 100));
                            return (
                                <div key={bar.iso} className="flex flex-col items-center gap-1.5 h-full justify-end">
                                    <span className="text-[10px] font-mono font-bold text-ink-muted">
                                        {bar.count}
                                    </span>
                                    <div className="w-full max-w-[42px] bg-surface rounded-t-lg h-20 flex items-end overflow-hidden border border-line">
                                        <div
                                            className={`w-full rounded-t-md transition-all duration-500 ${
                                                bar.isToday ? "bg-primary" : "bg-success-soft"
                                            }`}
                                            style={{ height: `${heightPct}%` }}
                                        />
                                    </div>
                                    <span
                                        className={`text-[10px] font-mono ${
                                            bar.isToday ? "text-primary-ink font-bold" : "text-ink-subtle"
                                        }`}
                                    >
                                        {bar.isToday ? "Today" : bar.weekday}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Operations & Revenue Table Container */}
                <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 shadow-sm space-y-4">
                    {/* View Mode Tabs, Bulk Dispatch & CSV Export Controls */}
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-line pb-3">
                        <div className="flex items-center gap-2 flex-wrap">
                            <button
                                onClick={() => setActiveTab("members")}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    activeTab === "members"
                                        ? "bg-surface text-primary-ink border border-primary/30 shadow-sm"
                                        : "text-ink-muted hover:text-ink"
                                }`}
                            >
                                <Users className="w-3.5 h-3.5" /><span>Members ({filteredMembers.length})</span>
                            </button>
                            <button
                                onClick={() => setActiveTab("attendance")}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    activeTab === "attendance"
                                        ? "bg-surface text-primary-ink border border-primary/30 shadow-sm"
                                        : "text-ink-muted hover:text-ink"
                                }`}
                            >
                                <ClipboardList className="w-3.5 h-3.5" /><span>Aaj ki Attendance ({todayAttendance.length})</span>
                            </button>
                            <button
                                onClick={() => setActiveTab("absent")}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    activeTab === "absent"
                                        ? "bg-surface text-danger-ink border border-danger/30 shadow-sm"
                                        : "text-ink-muted hover:text-ink"
                                }`}
                            >
                                <UserX className="w-3.5 h-3.5" /><span>Gayab Members (7+ Days) ({absentMembers.length})</span>
                            </button>
                            <button
                                onClick={() => setActiveTab("payments")}
                                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                                    activeTab === "payments"
                                        ? "bg-surface text-primary-ink border border-primary/30 shadow-sm"
                                        : "text-ink-muted hover:text-ink"
                                }`}
                            >
                                <CreditCard className="w-3.5 h-3.5" /><span>Collections ({payments.length})</span>
                                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                            </button>
                        </div>

                        {/* Action buttons & Search bar */}
                        <div className="flex items-center gap-2 flex-wrap">
                            {activeTab === "members" && (
                                <>
                                    {/* Bulk Remind All Due */}
                                    <button
                                        onClick={handleBulkRemindAllDue}
                                        disabled={isBulkSending || members.filter((m) => m.status === "Due" || m.status === "Overdue").length === 0}
                                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm ${
                                            isBulkSending
                                                ? "bg-surface-muted text-ink-subtle border border-line-strong cursor-not-allowed"
                                                : "bg-warning-soft hover:bg-amber-100 text-warning-ink border border-warning/30 cursor-pointer active:scale-95"
                                        }`}
                                        title="Send WhatsApp renewal reminders to all due or overdue members"
                                    >
                                        {isBulkSending ? (
                                            <>
                                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                <span>Reminding ({bulkProgress?.current}/{bulkProgress?.total})...</span>
                                            </>
                                        ) : (
                                            <>
                                                <Send className="w-3.5 h-3.5" />
                                                <span>Remind All Due ({members.filter((m) => m.status === "Due" || m.status === "Overdue").length})</span>
                                            </>
                                        )}
                                    </button>

                                    {/* Export Roster CSV */}
                                    <button
                                        onClick={handleExportRosterCSV}
                                        className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-subtle text-ink-muted hover:text-ink border border-line transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                                        title="Download Members Roster as CSV spreadsheet"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        <span>Export Roster CSV</span>
                                    </button>
                                </>
                            )}

                            {activeTab === "absent" && (
                                <button
                                    onClick={() => handleBulkReengageAbsent(filteredAbsentMembers)}
                                    disabled={isAbsentSending || filteredAbsentMembers.length === 0}
                                    className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 shadow-sm ${
                                        isAbsentSending
                                            ? "bg-surface-muted text-ink-subtle border border-line-strong cursor-not-allowed"
                                            : "bg-primary hover:bg-primary-hover text-white cursor-pointer active:scale-95"
                                    }`}
                                >
                                    {isAbsentSending ? (
                                        <>
                                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            <span>Messaging ({absentProgress?.current}/{absentProgress?.total})...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-3.5 h-3.5" />
                                            <span>Sabko Message Bhejo ({filteredAbsentMembers.length})</span>
                                        </>
                                    )}
                                </button>
                            )}

                            {activeTab === "payments" && (
                                <button
                                    onClick={handleExportRevenueCSV}
                                    className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-surface hover:bg-surface-subtle text-primary-ink border border-primary/30 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 shadow-sm"
                                    title="Download Payment Collections as CSV spreadsheet"
                                >
                                    <Download className="w-3.5 h-3.5" />
                                    <span>Export Revenue CSV</span>
                                </button>
                            )}

                            {/* Search Input */}
                            <div className="relative w-full sm:w-52">
                                <span className="absolute left-3 top-2 text-ink-subtle text-xs">
                                    <Search className="w-3.5 h-3.5" />
                                </span>
                                <input
                                    type="text"
                                    placeholder={
                                        activeTab === "payments"
                                            ? "Search payment..."
                                            : "Search member name..."
                                    }
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full bg-surface border border-line rounded-lg pl-8 pr-3 py-1.5 text-xs text-ink placeholder-ink-subtle focus:outline-none focus:border-primary/60"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Active Tab View: Members Renewal Table */}
                    {activeTab === "members" ? (
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="text-ink-subtle border-b border-line pb-2">
                                        <th className="py-3 font-medium">Member</th>
                                        <th className="py-3 font-medium">Plan</th>
                                        <th className="py-3 font-medium">Due Date</th>
                                        <th className="py-3 font-medium">Streak</th>
                                        <th className="py-3 font-medium">Status</th>
                                        <th className="py-3 font-medium text-right">Quick Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {filteredMembers.map((member) => {
                                        const isSending = sendingId === member.id;
                                        const isSent = sentId === member.id;

                                        return (
                                            <tr
                                                key={member.id}
                                                className="hover:bg-surface transition-colors"
                                            >
                                                <td className="py-3.5 font-semibold text-ink">
                                                    <div>{member.name}</div>
                                                    <div className="text-[10px] font-mono font-normal text-ink-subtle">
                                                        +{member.phone}
                                                    </div>
                                                </td>
                                                <td className="py-3.5 text-ink-muted font-mono">{member.plan}</td>
                                                <td className="py-3.5 text-ink-muted font-mono">
                                                    <div>{member.dueDate}</div>
                                                    {(() => {
                                                        const days = calculateDaysLeft(member.dueDate);
                                                        if (days < 0) {
                                                            return (
                                                                <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase bg-danger-soft text-danger-ink border border-danger/30">
                                                                    Overdue ({Math.abs(days)}d)
                                                                </span>
                                                            );
                                                        } else if (days === 0) {
                                                            return (
                                                                <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase bg-warning-soft text-warning-ink border border-warning/30 animate-pulse">
                                                                    Expires Today
                                                                </span>
                                                            );
                                                        } else if (days <= 7) {
                                                            return (
                                                                <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase bg-warning-soft text-warning-ink border border-warning/30">
                                                                    {days}d Left
                                                                </span>
                                                            );
                                                        } else {
                                                            return (
                                                                <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase bg-primary-soft text-primary-ink border border-primary/30">
                                                                    {days}d Left
                                                                </span>
                                                            );
                                                        }
                                                    })()}
                                                </td>
                                                <td className="py-3.5">
                                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-warning-soft text-warning-ink border border-warning/30 font-mono">
                                                        <Flame className="w-3.5 h-3.5 inline -mt-0.5" /> {member.streakDays}d
                                                    </span>
                                                </td>
                                                <td className="py-3.5">
                                                    <span
                                                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase font-mono ${member.status === "Paid"
                                                                ? "bg-primary-soft text-primary-ink"
                                                                : member.status === "Overdue"
                                                                    ? "bg-danger-soft text-danger-ink"
                                                                    : "bg-warning-soft text-warning-ink"
                                                            }`}
                                                    >
                                                        {member.status}
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {/* Quick Cash Record for this member */}
                                                        <button
                                                            onClick={() => handleOpenCashModal(member)}
                                                            className="p-1.5 rounded-lg bg-surface-subtle hover:bg-warning-soft text-ink-muted hover:text-warning-ink border border-line hover:border-warning/30 transition-colors text-xs font-semibold cursor-pointer"
                                                            title="Record Cash / Desk Payment for this member"
                                                        >
                                                            <Banknote className="w-3.5 h-3.5" />
                                                        </button>

                                                        {/* Edit Member Details */}
                                                        <button
                                                            onClick={() => handleOpenEdit(member)}
                                                            className="p-1.5 rounded-lg bg-surface-subtle hover:bg-surface-muted text-ink-muted hover:text-ink border border-line transition-colors text-xs font-semibold cursor-pointer"
                                                            title="Edit Member Details"
                                                        >
                                                            <Pencil className="w-3.5 h-3.5" />
                                                        </button>

                                                        {/* Delete Member */}
                                                        <button
                                                            onClick={() => handleDeleteMember(member)}
                                                            className="p-1.5 rounded-lg bg-surface-subtle hover:bg-danger-soft text-ink-muted hover:text-danger-ink border border-line hover:border-danger/30 transition-colors text-xs font-semibold cursor-pointer"
                                                            title="Remove Member from Roster"
                                                        >
                                                            <Trash2 className="w-3.5 h-3.5" />
                                                        </button>

                                                        {/* Primary 1-Click Action: Smart API Dispatch with auto-fallback */}
                                                        <button
                                                            onClick={() => handleSmartReminderDispatch(member)}
                                                            disabled={isSending}
                                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all shadow-sm active:scale-95 cursor-pointer ${isSent
                                                                    ? "bg-primary-soft border border-primary text-primary-ink"
                                                                    : isSending
                                                                        ? "bg-surface-muted text-ink-subtle border border-line-strong cursor-not-allowed"
                                                                        : "bg-primary-soft hover:bg-blue-100 border border-primary/30 text-primary-ink"
                                                                }`}
                                                        >
                                                            {isSending ? (
                                                                <>
                                                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                                                    <span className="hidden md:inline">Sending...</span>
                                                                </>
                                                            ) : isSent ? (
                                                                <>
                                                                    <Check className="w-3.5 h-3.5" />
                                                                    <span className="hidden md:inline">Dispatched</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <MessageCircle className="w-3.5 h-3.5" />
                                                                    <span className="hidden md:inline">Remind</span>
                                                                </>
                                                            )}
                                                        </button>

                                                        {/* Direct 1-Click WhatsApp Web Trigger */}
                                                        <a
                                                            href={buildPersonalizedWhatsAppUrl(member)}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="px-2 py-1.5 rounded-lg bg-surface-subtle hover:bg-surface-muted text-ink-muted hover:text-primary-ink border border-line transition-colors text-xs font-semibold flex items-center gap-1"
                                                            title="Direct WhatsApp Web"
                                                        >
                                                            <Smartphone className="w-3.5 h-3.5" />
                                                            <span className="hidden sm:inline text-[10px]">WA</span>
                                                        </a>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    ) : activeTab === "attendance" ? (
                        /* Active Tab View: Aaj ki Attendance (Today's Register + Morning/Evening Split) */
                        <div className="space-y-4">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                <div className="bg-surface border border-line rounded-xl p-4 flex items-center justify-between">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-ink-muted block">
                                            Today&apos;s Total Check-Ins
                                        </span>
                                        <span className="text-2xl font-semibold text-ink font-mono">
                                            {todayAttendance.length}
                                        </span>
                                    </div>
                                    <ClipboardList className="w-5 h-5 text-primary-ink" />
                                </div>
                                <div className="bg-surface border border-warning/30 rounded-xl p-4 flex items-center justify-between">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-warning-ink block">
                                            Morning Batch (&lt;12 PM)
                                        </span>
                                        <span className="text-2xl font-semibold text-warning-ink font-mono">
                                            {todayMorningCount}
                                        </span>
                                    </div>
                                    <Sun className="w-5 h-5 text-warning-ink" />
                                </div>
                                <div className="bg-surface border border-indigo-200 rounded-xl p-4 flex items-center justify-between">
                                    <div>
                                        <span className="text-[10px] font-bold uppercase text-indigo-700 block">
                                            Evening Batch (12 PM+)
                                        </span>
                                        <span className="text-2xl font-semibold text-indigo-700 font-mono">
                                            {todayEveningCount}
                                        </span>
                                    </div>
                                    <Moon className="w-5 h-5 text-indigo-700" />
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="text-ink-subtle border-b border-line pb-2">
                                            <th className="py-3 font-medium">Athlete</th>
                                            <th className="py-3 font-medium">Date (IST)</th>
                                            <th className="py-3 font-medium">Entry Time</th>
                                            <th className="py-3 font-medium">Exit Time</th>
                                            <th className="py-3 font-medium">Duration</th>
                                            <th className="py-3 font-medium">Batch</th>
                                            <th className="py-3 font-medium text-right">Method</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                        {todayAttendance.length === 0 ? (
                                            <tr>
                                                <td colSpan={7} className="py-8 text-center text-ink-subtle font-mono">
                                                    Aaj abhi tak koi gate check-in record nahi hua hai.
                                                </td>
                                            </tr>
                                        ) : (
                                            todayAttendance
                                                .filter(
                                                    (a) =>
                                                        a.memberName.toLowerCase().includes(searchQuery.toLowerCase()) ||
                                                        a.memberPhone.includes(searchQuery)
                                                )
                                                .map((att) => {
                                                    const durLabel =
                                                        typeof att.durationMins === "number"
                                                            ? att.durationMins < 60
                                                                ? `${att.durationMins}m`
                                                                : `${Math.floor(att.durationMins / 60)}h ${att.durationMins % 60 > 0 ? `${att.durationMins % 60}m` : ""}`.trim()
                                                            : "—";
                                                    return (
                                                    <tr key={att.id} className="hover:bg-surface transition-colors">
                                                        <td className="py-3.5 font-semibold text-ink">
                                                            <div>{att.memberName}</div>
                                                            <div className="text-[10px] font-mono font-normal text-ink-subtle">
                                                                +{att.memberPhone}
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 font-mono text-ink-muted">{att.date}</td>
                                                        <td className="py-3.5 font-mono text-primary-ink font-bold">{att.time}</td>
                                                        <td className="py-3.5 font-mono">
                                                            {att.checkOutTime ? (
                                                                <span className="text-sky-700 font-semibold">{att.checkOutTime}</span>
                                                            ) : (
                                                                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-primary-soft text-primary-ink border border-primary/30">
                                                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                                                                    In Gym
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td className="py-3.5 font-mono text-ink-muted">{durLabel}</td>
                                                        <td className="py-3.5">
                                                            <span
                                                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold font-mono uppercase ${
                                                                    att.batch === "Morning"
                                                                        ? "bg-warning-soft text-warning-ink border border-warning/30"
                                                                        : "bg-indigo-50 text-indigo-700 border border-indigo-200"
                                                                }`}
                                                            >
                                                                {att.batch}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 text-right font-mono text-ink-muted">
                                                            {att.method}
                                                        </td>
                                                    </tr>
                                                    );
                                                })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : activeTab === "absent" ? (
                        /* Active Tab View: Gayab Members (7+ Days Churn Radar) */
                        <div className="space-y-3">
                            <div className="p-3.5 rounded-xl bg-danger-soft border border-danger/30 text-xs text-danger-ink flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                                <span>
                                    Athletes listed below have not visited in <strong>7+ days</strong>. Tap &quot;Sabko Message Bhejo&quot; to send a warm WhatsApp check-in!
                                </span>
                                <span className="text-[10px] font-mono text-danger-ink">
                                    Message: &quot;Sab theek? Aapka plan abhi baaki hai, kal milte hain gym mein!&quot;
                                </span>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                    <thead>
                                        <tr className="text-ink-subtle border-b border-line pb-2">
                                            <th className="py-3 font-medium">Athlete</th>
                                            <th className="py-3 font-medium">Last Visit</th>
                                            <th className="py-3 font-medium">Absent For</th>
                                            <th className="py-3 font-medium">Plan &amp; Status</th>
                                            <th className="py-3 font-medium text-right">Re-Engage</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-line">
                                        {filteredAbsentMembers.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="py-8 text-center text-primary-ink font-mono">
                                                    Sabhi members active hain! Koi 7+ din se gayab nahi hai.
                                                </td>
                                            </tr>
                                        ) : (
                                            filteredAbsentMembers.map((m) => {
                                                const daysAbsent = getDaysAbsent(m.lastVisitDate);
                                                const isSending = sendingId === m.id;
                                                const isSent = sentId === m.id;
                                                return (
                                                    <tr key={m.id} className="hover:bg-surface transition-colors">
                                                        <td className="py-3.5 font-semibold text-ink">
                                                            <div>{m.name}</div>
                                                            <div className="text-[10px] font-mono font-normal text-ink-subtle">
                                                                +{m.phone}
                                                            </div>
                                                        </td>
                                                        <td className="py-3.5 font-mono text-ink-muted">
                                                            {m.lastVisitDate || "Never Recorded"}
                                                        </td>
                                                        <td className="py-3.5">
                                                            <span className="px-2 py-0.5 rounded font-mono font-bold text-[10px] bg-danger-soft text-danger-ink border border-danger/30">
                                                                {daysAbsent >= 999 ? "7+ Days" : `${daysAbsent} Days Absent`}
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5">
                                                            <span className="text-ink-muted font-mono mr-2">{m.plan}</span>
                                                            <span className="text-[10px] font-mono uppercase text-ink-muted">
                                                                [{m.status}]
                                                            </span>
                                                        </td>
                                                        <td className="py-3.5 text-right">
                                                            <div className="flex items-center justify-end gap-1.5">
                                                                <button
                                                                    onClick={() => handleSendSingleAbsentMessage(m)}
                                                                    disabled={isSending}
                                                                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                                                                        isSent
                                                                            ? "bg-primary-soft text-primary-ink border border-primary"
                                                                            : "bg-primary-soft hover:bg-blue-100 text-primary-ink border border-primary/30"
                                                                    }`}
                                                                >
                                                                    {isSending ? "Sending..." : isSent ? "✓ Sent" : "Message Bhejo"}
                                                                </button>
                                                                <a
                                                                    href={buildAbsentWhatsAppUrl(m)}
                                                                    target="_blank"
                                                                    rel="noopener noreferrer"
                                                                    className="px-2 py-1.5 rounded-lg bg-surface-subtle hover:bg-surface-muted text-ink-muted hover:text-primary-ink border border-line text-xs font-semibold"
                                                                    title="Open WhatsApp Web"
                                                                >
                                                                    WA
                                                                </a>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        /* Active Tab View: Razorpay Online & Cash Collections Table */
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                                <thead>
                                    <tr className="text-ink-subtle border-b border-line pb-2">
                                        <th className="py-3 font-medium">Payment ID</th>
                                        <th className="py-3 font-medium">Plan Activated</th>
                                        <th className="py-3 font-medium">Amount</th>
                                        <th className="py-3 font-medium">Member Phone</th>
                                        <th className="py-3 font-medium">Timestamp</th>
                                        <th className="py-3 font-medium">Gateway Status</th>
                                        <th className="py-3 font-medium text-right">Verification</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-line">
                                    {filteredPayments.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="py-8 text-center text-ink-subtle font-mono">
                                                No online payments matching search query.
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredPayments.map((p) => (
                                            <tr
                                                key={p.paymentId || p.id}
                                                className="hover:bg-surface transition-colors"
                                            >
                                                <td className="py-3.5 font-mono text-ink font-medium">
                                                    {p.paymentId}
                                                </td>
                                                <td className="py-3.5 text-ink-muted font-semibold">
                                                    {p.planName}
                                                </td>
                                                <td className="py-3.5 font-mono text-primary-ink font-bold text-sm">
                                                    ₹{Number(p.amount).toLocaleString("en-IN")}
                                                </td>
                                                <td className="py-3.5 font-mono text-ink-muted">
                                                    {p.memberPhone
                                                        ? `+${p.memberPhone}`
                                                        : p.memberName || "Guest Member"}
                                                </td>
                                                <td className="py-3.5 font-mono text-ink-subtle text-[11px]">
                                                    {p.date} • {p.time}
                                                </td>
                                                <td className="py-3.5">
                                                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-success-soft text-primary-ink border border-success/30 font-mono">
                                                        <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                                        Captured
                                                    </span>
                                                </td>
                                                <td className="py-3.5 text-right">
                                                    <a
                                                        href={`https://dashboard.razorpay.com/app/payments/${p.paymentId}`}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-[11px] font-semibold text-ink-muted hover:text-ink bg-surface hover:bg-surface-muted border border-line px-2.5 py-1 rounded-lg transition-all"
                                                    >
                                                        Verify ↗
                                                    </a>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {/* Monthly Streak Cup Banner */}
                <div className="bg-surface border border-line rounded-xl p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                            <div className="flex items-center gap-2">
                                <Trophy className="w-4 h-4 text-primary-ink" />
                                <h3 className="text-sm font-bold text-ink">
                                    Monthly Streak Cup ({new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Kolkata", month: "long", year: "numeric" }).format(new Date())})
                                </h3>
                            </div>
                            <p className="text-xs text-ink-subtle mt-0.5">
                                Top consistent members eligible for Whey Protein & Gym
                                Merchandise rewards.
                            </p>
                        </div>
                        <div className="self-start sm:self-auto bg-surface border border-line text-ink-muted text-[10px] font-semibold px-3 py-1 rounded-full">
                            Reward: 1x Isolate Whey Tub
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        {members
                            .slice()
                            .sort((a, b) => (b.streakDays || 0) - (a.streakDays || 0))
                            .slice(0, 3)
                            .map((topMember, idx) => {
                                const rankColor = idx === 0 ? "text-primary-ink" : idx === 1 ? "text-ink-muted" : "text-warning-ink";
                                return (
                                    <div
                                        key={topMember.id || idx}
                                        className="bg-surface border border-line rounded-lg p-3.5 flex items-center justify-between"
                                    >
                                        <div className="flex items-center gap-2.5">
                                            <Trophy className={`w-4 h-4 ${rankColor}`} />
                                            <div>
                                                <span className={`text-[10px] font-bold ${rankColor} uppercase tracking-wider block font-mono`}>
                                                    Rank #{idx + 1}
                                                </span>
                                                <span className="text-xs font-semibold text-ink mt-0.5 block truncate max-w-[130px]">
                                                    {topMember.name}
                                                </span>
                                                <span className="text-[10px] text-ink-subtle font-mono">
                                                    +{topMember.phone}
                                                </span>
                                            </div>
                                        </div>
                                        <span className="text-xs font-bold text-warning-ink font-mono">
                                            <Flame className="w-3.5 h-3.5 inline -mt-0.5" /> {topMember.streakDays || 0}d
                                        </span>
                                    </div>
                                );
                            })}
                    </div>
                </div>
            </div>

            {/* Add Member Modal */}
            {isAddModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4 animate-in fade-in duration-150">
                    <div className="bg-surface border border-line rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-line pb-3">
                            <h3 className="text-base font-bold text-ink flex items-center gap-2">
                                <UserPlus className="w-4 h-4" /> Add New Member
                            </h3>
                            <button
                                onClick={() => setIsAddModalOpen(false)}
                                className="text-ink-subtle hover:text-ink text-sm cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleAddMember} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block text-ink-muted mb-1 font-medium">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Rahul Sharma"
                                    value={newMember.name}
                                    onChange={(e) =>
                                        setNewMember({ ...newMember, name: e.target.value })
                                    }
                                    className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-ink-muted mb-1 font-medium">
                                    WhatsApp Phone (with Country Code)
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. 919004884885"
                                    value={newMember.phone}
                                    onChange={(e) =>
                                        setNewMember({ ...newMember, phone: e.target.value })
                                    }
                                    className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Plan
                                    </label>
                                    <select
                                        value={newMember.plan}
                                        onChange={(e) =>
                                            setNewMember({ ...newMember, plan: e.target.value })
                                        }
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    >
                                        <option value="Smart Pass">Smart Pass</option>
                                        <option value="Standard">Standard</option>
                                        <option value="Elite VIP">Elite VIP</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Current Streak (Days)
                                    </label>
                                    <input
                                        type="number"
                                        min="1"
                                        value={newMember.streakDays}
                                        onChange={(e) =>
                                            setNewMember({
                                                ...newMember,
                                                streakDays: Number(e.target.value),
                                            })
                                        }
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-ink-muted mb-1 font-medium">
                                    Due Date
                                </label>
                                <input
                                    type="date"
                                    required
                                    value={newMember.dueDate}
                                    onChange={(e) =>
                                        setNewMember({ ...newMember, dueDate: e.target.value })
                                    }
                                    className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                                <button
                                    type="button"
                                    onClick={() => setIsAddModalOpen(false)}
                                    className="px-4 py-2 rounded-lg bg-surface-muted hover:bg-line text-ink-muted font-medium transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold transition-colors shadow-lg cursor-pointer"
                                >
                                    Save Member
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Member Modal */}
            {isEditModalOpen && editingMember && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4 animate-in fade-in duration-150">
                    <div className="bg-surface border border-line rounded-2xl w-full max-w-md p-6 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-line pb-3">
                            <h3 className="text-base font-bold text-ink flex items-center gap-2">
                                <Pencil className="w-4 h-4" /> Edit Member Details
                            </h3>
                            <button
                                onClick={() => setIsEditModalOpen(false)}
                                className="text-ink-subtle hover:text-ink text-sm cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleSaveEdit} className="space-y-3.5 text-xs">
                            <div>
                                <label className="block text-ink-muted mb-1 font-medium">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editingMember.name}
                                    onChange={(e) =>
                                        setEditingMember({ ...editingMember, name: e.target.value })
                                    }
                                    className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                />
                            </div>

                            <div>
                                <label className="block text-ink-muted mb-1 font-medium">
                                    WhatsApp Phone
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={editingMember.phone}
                                    onChange={(e) =>
                                        setEditingMember({ ...editingMember, phone: e.target.value })
                                    }
                                    className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary font-mono"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Plan
                                    </label>
                                    <select
                                        value={editingMember.plan}
                                        onChange={(e) =>
                                            setEditingMember({ ...editingMember, plan: e.target.value })
                                        }
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    >
                                        <option value="Smart Pass">Smart Pass</option>
                                        <option value="Standard">Standard</option>
                                        <option value="Elite VIP">Elite VIP</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Membership Status
                                    </label>
                                    <select
                                        value={editingMember.status}
                                        onChange={(e) =>
                                            setEditingMember({
                                                ...editingMember,
                                                status: e.target.value as "Due" | "Paid" | "Overdue",
                                            })
                                        }
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    >
                                        <option value="Paid">Paid</option>
                                        <option value="Due">Due</option>
                                        <option value="Overdue">Overdue</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Due Date
                                    </label>
                                    <input
                                        type="date"
                                        required
                                        value={editingMember.dueDate}
                                        onChange={(e) =>
                                            setEditingMember({ ...editingMember, dueDate: e.target.value })
                                        }
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Streak (Days)
                                    </label>
                                    <input
                                        type="number"
                                        min="0"
                                        value={editingMember.streakDays}
                                        onChange={(e) =>
                                            setEditingMember({
                                                ...editingMember,
                                                streakDays: Number(e.target.value),
                                            })
                                        }
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    />
                                </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                                <button
                                    type="button"
                                    onClick={() => setIsEditModalOpen(false)}
                                    className="px-4 py-2 rounded-lg bg-surface-muted hover:bg-line text-ink-muted font-medium transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold transition-colors shadow-lg cursor-pointer"
                                >
                                    Save Changes
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Record Cash / Desk Payment Modal */}
            {isCashModalOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 backdrop-blur-sm p-4 animate-in fade-in duration-150">
                    <div className="bg-surface border border-line rounded-2xl w-full max-w-lg p-6 sm:p-7 shadow-2xl space-y-4">
                        <div className="flex items-center justify-between border-b border-line pb-3">
                            <div>
                                <h3 className="text-base font-bold text-ink flex items-center gap-2">
                                    <Banknote className="w-4 h-4" /> Record Cash / Desk Payment
                                </h3>
                                <p className="text-[11px] text-ink-muted mt-0.5">
                                    Record counter collection &amp; activate membership for {getDurationDaysAndPrice(cashForm.plan, cashForm.durationId).days} days.
                                </p>
                            </div>
                            <button
                                onClick={() => setIsCashModalOpen(false)}
                                className="text-ink-subtle hover:text-ink text-sm cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        <form onSubmit={handleRecordCashPayment} className="space-y-3.5 text-xs">
                            {/* Member Selection Shortcut */}
                            <div>
                                <label className="block text-ink-muted mb-1 font-medium">
                                    Select Existing Member (or type below for new walk-in)
                                </label>
                                <select
                                    value={cashForm.memberId}
                                    onChange={(e) => {
                                        const selectedId = e.target.value;
                                        if (!selectedId) {
                                            setCashForm({
                                                ...cashForm,
                                                memberId: "",
                                            });
                                            return;
                                        }
                                        const found = members.find((m) => m.id === selectedId);
                                        if (found) {
                                            setCashForm({
                                                ...cashForm,
                                                memberId: found.id,
                                                name: found.name,
                                                phone: found.phone,
                                                plan: found.plan.includes("Smart") ? "Smart Athlete Pass" : "Standard Gym Plan",
                                                amount: found.plan.includes("Smart") ? "1999" : "1499",
                                            });
                                        }
                                    }}
                                    className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                >
                                    <option value="">+ New Walk-in Member (Type details below)</option>
                                    {members.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.name} (+{m.phone}) — {m.plan} [{m.status}]
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Member Name
                                    </label>
                                    <input
                                        type="text"
                                        required
                                        placeholder="e.g. Kshitij Pilankar"
                                        value={cashForm.name}
                                        onChange={(e) => setCashForm({ ...cashForm, name: e.target.value })}
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    />
                                </div>

                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        WhatsApp Phone
                                    </label>
                                    <input
                                        type="tel"
                                        required
                                        placeholder="9004884885"
                                        value={cashForm.phone}
                                        onChange={(e) => setCashForm({ ...cashForm, phone: e.target.value })}
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary font-mono"
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Plan Tier
                                    </label>
                                    <select
                                        value={cashForm.plan}
                                        onChange={(e) => {
                                            const p = e.target.value;
                                            const { price } = getDurationDaysAndPrice(p, cashForm.durationId);
                                            setCashForm({
                                                ...cashForm,
                                                plan: p,
                                                amount: price,
                                            });
                                        }}
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    >
                                        <option value="Smart Athlete Pass">Smart Athlete Pass</option>
                                        <option value="Standard Gym Plan">Standard Gym Plan</option>
                                        <option value="Elite VIP Pass">Elite VIP Pass</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Duration (Validity)
                                    </label>
                                    <select
                                        value={cashForm.durationId}
                                        onChange={(e) => {
                                            const dur = e.target.value as "1m" | "3m" | "12m";
                                            const { price } = getDurationDaysAndPrice(cashForm.plan, dur);
                                            setCashForm({
                                                ...cashForm,
                                                durationId: dur,
                                                amount: price,
                                            });
                                        }}
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    >
                                        <option value="1m">1 Mahina (30 Days)</option>
                                        <option value="3m">3 Mahine (90 Days)</option>
                                        <option value="12m">12 Mahine (365 Days)</option>
                                    </select>
                                </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Payment Method
                                    </label>
                                    <select
                                        value={cashForm.mode}
                                        onChange={(e) => setCashForm({ ...cashForm, mode: e.target.value })}
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                    >
                                        <option value="Cash at Desk">Cash at Desk</option>
                                        <option value="Desk UPI / QR">Desk UPI / QR</option>
                                        <option value="Desk Card POS">Desk Card POS</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-ink-muted mb-1 font-medium">
                                        Amount Received (₹)
                                    </label>
                                    <input
                                        type="number"
                                        required
                                        min="1"
                                        value={cashForm.amount}
                                        onChange={(e) => setCashForm({ ...cashForm, amount: e.target.value })}
                                        className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary font-mono font-bold text-warning-ink"
                                    />
                                </div>
                            </div>

                            <div>
                                <label className="block text-ink-muted mb-1 font-medium">
                                    Desk Notes (Optional)
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Received cash at morning shift by front desk"
                                    value={cashForm.notes}
                                    onChange={(e) => setCashForm({ ...cashForm, notes: e.target.value })}
                                    className="w-full bg-surface border border-line rounded-lg px-3 py-2 text-ink focus:outline-none focus:border-primary"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-3 border-t border-line">
                                <button
                                    type="button"
                                    onClick={() => setIsCashModalOpen(false)}
                                    className="px-4 py-2 rounded-lg bg-surface-muted hover:bg-line text-ink-muted font-medium transition-colors cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    className="px-4 py-2.5 rounded-lg bg-primary hover:bg-primary-hover text-white font-semibold transition-colors shadow-lg flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Confirm Collection &amp; Activate ({getDurationDaysAndPrice(cashForm.plan, cashForm.durationId).days} Days)</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}