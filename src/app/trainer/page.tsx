"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Dumbbell, Utensils, Users, LogOut, Send, Plus, Trash2, Check, Flame, Sparkles } from "lucide-react";

interface MemberItem {
    id: string;
    name: string;
    phone: string;
    plan: string;
    dueDate: string;
    streakDays: number;
    status: "Due" | "Paid" | "Overdue";
    targetWeightKg?: number;
    fitnessGoal?: string;
    assignedTrainer?: string;
    lastVisitDate?: string;
}

interface AttendanceLog {
    id: string;
    memberPhone: string;
    date: string;
    batch: string;
}

interface DietMeal {
    slot: "Breakfast" | "Lunch" | "Snack" | "Dinner";
    title: string;
    items: string;
    calories: number;
    proteinG: number;
}

interface AssignedExerciseItem {
    id: string;
    name: string;
    sets: number;
    reps: string;
    notes?: string;
}

const FAT_LOSS_PRESET: {
    goal: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    meals: DietMeal[];
} = {
    goal: "Fat Loss & Conditioning",
    calories: 1800,
    proteinG: 145,
    carbsG: 165,
    fatG: 55,
    meals: [
        {
            slot: "Breakfast",
            title: "Lean Protein Start",
            items: "4 Egg Whites + 1 Whole Egg Bhurji (or 150g Paneer) + 2 Multigrain Toast + Green Tea",
            calories: 380,
            proteinG: 34,
        },
        {
            slot: "Lunch",
            title: "High-Volume Desi Bowl",
            items: "180g Grilled Chicken / Soya Chunks + 100g Brown Rice + Cucumber & Sprout Salad",
            calories: 560,
            proteinG: 46,
        },
        {
            slot: "Snack",
            title: "Pre-Workout Metabolism Boost",
            items: "1 Scoop Whey Isolate in Water + 1 Apple + Black Coffee (No Sugar)",
            calories: 210,
            proteinG: 25,
        },
        {
            slot: "Dinner",
            title: "Light Recovery Plate",
            items: "180g Tandoori Chicken / Tofu Stir-Fry + 1 Jowar Roti + Steamed Broccoli & Soup",
            calories: 650,
            proteinG: 40,
        },
    ],
};

const MUSCLE_GAIN_PRESET: typeof FAT_LOSS_PRESET = {
    goal: "Hypertrophy & Lean Bulk",
    calories: 2600,
    proteinG: 175,
    carbsG: 320,
    fatG: 70,
    meals: [
        {
            slot: "Breakfast",
            title: "Mass Oats & Eggs",
            items: "80g Rolled Oats + 1 Scoop Whey + 4 Boiled Egg Whites + 1 Whole Egg + 1 Banana",
            calories: 650,
            proteinG: 48,
        },
        {
            slot: "Lunch",
            title: "Desi Muscle Plate",
            items: "200g Chicken Breast / Paneer + 200g Rice + Dal Tadka + Dahi + Salad",
            calories: 780,
            proteinG: 52,
        },
        {
            slot: "Snack",
            title: "Pre-Workout Energy",
            items: "2 Whole Wheat Toast + 2 tbsp Peanut Butter + Black Coffee + 1 Banana",
            calories: 420,
            proteinG: 18,
        },
        {
            slot: "Dinner",
            title: "Recovery Dinner",
            items: "200g Fish / Soya Chunks + 2 Multigrain Roti + Sautéed Veggies + 200g Curd",
            calories: 750,
            proteinG: 57,
        },
    ],
};

const QUICK_EXERCISES = [
    "Barbell Flat Bench Press",
    "Incline Dumbbell Press",
    "Barbell Back Squat",
    "Romanian Deadlift",
    "Lat Pulldown",
    "Barbell Bent-Over Row",
    "Seated Dumbbell Shoulder Press",
    "Cable Lateral Raises",
    "Barbell Biceps Curl",
    "Triceps Rope Pushdown",
    "Hanging Leg Raises",
];

function getWeekDates(): { label: string; date: string }[] {
    const todayStr = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
    }).format(new Date());
    const today = new Date(`${todayStr}T00:00:00`);
    const dayOfWeek = today.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const labels = ["M", "T", "W", "T", "F", "S", "S"];
    return labels.map((label, idx) => {
        const d = new Date(today);
        d.setDate(today.getDate() + mondayOffset + idx);
        const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
            d.getDate()
        ).padStart(2, "0")}`;
        return { label, date };
    });
}

export default function TrainerPortalPage() {
    const router = useRouter();
    const [isMounted, setIsMounted] = useState(false);
    const [trainerName, setTrainerName] = useState("Coach Vikram");
    const [activeTab, setActiveTab] = useState<"roster" | "diet" | "workout">("roster");

    const [members, setMembers] = useState<MemberItem[]>([]);
    const [attendance, setAttendance] = useState<AttendanceLog[]>([]);
    const [weekDays, setWeekDays] = useState<{ label: string; date: string }[]>([]);
    const [selectedPhone, setSelectedPhone] = useState<string>("");

    // Diet Builder State
    const [dietGoal, setDietGoal] = useState(MUSCLE_GAIN_PRESET.goal);
    const [calories, setCalories] = useState(MUSCLE_GAIN_PRESET.calories);
    const [proteinG, setProteinG] = useState(MUSCLE_GAIN_PRESET.proteinG);
    const [carbsG, setCarbsG] = useState(MUSCLE_GAIN_PRESET.carbsG);
    const [fatG, setFatG] = useState(MUSCLE_GAIN_PRESET.fatG);
    const [meals, setMeals] = useState<DietMeal[]>(MUSCLE_GAIN_PRESET.meals);
    const [isSavingDiet, setIsSavingDiet] = useState(false);

    // Workout Builder State
    const [workoutTitle, setWorkoutTitle] = useState("Push Day — Chest, Shoulders & Triceps");
    const [exercises, setExercises] = useState<AssignedExerciseItem[]>([
        { id: "ex_1", name: "Barbell Flat Bench Press", sets: 4, reps: "8-10 reps", notes: "2s eccentric pause" },
        { id: "ex_2", name: "Incline Dumbbell Press", sets: 3, reps: "10-12 reps" },
        { id: "ex_3", name: "Cable Lateral Raises", sets: 4, reps: "15 reps" },
    ]);
    const [newExName, setNewExName] = useState("");
    const [newExSets, setNewExSets] = useState(3);
    const [newExReps, setNewExReps] = useState("10-12 reps");
    const [isSavingWorkout, setIsSavingWorkout] = useState(false);

    // Toast
    const [toast, setToast] = useState<{ type: "success" | "warning"; text: string; url?: string } | null>(null);

    useEffect(() => {
        setIsMounted(true);
        setWeekDays(getWeekDates());
        const savedTrainer = localStorage.getItem("ironcore_trainer_session");
        if (savedTrainer) setTrainerName(savedTrainer);

        fetch("/api/members")
            .then((r) => r.json())
            .then((data) => {
                if (data?.members && Array.isArray(data.members) && data.members.length > 0) {
                    setMembers(data.members);
                    setSelectedPhone(data.members[0].phone);
                }
            })
            .catch(() => {});

        fetch("/api/attendance")
            .then((r) => r.json())
            .then((data) => {
                if (data?.attendance && Array.isArray(data.attendance)) {
                    setAttendance(data.attendance);
                }
            })
            .catch(() => {});
    }, []);

    // Load athlete's saved diet & assigned workout when selectedPhone changes
    useEffect(() => {
        if (!selectedPhone) return;

        fetch(`/api/diet?phone=${encodeURIComponent(selectedPhone)}`)
            .then((r) => r.json())
            .then((data) => {
                if (data?.dietPlan) {
                    setDietGoal(data.dietPlan.goal || "Fat Loss & Lean Muscle");
                    setCalories(data.dietPlan.calories || 2000);
                    setProteinG(data.dietPlan.proteinG || 150);
                    setCarbsG(data.dietPlan.carbsG || 200);
                    setFatG(data.dietPlan.fatG || 60);
                    if (Array.isArray(data.dietPlan.meals) && data.dietPlan.meals.length > 0) {
                        setMeals(data.dietPlan.meals);
                    }
                }
            })
            .catch(() => {});

        fetch(`/api/assigned-workouts?phone=${encodeURIComponent(selectedPhone)}`)
            .then((r) => r.json())
            .then((data) => {
                if (data?.assignedWorkout) {
                    setWorkoutTitle(data.assignedWorkout.title);
                    if (Array.isArray(data.assignedWorkout.exercises)) {
                        setExercises(data.assignedWorkout.exercises);
                    }
                }
            })
            .catch(() => {});
    }, [selectedPhone]);

    const selectedMember = members.find((m) => m.phone === selectedPhone) || members[0];

    const handleLogout = async () => {
        try {
            await fetch("/api/auth/logout", { method: "POST" });
        } catch {
            // ignore
        }
        localStorage.removeItem("ironcore_trainer_session");
        router.push("/trainer/login");
    };

    const applyDietPreset = (preset: typeof FAT_LOSS_PRESET) => {
        setDietGoal(preset.goal);
        setCalories(preset.calories);
        setProteinG(preset.proteinG);
        setCarbsG(preset.carbsG);
        setFatG(preset.fatG);
        setMeals(preset.meals);
    };

    const handleSaveDiet = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedMember) return;
        setIsSavingDiet(true);

        try {
            const res = await fetch("/api/diet", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    memberPhone: selectedMember.phone,
                    memberName: selectedMember.name,
                    goal: dietGoal,
                    calories,
                    proteinG,
                    carbsG,
                    fatG,
                    meals,
                }),
            });
            if (res.ok) {
                setToast({
                    type: "success",
                    text: `✓ Diet Plan (${calories} kcal) saved & synced for ${selectedMember.name}!`,
                });
            }
        } finally {
            setIsSavingDiet(false);
        }
    };

    const dispatchWhatsAppPlan = async (messageText: string, label: string) => {
        if (!selectedMember) return;
        const cleanPhone = selectedMember.phone.replace(/[^0-9]/g, "");
        const waUrl = `https://wa.me/${cleanPhone}?text=${encodeURIComponent(messageText)}`;

        try {
            const res = await fetch("/api/whatsapp/send-reminder", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    name: selectedMember.name,
                    phone: selectedMember.phone,
                    plan: selectedMember.plan,
                    dueDate: selectedMember.dueDate,
                    streakDays: selectedMember.streakDays,
                    customMessage: messageText,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                setToast({
                    type: "success",
                    text: `✓ ${label} sent to ${selectedMember.name} on WhatsApp via Meta Cloud API!`,
                });
            } else {
                window.open(waUrl, "_blank");
                setToast({
                    type: "warning",
                    text: `⚡ WhatsApp Web opened for ${selectedMember.name} with formatted ${label}.`,
                    url: waUrl,
                });
            }
        } catch {
            window.open(waUrl, "_blank");
            setToast({
                type: "warning",
                text: `⚡ WhatsApp Web opened for ${selectedMember.name}.`,
                url: waUrl,
            });
        }
    };

    const handleSendDietWhatsApp = () => {
        if (!selectedMember) return;
        const mealLines = meals
            .map((m) => `• *${m.slot}* (${m.title} — ${m.calories} kcal / ${m.proteinG}g P):\n  ${m.items}`)
            .join("\n\n");
        const msg =
            `🥗 *IronCore Custom Diet Plan — ${selectedMember.name}*\n` +
            `🎯 Goal: *${dietGoal}*\n` +
            `🔥 Daily Targets: *${calories} kcal* | P: *${proteinG}g* | C: *${carbsG}g* | F: *${fatG}g*\n\n` +
            `${mealLines}\n\n` +
            `View anytime in your Athlete Portal -> Diet tab! 💪\n— ${trainerName}`;
        dispatchWhatsAppPlan(msg, "Diet Plan");
    };

    const handleAddExercise = (nameToAdd?: string) => {
        const finalName = (nameToAdd || newExName).trim();
        if (!finalName) return;
        setExercises((prev) => [
            ...prev,
            {
                id: `ex_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                name: finalName,
                sets: Number(newExSets) || 3,
                reps: newExReps.trim() || "10-12 reps",
            },
        ]);
        if (!nameToAdd) setNewExName("");
    };

    const handleSaveWorkout = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!selectedMember) return;
        setIsSavingWorkout(true);

        try {
            const res = await fetch("/api/assigned-workouts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    memberPhone: selectedMember.phone,
                    memberName: selectedMember.name,
                    title: workoutTitle,
                    trainerName,
                    exercises,
                }),
            });
            if (res.ok) {
                setToast({
                    type: "success",
                    text: `✓ Assigned Workout "${workoutTitle}" synced to ${selectedMember.name}'s Athlete Hub!`,
                });
            }
        } finally {
            setIsSavingWorkout(false);
        }
    };

    const handleSendWorkoutWhatsApp = () => {
        if (!selectedMember) return;
        const lines = exercises
            .map((ex, i) => `${i + 1}. *${ex.name}* — ${ex.sets} sets × ${ex.reps}${ex.notes ? ` _(${ex.notes})_` : ""}`)
            .join("\n");
        const msg =
            `🏋️ *Today's Assigned Workout — ${selectedMember.name}*\n` +
            `📋 Session: *${workoutTitle}*\n\n` +
            `${lines}\n\n` +
            `Tick off your sets inside the IronCore Athlete Portal! 🔥\n— ${trainerName}`;
        dispatchWhatsAppPlan(msg, "Workout Plan");
    };

    if (!isMounted) return null;

    return (
        <div className="min-h-screen bg-[#0e0e10] text-[#f4f4f5] p-5 sm:p-8 lg:p-10 font-sans selection:bg-[#00ff87]/30">
            <div className="max-w-6xl mx-auto space-y-6">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-800 pb-5">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#00ff87] bg-[#00ff87]/10 border border-[#00ff87]/20 px-2.5 py-0.5 rounded-full">
                                {trainerName} • Active Shift
                            </span>
                            <Link href="/" className="text-[11px] text-zinc-500 hover:text-zinc-300 font-mono">
                                Home ↗
                            </Link>
                        </div>
                        <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                            IRONCORE <span className="text-[#00ff87]">TRAINER PORTAL</span>
                        </h1>
                        <p className="text-xs text-zinc-400 mt-1">
                            Track client attendance &amp; goals, build macro diet charts, and push daily workouts.
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <Link
                            href="/admin"
                            className="bg-[#181a20] hover:bg-zinc-800 text-zinc-300 border border-zinc-800 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all"
                        >
                            Owner CRM →
                        </Link>
                        <button
                            onClick={handleLogout}
                            className="bg-[#181a20] hover:bg-red-500/10 hover:border-red-500/40 hover:text-red-400 text-zinc-400 border border-zinc-800 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
                        >
                            <LogOut className="w-3.5 h-3.5" />
                            <span>Sign Out</span>
                        </button>
                    </div>
                </div>

                {/* Toast */}
                {toast && (
                    <div
                        className={`p-4 rounded-2xl text-xs font-bold flex items-center justify-between gap-3 border ${
                            toast.type === "success"
                                ? "bg-[#00ff87]/10 border-[#00ff87]/40 text-[#00ff87]"
                                : "bg-amber-500/10 border-amber-500/40 text-amber-300"
                        }`}
                    >
                        <span className="flex items-center gap-2">
                            <Sparkles className="w-4 h-4" />
                            {toast.text}
                        </span>
                        <div className="flex items-center gap-2">
                            {toast.url && (
                                <a
                                    href={toast.url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="bg-[#00ff87] text-black px-3 py-1 rounded-lg text-[11px] font-bold"
                                >
                                    Open WhatsApp ↗
                                </a>
                            )}
                            <button onClick={() => setToast(null)} className="text-zinc-400 hover:text-white cursor-pointer">
                                ✕
                            </button>
                        </div>
                    </div>
                )}

                {/* Navigation Tabs */}
                <div className="flex items-center gap-2 flex-wrap bg-[#141518] border border-zinc-800/80 p-1.5 rounded-2xl w-fit">
                    <button
                        onClick={() => setActiveTab("roster")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                            activeTab === "roster"
                                ? "bg-[#00ff87] text-black shadow"
                                : "text-zinc-400 hover:text-white"
                        }`}
                    >
                        <Users className="w-4 h-4" />
                        <span>Mere Members ({members.length})</span>
                    </button>
                    <button
                        onClick={() => setActiveTab("diet")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                            activeTab === "diet"
                                ? "bg-[#00ff87] text-black shadow"
                                : "text-zinc-400 hover:text-white"
                        }`}
                    >
                        <Utensils className="w-4 h-4" />
                        <span>Diet Plan Builder</span>
                    </button>
                    <button
                        onClick={() => setActiveTab("workout")}
                        className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
                            activeTab === "workout"
                                ? "bg-[#00ff87] text-black shadow"
                                : "text-zinc-400 hover:text-white"
                        }`}
                    >
                        <Dumbbell className="w-4 h-4" />
                        <span>Workout Plan Builder</span>
                    </button>
                </div>

                {/* ========================================================= */}
                {/* TAB 1: MERE MEMBERS (CLIENT ROSTER & WEEKLY ATTENDANCE)   */}
                {/* ========================================================= */}
                {activeTab === "roster" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {members.map((m) => {
                            const ten = m.phone.replace(/[^0-9]/g, "").slice(-10);
                            const memberLogs = attendance.filter(
                                (a) => a.memberPhone.replace(/[^0-9]/g, "").slice(-10) === ten
                            );

                            return (
                                <div
                                    key={m.id}
                                    className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-5 space-y-4 shadow-lg"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <h3 className="text-base font-extrabold text-white">{m.name}</h3>
                                                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#00ff87]/10 text-[#00ff87] border border-[#00ff87]/20">
                                                    {m.assignedTrainer || "Coach Vikram"}
                                                </span>
                                            </div>
                                            <p className="text-xs font-mono text-zinc-400 mt-0.5">
                                                +{m.phone} • {m.fitnessGoal || "General Strength"}
                                            </p>
                                        </div>

                                        <div className="flex items-center gap-1 text-xs font-mono font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2.5 py-1 rounded-full">
                                            <Flame className="w-3.5 h-3.5" />
                                            <span>{m.streakDays}d</span>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                                        <div className="bg-[#181a20] border border-zinc-800 rounded-xl p-2.5">
                                            <span className="text-[10px] text-zinc-500 uppercase font-bold block">
                                                Target Weight
                                            </span>
                                            <span className="font-mono font-bold text-white">
                                                {m.targetWeightKg ? `${m.targetWeightKg} kg` : "70 kg (Default)"}
                                            </span>
                                        </div>
                                        <div className="bg-[#181a20] border border-zinc-800 rounded-xl p-2.5">
                                            <span className="text-[10px] text-zinc-500 uppercase font-bold block">
                                                Plan &amp; Status
                                            </span>
                                            <span className="font-mono font-bold text-zinc-200">
                                                {m.status} • {m.plan}
                                            </span>
                                        </div>
                                    </div>

                                    {/* 7-Day Weekly Attendance Dots */}
                                    <div className="bg-[#181a20] border border-zinc-800/80 rounded-xl p-3 space-y-2">
                                        <span className="text-[10px] text-zinc-400 uppercase font-bold tracking-wider block">
                                            This Week&apos;s Attendance (M – S)
                                        </span>
                                        <div className="grid grid-cols-7 gap-1.5 text-center">
                                            {weekDays.map((wd) => {
                                                const hit = memberLogs.some((l) => l.date === wd.date);
                                                return (
                                                    <div key={wd.date} className="flex flex-col items-center gap-1">
                                                        <span className="text-[9px] font-mono text-zinc-500">{wd.label}</span>
                                                        <span
                                                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black ${
                                                                hit
                                                                    ? "bg-[#00ff87] text-black"
                                                                    : "bg-zinc-900 border border-zinc-700 text-zinc-600"
                                                            }`}
                                                        >
                                                            {hit ? "✓" : "•"}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 pt-1">
                                        <button
                                            onClick={() => {
                                                setSelectedPhone(m.phone);
                                                setActiveTab("diet");
                                            }}
                                            className="flex-1 py-2 px-3 rounded-xl bg-[#1b1c20] hover:bg-[#00ff87] hover:text-black text-zinc-200 border border-zinc-800 text-xs font-bold transition-all cursor-pointer"
                                        >
                                            🥗 Assign Diet
                                        </button>
                                        <button
                                            onClick={() => {
                                                setSelectedPhone(m.phone);
                                                setActiveTab("workout");
                                            }}
                                            className="flex-1 py-2 px-3 rounded-xl bg-[#1b1c20] hover:bg-[#00ff87] hover:text-black text-zinc-200 border border-zinc-800 text-xs font-bold transition-all cursor-pointer"
                                        >
                                            🏋️ Assign Workout
                                        </button>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {/* ========================================================= */}
                {/* TAB 2: DIET PLAN BUILDER                                  */}
                {/* ========================================================= */}
                {activeTab === "diet" && (
                    <form onSubmit={handleSaveDiet} className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-6 space-y-6 shadow-xl">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-zinc-800 pb-4">
                            <div className="space-y-1 flex-1">
                                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                    Select Athlete
                                </label>
                                <select
                                    value={selectedPhone}
                                    onChange={(e) => setSelectedPhone(e.target.value)}
                                    className="w-full sm:w-80 bg-[#181a20] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-xs text-white font-semibold focus:outline-none focus:border-[#00ff87]"
                                >
                                    {members.map((m) => (
                                        <option key={m.id} value={m.phone}>
                                            {m.name} (+{m.phone})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {/* Indian Gym Presets */}
                            <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-bold uppercase text-zinc-500">Quick Presets:</span>
                                <button
                                    type="button"
                                    onClick={() => applyDietPreset(FAT_LOSS_PRESET)}
                                    className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-bold cursor-pointer"
                                >
                                    🔥 Fat Loss (1,800 kcal)
                                </button>
                                <button
                                    type="button"
                                    onClick={() => applyDietPreset(MUSCLE_GAIN_PRESET)}
                                    className="px-3 py-1.5 rounded-xl bg-[#00ff87]/10 hover:bg-[#00ff87]/20 text-[#00ff87] border border-[#00ff87]/30 text-xs font-bold cursor-pointer"
                                >
                                    💪 Muscle Gain (2,600 kcal)
                                </button>
                            </div>
                        </div>

                        {/* Macro Targets */}
                        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                            <div className="col-span-2 sm:col-span-1">
                                <label className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Goal</label>
                                <input
                                    type="text"
                                    value={dietGoal}
                                    onChange={(e) => setDietGoal(e.target.value)}
                                    className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-[#00ff87]"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Calories (kcal)</label>
                                <input
                                    type="number"
                                    value={calories}
                                    onChange={(e) => setCalories(Number(e.target.value))}
                                    className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-[#00ff87] font-mono font-bold focus:outline-none focus:border-[#00ff87]"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Protein (g)</label>
                                <input
                                    type="number"
                                    value={proteinG}
                                    onChange={(e) => setProteinG(Number(e.target.value))}
                                    className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono font-bold focus:outline-none focus:border-[#00ff87]"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Carbs (g)</label>
                                <input
                                    type="number"
                                    value={carbsG}
                                    onChange={(e) => setCarbsG(Number(e.target.value))}
                                    className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono font-bold focus:outline-none focus:border-[#00ff87]"
                                />
                            </div>
                            <div>
                                <label className="text-[10px] text-zinc-400 font-bold uppercase block mb-1">Fat (g)</label>
                                <input
                                    type="number"
                                    value={fatG}
                                    onChange={(e) => setFatG(Number(e.target.value))}
                                    className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono font-bold focus:outline-none focus:border-[#00ff87]"
                                />
                            </div>
                        </div>

                        {/* 4 Meals Editor */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {meals.map((meal, idx) => (
                                <div key={meal.slot} className="bg-[#181a20] border border-zinc-800 rounded-2xl p-4 space-y-3 text-xs">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-extrabold uppercase tracking-wider text-[#00ff87]">
                                            {meal.slot}
                                        </span>
                                        <div className="flex items-center gap-2 font-mono text-[11px]">
                                            <input
                                                type="number"
                                                value={meal.calories}
                                                onChange={(e) => {
                                                    const copy = [...meals];
                                                    copy[idx] = { ...meal, calories: Number(e.target.value) };
                                                    setMeals(copy);
                                                }}
                                                className="w-16 bg-[#121316] border border-zinc-700 rounded px-2 py-0.5 text-white text-right"
                                            />
                                            <span className="text-zinc-500">kcal</span>
                                            <input
                                                type="number"
                                                value={meal.proteinG}
                                                onChange={(e) => {
                                                    const copy = [...meals];
                                                    copy[idx] = { ...meal, proteinG: Number(e.target.value) };
                                                    setMeals(copy);
                                                }}
                                                className="w-12 bg-[#121316] border border-zinc-700 rounded px-2 py-0.5 text-[#00ff87] text-right"
                                            />
                                            <span className="text-zinc-500">g P</span>
                                        </div>
                                    </div>

                                    <input
                                        type="text"
                                        value={meal.title}
                                        onChange={(e) => {
                                            const copy = [...meals];
                                            copy[idx] = { ...meal, title: e.target.value };
                                            setMeals(copy);
                                        }}
                                        placeholder="Meal title..."
                                        className="w-full bg-[#121316] border border-zinc-800 rounded-lg px-3 py-1.5 text-white font-semibold"
                                    />

                                    <textarea
                                        rows={2}
                                        value={meal.items}
                                        onChange={(e) => {
                                            const copy = [...meals];
                                            copy[idx] = { ...meal, items: e.target.value };
                                            setMeals(copy);
                                        }}
                                        placeholder="Food items & portions..."
                                        className="w-full bg-[#121316] border border-zinc-800 rounded-lg px-3 py-2 text-zinc-300 resize-none"
                                    />
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2 border-t border-zinc-800">
                            <button
                                type="button"
                                onClick={handleSendDietWhatsApp}
                                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#181a20] hover:bg-zinc-800 text-[#00ff87] border border-[#00ff87]/30 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>Member ko WhatsApp pe Bhejo</span>
                            </button>
                            <button
                                type="submit"
                                disabled={isSavingDiet}
                                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#00ff87] hover:bg-[#00e57a] text-black font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Check className="w-4 h-4" />
                                <span>{isSavingDiet ? "Saving..." : "Save Diet Plan to Portal"}</span>
                            </button>
                        </div>
                    </form>
                )}

                {/* ========================================================= */}
                {/* TAB 3: WORKOUT PLAN BUILDER                               */}
                {/* ========================================================= */}
                {activeTab === "workout" && (
                    <form onSubmit={handleSaveWorkout} className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-6 space-y-6 shadow-xl">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-b border-zinc-800 pb-4 text-xs">
                            <div>
                                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                                    Select Athlete
                                </label>
                                <select
                                    value={selectedPhone}
                                    onChange={(e) => setSelectedPhone(e.target.value)}
                                    className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white font-semibold focus:outline-none focus:border-[#00ff87]"
                                >
                                    {members.map((m) => (
                                        <option key={m.id} value={m.phone}>
                                            {m.name} (+{m.phone})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block mb-1">
                                    Daily Workout Session Title
                                </label>
                                <input
                                    type="text"
                                    required
                                    value={workoutTitle}
                                    onChange={(e) => setWorkoutTitle(e.target.value)}
                                    placeholder="e.g. Chest + Triceps Hypertrophy"
                                    className="w-full bg-[#181a20] border border-zinc-800 rounded-xl px-3.5 py-2.5 text-white font-semibold focus:outline-none focus:border-[#00ff87]"
                                />
                            </div>
                        </div>

                        {/* Quick-Add Exercise Pills */}
                        <div className="space-y-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 block">
                                Quick-Add Movements
                            </span>
                            <div className="flex flex-wrap gap-1.5">
                                {QUICK_EXERCISES.map((exName) => (
                                    <button
                                        key={exName}
                                        type="button"
                                        onClick={() => handleAddExercise(exName)}
                                        className="px-2.5 py-1 rounded-lg bg-[#181a20] hover:bg-[#00ff87]/15 text-zinc-300 hover:text-[#00ff87] border border-zinc-800 text-[11px] font-semibold transition-all cursor-pointer"
                                    >
                                        + {exName}
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Custom Exercise Adder */}
                        <div className="flex flex-col sm:flex-row gap-2 text-xs">
                            <input
                                type="text"
                                placeholder="Custom exercise name..."
                                value={newExName}
                                onChange={(e) => setNewExName(e.target.value)}
                                className="flex-1 bg-[#181a20] border border-zinc-800 rounded-xl px-3.5 py-2 text-white"
                            />
                            <input
                                type="number"
                                min={1}
                                max={10}
                                value={newExSets}
                                onChange={(e) => setNewExSets(Number(e.target.value))}
                                className="w-20 bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono"
                                title="Sets"
                            />
                            <input
                                type="text"
                                value={newExReps}
                                onChange={(e) => setNewExReps(e.target.value)}
                                placeholder="10-12 reps"
                                className="w-28 bg-[#181a20] border border-zinc-800 rounded-xl px-3 py-2 text-white font-mono"
                                title="Reps"
                            />
                            <button
                                type="button"
                                onClick={() => handleAddExercise()}
                                className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold flex items-center justify-center gap-1 cursor-pointer"
                            >
                                <Plus className="w-3.5 h-3.5" /> Add
                            </button>
                        </div>

                        {/* Assigned Exercises List */}
                        <div className="space-y-2.5">
                            {exercises.map((ex, idx) => (
                                <div
                                    key={ex.id}
                                    className="bg-[#181a20] border border-zinc-800 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                                >
                                    <div className="flex items-center gap-3 flex-1">
                                        <span className="text-[10px] font-mono font-bold text-[#00ff87] bg-[#00ff87]/10 px-2 py-0.5 rounded">
                                            0{idx + 1}
                                        </span>
                                        <input
                                            type="text"
                                            value={ex.name}
                                            onChange={(e) => {
                                                const copy = [...exercises];
                                                copy[idx] = { ...ex, name: e.target.value };
                                                setExercises(copy);
                                            }}
                                            className="flex-1 bg-transparent text-white font-bold focus:outline-none"
                                        />
                                    </div>

                                    <div className="flex items-center gap-2 font-mono">
                                        <input
                                            type="number"
                                            min={1}
                                            value={ex.sets}
                                            onChange={(e) => {
                                                const copy = [...exercises];
                                                copy[idx] = { ...ex, sets: Number(e.target.value) };
                                                setExercises(copy);
                                            }}
                                            className="w-14 bg-[#121316] border border-zinc-700 rounded px-2 py-1 text-white text-center"
                                        />
                                        <span className="text-zinc-500">sets ×</span>
                                        <input
                                            type="text"
                                            value={ex.reps}
                                            onChange={(e) => {
                                                const copy = [...exercises];
                                                copy[idx] = { ...ex, reps: e.target.value };
                                                setExercises(copy);
                                            }}
                                            className="w-24 bg-[#121316] border border-zinc-700 rounded px-2 py-1 text-[#00ff87] text-center"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => setExercises((prev) => prev.filter((item) => item.id !== ex.id))}
                                            className="p-1.5 rounded-lg bg-zinc-900 hover:bg-red-500/20 text-zinc-500 hover:text-red-400 cursor-pointer"
                                        >
                                            <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2 border-t border-zinc-800">
                            <button
                                type="button"
                                onClick={handleSendWorkoutWhatsApp}
                                className="w-full sm:w-auto px-5 py-3 rounded-xl bg-[#181a20] hover:bg-zinc-800 text-[#00ff87] border border-[#00ff87]/30 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Send className="w-3.5 h-3.5" />
                                <span>Share Workout on WhatsApp</span>
                            </button>
                            <button
                                type="submit"
                                disabled={isSavingWorkout}
                                className="w-full sm:w-auto px-6 py-3 rounded-xl bg-[#00ff87] hover:bg-[#00e57a] text-black font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Check className="w-4 h-4" />
                                <span>{isSavingWorkout ? "Assigning..." : "Save Assigned Workout"}</span>
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
