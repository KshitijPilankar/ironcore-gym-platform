"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { Utensils, Flame, MessageCircle, Target, ArrowLeft } from "lucide-react";
import { currentGym } from "@/gymConfig";

interface DietMeal {
    slot: "Breakfast" | "Lunch" | "Snack" | "Dinner";
    title: string;
    items: string;
    calories: number;
    proteinG: number;
}

interface DietPlanData {
    id: string;
    memberPhone: string;
    memberName: string;
    goal: string;
    calories: number;
    proteinG: number;
    carbsG: number;
    fatG: number;
    meals: DietMeal[];
}

export default function MemberDietPage() {
    const [isMounted, setIsMounted] = useState(false);
    const [dietPlan, setDietPlan] = useState<DietPlanData | null>(null);
    const [memberName, setMemberName] = useState("Athlete");

    useEffect(() => {
        setIsMounted(true);
        let phone = "919004884885";
        try {
            const stored = localStorage.getItem("ironcore_active_member");
            if (stored) {
                const parsed = JSON.parse(stored);
                if (parsed?.phone) phone = parsed.phone;
                if (parsed?.name) setMemberName(parsed.name);
            }
        } catch {
            // fallback
        }

        fetch(`/api/diet?phone=${encodeURIComponent(phone)}`)
            .then((r) => r.json())
            .then((data) => {
                if (data?.dietPlan) {
                    setDietPlan(data.dietPlan);
                }
            })
            .catch(() => {});
    }, []);

    if (!isMounted) return null;

    const totalMacroGrams = dietPlan
        ? Math.max(1, dietPlan.proteinG + dietPlan.carbsG + dietPlan.fatG)
        : 1;

    const waCoachUrl = `https://wa.me/${currentGym.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
        `Hi Coach, this is ${memberName}. Can we review or adjust my current diet & macro targets?`
    )}`;

    return (
        <div className="p-4 sm:p-6 lg:p-10 max-w-5xl mx-auto space-y-8">
            {/* Header */}
            <div className="border-b border-zinc-800 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <span className="text-[10px] font-bold tracking-widest text-[#00ff87] uppercase font-mono">
                        NUTRITION &amp; MACRO ENGINE
                    </span>
                    <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight mt-0.5 flex items-center gap-2">
                        <Utensils className="w-7 h-7 text-[#00ff87]" />
                        <span>My Diet &amp; Macros</span>
                    </h1>
                    <p className="text-xs text-zinc-400 mt-1">
                        Personalized daily calorie targets and 4-meal chart assigned by your IronCore trainer.
                    </p>
                </div>

                <div className="flex items-center gap-2">
                    <a
                        href={waCoachUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-black bg-[#00ff87] hover:bg-[#00e57a] px-3.5 py-2 rounded-xl transition-all flex items-center gap-1.5"
                    >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Ask Coach</span>
                    </a>
                    <Link
                        href="/portal"
                        className="text-xs font-semibold text-zinc-400 hover:text-white bg-[#181a20] border border-zinc-800 px-3.5 py-2 rounded-xl transition-all flex items-center gap-1"
                    >
                        <ArrowLeft className="w-3.5 h-3.5" /> Hub
                    </Link>
                </div>
            </div>

            {!dietPlan ? (
                <div className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-10 text-center space-y-3">
                    <Utensils className="w-10 h-10 text-zinc-600 mx-auto" />
                    <h2 className="text-base font-bold text-white">No Custom Diet Plan Assigned Yet</h2>
                    <p className="text-xs text-zinc-400 max-w-md mx-auto">
                        Ask your IronCore coach to assign your personalized Fat Loss or Muscle Gain macro plan from the Trainer Portal.
                    </p>
                </div>
            ) : (
                <>
                    {/* Daily Calories & Macro Distribution */}
                    <div className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-6 space-y-6 shadow-xl">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <span className="text-[10px] font-mono uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                                    <Target className="w-3.5 h-3.5 text-[#00ff87]" />
                                    Goal: <strong className="text-white">{dietPlan.goal}</strong>
                                </span>
                                <div className="text-3xl sm:text-4xl font-black text-white font-mono mt-1 flex items-baseline gap-2">
                                    <span>{dietPlan.calories.toLocaleString("en-IN")}</span>
                                    <span className="text-sm font-normal text-[#00ff87]">kcal / day</span>
                                </div>
                            </div>

                            <div className="bg-[#181a20] border border-zinc-800 rounded-xl px-4 py-2.5 flex items-center gap-2 self-start sm:self-auto">
                                <Flame className="w-4 h-4 text-amber-400" />
                                <span className="text-xs font-mono text-zinc-300">
                                    4 Structured Meals • High-Protein
                                </span>
                            </div>
                        </div>

                        {/* Macro Progress Bars */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-zinc-800/80">
                            <div className="bg-[#181a20] border border-zinc-800 rounded-xl p-4 space-y-2">
                                <div className="flex justify-between text-xs font-mono">
                                    <span className="text-zinc-400 font-bold uppercase">Protein</span>
                                    <span className="text-[#00ff87] font-black">{dietPlan.proteinG}g</span>
                                </div>
                                <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-[#00ff87] rounded-full"
                                        style={{ width: `${Math.round((dietPlan.proteinG / totalMacroGrams) * 100)}%` }}
                                    />
                                </div>
                            </div>

                            <div className="bg-[#181a20] border border-zinc-800 rounded-xl p-4 space-y-2">
                                <div className="flex justify-between text-xs font-mono">
                                    <span className="text-zinc-400 font-bold uppercase">Carbs</span>
                                    <span className="text-sky-400 font-black">{dietPlan.carbsG}g</span>
                                </div>
                                <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-sky-400 rounded-full"
                                        style={{ width: `${Math.round((dietPlan.carbsG / totalMacroGrams) * 100)}%` }}
                                    />
                                </div>
                            </div>

                            <div className="bg-[#181a20] border border-zinc-800 rounded-xl p-4 space-y-2">
                                <div className="flex justify-between text-xs font-mono">
                                    <span className="text-zinc-400 font-bold uppercase">Fats</span>
                                    <span className="text-amber-400 font-black">{dietPlan.fatG}g</span>
                                </div>
                                <div className="w-full h-2 bg-zinc-900 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-amber-400 rounded-full"
                                        style={{ width: `${Math.round((dietPlan.fatG / totalMacroGrams) * 100)}%` }}
                                    />
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* 4-Meal Breakdown */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {dietPlan.meals.map((meal, idx) => (
                            <div
                                key={meal.slot || idx}
                                className="bg-[#141518] border border-zinc-800/80 rounded-2xl p-5 space-y-3 shadow-lg"
                            >
                                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5">
                                    <div>
                                        <span className="text-[10px] font-mono font-bold uppercase tracking-widest text-[#00ff87] block">
                                            {meal.slot}
                                        </span>
                                        <h3 className="text-sm font-extrabold text-white mt-0.5">{meal.title}</h3>
                                    </div>
                                    <div className="text-right font-mono">
                                        <span className="text-xs font-bold text-white block">{meal.calories} kcal</span>
                                        <span className="text-[10px] text-[#00ff87] font-bold">{meal.proteinG}g Protein</span>
                                    </div>
                                </div>

                                <p className="text-xs text-zinc-300 leading-relaxed">{meal.items}</p>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
