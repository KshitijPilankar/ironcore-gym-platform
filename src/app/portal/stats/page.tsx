"use client";

import React, { useState } from "react";
import Link from "next/link";
import bodyPathsData from "@/lib/body-paths.js";

const INERT_PARTS = [
    "head",
    "hair",
    "neck",
    "hands",
    "feet",
    "knees",
    "ankles",
];

const MUSCLE_GROUPS = [
    "chest",
    "upper-back",
    "deltoids",
    "trapezius",
    "biceps",
    "triceps",
    "forearm",
    "abs",
    "obliques",
    "lower-back",
    "gluteal",
    "quadriceps",
    "hamstring",
    "calves",
    "adductors",
    "tibialis",
];

const MUSCLE_META: Record<
    string,
    { label: string; category: "Upper Body" | "Core" | "Lower Body" | "Arms"; anterior: boolean }
> = {
    chest: { label: "Chest / Pectorals", category: "Upper Body", anterior: true },
    "upper-back": { label: "Lats & Upper Back", category: "Upper Body", anterior: false },
    deltoids: { label: "Deltoids / Shoulders", category: "Upper Body", anterior: true },
    trapezius: { label: "Trapezius / Traps", category: "Upper Body", anterior: false },
    biceps: { label: "Biceps", category: "Arms", anterior: true },
    triceps: { label: "Triceps", category: "Arms", anterior: false },
    forearm: { label: "Forearms", category: "Arms", anterior: true },
    abs: { label: "Abs & Core", category: "Core", anterior: true },
    obliques: { label: "Obliques", category: "Core", anterior: true },
    "lower-back": { label: "Lower Back", category: "Core", anterior: false },
    gluteal: { label: "Glutes", category: "Lower Body", anterior: false },
    quadriceps: { label: "Quadriceps", category: "Lower Body", anterior: true },
    hamstring: { label: "Hamstrings", category: "Lower Body", anterior: false },
    calves: { label: "Calves", category: "Lower Body", anterior: false },
    adductors: { label: "Adductors / Inner Thigh", category: "Lower Body", anterior: true },
    tibialis: { label: "Tibialis / Shins", category: "Lower Body", anterior: true },
};

const RECOMMENDED_EXERCISES: Record<string, string[]> = {
    chest: ["Bench Press", "Incline Dumbbell Press", "Chest Dips"],
    "upper-back": ["Barbell Rows", "Pull-Ups", "Lat Pulldown"],
    deltoids: ["Overhead Press", "Lateral Raises", "Face Pulls"],
    trapezius: ["Barbell Shrugs", "Rack Pulls", "Farmer's Walks"],
    biceps: ["Barbell Curls", "Hammer Curls", "Incline Dumbbell Curls"],
    triceps: ["Skull Crushers", "Rope Pushdowns", "Close-Grip Bench Press"],
    forearm: ["Wrist Curls", "Dead Hangs", "Reverse Curls"],
    abs: ["Hanging Leg Raises", "Cable Crunches", "Ab Wheel Rollouts"],
    obliques: ["Side Planks", "Russian Twists", "Cable Woodchoppers"],
    "lower-back": ["Hyperextensions", "Good Mornings", "RDLs"],
    gluteal: ["Barbell Hip Thrust", "Bulgarian Split Squats", "Romanian Deadlift"],
    quadriceps: ["Barbell Back Squat", "Leg Press", "Walking Lunges"],
    hamstring: ["Lying Leg Curls", "Stiff-Legged Deadlift", "Nordic Curls"],
    calves: ["Standing Calf Raises", "Seated Calf Raises"],
    adductors: ["Cable Adductions", "Copenhagen Planks"],
    tibialis: ["Tibialis Raises", "Heel Walks"],
};

const DEFAULT_VOLUME: Record<string, number> = {
    chest: 14,
    "upper-back": 16,
    deltoids: 12,
    trapezius: 8,
    biceps: 10,
    triceps: 11,
    forearm: 6,
    abs: 8,
    obliques: 6,
    "lower-back": 8,
    gluteal: 12,
    quadriceps: 18,
    hamstring: 12,
    calves: 6,
    adductors: 6,
    tibialis: 4,
};

const TARGET_VOLUME: Record<string, number> = {
    chest: 16,
    "upper-back": 18,
    deltoids: 14,
    trapezius: 10,
    biceps: 12,
    triceps: 12,
    forearm: 8,
    abs: 10,
    obliques: 8,
    "lower-back": 10,
    gluteal: 14,
    quadriceps: 18,
    hamstring: 14,
    calves: 10,
    adductors: 8,
    tibialis: 6,
};

export default function MuscleHeatmapPage() {
    const [selectedMuscle, setSelectedMuscle] = useState<string>("abs");
    const [viewMode, setViewMode] = useState<"front" | "back">("front");
    const [gender, setGender] = useState<"male" | "female">("male");
    const [filterCategory, setFilterCategory] = useState<string>("All");

    const totalWeeklySets = Object.values(DEFAULT_VOLUME).reduce(
        (acc, curr) => acc + curr,
        0
    );

    // 5-Tier High Contrast Heatmap Color Scale
    const getHeatColor = (slug: string) => {
        const sets = DEFAULT_VOLUME[slug] || 0;
        const target = TARGET_VOLUME[slug] || 12;
        const ratio = sets / target;

        if (sets === 0) return "#e5e7eb"; // Neutral (Untrained)
        if (ratio < 0.45) return "#bfdbfe"; // Level 1
        if (ratio < 0.70) return "#93c5fd"; // Level 2
        if (ratio < 0.90) return "#60a5fa"; // Level 3
        return "#2563eb"; // Level 4: Peak
    };

    const getHeatBorderColor = (slug: string) => {
        const isSelected = selectedMuscle === slug;
        if (isSelected) return "#111827";
        return "#ffffff";
    };

    // Safe Geometry Access
    const genderModel = (bodyPathsData as any)[gender] || (bodyPathsData as any).male;
    const currentView = viewMode === "front" ? genderModel.front : genderModel.back;

    const currentMeta = MUSCLE_META[selectedMuscle] || {
        label: selectedMuscle,
        category: "Upper Body",
        anterior: true,
    };

    const currentSets = DEFAULT_VOLUME[selectedMuscle] || 0;
    const currentTarget = TARGET_VOLUME[selectedMuscle] || 12;
    const completionPercentage = Math.round((currentSets / currentTarget) * 100);

    const autoAlignView = () => {
        if (currentMeta.anterior && viewMode !== "front") {
            setViewMode("front");
        } else if (!currentMeta.anterior && viewMode !== "back") {
            setViewMode("back");
        }
    };

    const filteredSlugs = MUSCLE_GROUPS.filter((slug) => {
        if (filterCategory === "All") return true;
        return MUSCLE_META[slug]?.category === filterCategory;
    });

    return (
        <div className="min-h-screen bg-surface-subtle text-ink pt-8 sm:pt-10 pb-28 px-4 sm:px-8 font-sans">
            <div className="max-w-6xl mx-auto space-y-6">
                {/* Navigation & Header with Clear Spacing */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
                    <div>
                        <Link
                            href="/portal"
                            className="text-xs text-ink-muted hover:text-ink transition-colors flex items-center gap-1.5 mb-2"
                        >
                            ← Back to Athlete Hub
                        </Link>
                        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                            ANATOMICAL{" "}
                            <span className="text-primary-ink">VOLUME HEATMAP</span>
                        </h1>
                        <p className="text-xs text-ink-muted mt-1">
                            High-precision vector silhouette powered by openGym geometry. Inspect training volume load, target sets, and structural balance in real time.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="bg-surface border border-line rounded-xl px-4 py-2.5 text-right shadow-sm">
                            <span className="text-[10px] text-ink-muted uppercase font-bold tracking-wider block">
                                Total Volume
                            </span>
                            <span className="text-xl font-semibold text-primary-ink font-mono">
                                {totalWeeklySets} Sets
                            </span>
                        </div>
                    </div>
                </div>

                {/* Main Grid: Body Model + Dynamic Inspector */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    {/* Left Column: Authentic Vector Silhouette */}
                    <div className="lg:col-span-5 bg-surface border border-line rounded-2xl p-5 flex flex-col items-center space-y-5 shadow-xl">
                        {/* Perspective & Gender Toggle Controls */}
                        <div className="flex items-center justify-between w-full gap-2">
                            <div className="flex items-center bg-surface p-1 rounded-xl border border-line flex-1">
                                <button
                                    onClick={() => setViewMode("front")}
                                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${viewMode === "front"
                                            ? "bg-primary text-white shadow-md"
                                            : "text-ink-muted hover:text-ink"
                                        }`}
                                >
                                    Front View
                                </button>
                                <button
                                    onClick={() => setViewMode("back")}
                                    className={`flex-1 py-1.5 text-xs font-bold rounded-lg transition-all ${viewMode === "back"
                                            ? "bg-primary text-white shadow-md"
                                            : "text-ink-muted hover:text-ink"
                                        }`}
                                >
                                    Back View
                                </button>
                            </div>

                            <div className="flex items-center bg-surface p-1 rounded-xl border border-line">
                                <button
                                    onClick={() => setGender("male")}
                                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${gender === "male"
                                            ? "bg-line text-ink"
                                            : "text-ink-muted hover:text-ink"
                                        }`}
                                >
                                    Male
                                </button>
                                <button
                                    onClick={() => setGender("female")}
                                    className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${gender === "female"
                                            ? "bg-line text-ink"
                                            : "text-ink-muted hover:text-ink"
                                        }`}
                                >
                                    Female
                                </button>
                            </div>
                        </div>

                        {/* SVG Canvas with Grid Background */}
                        <div className="relative w-full max-w-[320px] h-[480px] bg-surface-subtle rounded-2xl border border-line flex flex-col items-center justify-center p-3 overflow-hidden shadow-inner">
                            <div className="absolute inset-0 bg-[radial-gradient(#d1d5db_1px,transparent_1px)] [background-size:16px_16px] opacity-20" />

                            <svg
                                viewBox={currentView.vb}
                                className="w-full h-full drop-shadow-[0_4px_12px_rgba(17,24,39,0.08)] cursor-pointer select-none z-10"
                            >
                                {/* 1. Inert Silhouette Bones/Head/Hands/Feet */}
                                {INERT_PARTS.map((part) =>
                                    (currentView.p[part] || []).map((d: string, idx: number) => (
                                        <path
                                            key={`inert-${part}-${idx}`}
                                            d={d}
                                            fill="#e5e7eb"
                                            stroke="#ffffff"
                                            strokeWidth={2}
                                            className="pointer-events-none"
                                        />
                                    ))
                                )}

                                {/* 2. Active Anatomical Muscles with Click & Shading */}
                                {MUSCLE_GROUPS.map((slug) => {
                                    const paths = currentView.p[slug] || [];
                                    const isSelected = selectedMuscle === slug;
                                    return paths.map((d: string, idx: number) => (
                                        <path
                                            key={`muscle-${slug}-${idx}`}
                                            d={d}
                                            fill={getHeatColor(slug)}
                                            stroke={getHeatBorderColor(slug)}
                                            strokeWidth={isSelected ? 5.5 : 2}
                                            className="cursor-pointer transition-all duration-200 hover:brightness-125"
                                            onClick={() => setSelectedMuscle(slug)}
                                        >
                                            <title>{`${MUSCLE_META[slug]?.label || slug}: ${DEFAULT_VOLUME[slug] || 0} sets`}</title>
                                        </path>
                                    ));
                                })}
                            </svg>
                        </div>

                        {/* Heatmap Legend Bar */}
                        <div className="flex items-center justify-between w-full max-w-[280px] text-[10px] text-ink-muted font-semibold px-2">
                            <span className="uppercase tracking-wider">Training Volume</span>
                            <div className="flex items-center gap-1.5">
                                <span className="text-ink-subtle">Less</span>
                                <span className="w-3 h-3 rounded-sm bg-[#e5e7eb]" title="0 sets" />
                                <span className="w-3 h-3 rounded-sm bg-[#bfdbfe]" title="Low volume" />
                                <span className="w-3 h-3 rounded-sm bg-[#93c5fd]" title="Moderate volume" />
                                <span className="w-3 h-3 rounded-sm bg-[#60a5fa]" title="High volume" />
                                <span className="w-3 h-3 rounded-sm bg-[#2563eb]" title="Peak volume" />
                                <span className="text-primary-ink font-bold">More</span>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Detailed Muscle Inspector & Weekly Volume Roster */}
                    <div className="lg:col-span-7 space-y-6">
                        {/* Focused Muscle Card */}
                        <div className="bg-surface border border-line rounded-2xl p-6 shadow-xl space-y-5">
                            <div className="flex items-center justify-between">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-surface-muted text-ink-muted uppercase tracking-wider">
                                            {currentMeta.category}
                                        </span>
                                        <span
                                            className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ${completionPercentage >= 85
                                                    ? "bg-primary-soft text-primary-ink"
                                                    : "bg-warning-soft text-warning-ink"
                                                }`}
                                        >
                                            {completionPercentage >= 85 ? "Optimal" : "Underworked"}
                                        </span>
                                    </div>
                                    <h3 className="text-2xl font-semibold text-ink mt-1.5">
                                        {currentMeta.label}
                                    </h3>
                                </div>

                                <button
                                    onClick={autoAlignView}
                                    className="bg-surface hover:bg-surface-subtle text-ink-muted border border-line px-3 py-1.5 rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5"
                                    title="Rotate model to best anatomical view"
                                >
                                    Auto-Align View ↺
                                </button>
                            </div>

                            {/* Metric Statistics */}
                            <div className="grid grid-cols-3 gap-3">
                                <div className="bg-surface p-4 rounded-xl border border-line">
                                    <span className="text-[10px] text-ink-muted uppercase font-semibold block">
                                        Weekly Sets
                                    </span>
                                    <span className="text-2xl font-semibold text-primary-ink font-mono mt-1 block">
                                        {currentSets}{" "}
                                        <span className="text-xs font-normal text-ink-subtle">sets</span>
                                    </span>
                                </div>

                                <div className="bg-surface p-4 rounded-xl border border-line">
                                    <span className="text-[10px] text-ink-muted uppercase font-semibold block">
                                        Target Load
                                    </span>
                                    <span className="text-2xl font-semibold text-ink font-mono mt-1 block">
                                        {currentTarget}{" "}
                                        <span className="text-xs font-normal text-ink-subtle">sets</span>
                                    </span>
                                </div>

                                <div className="bg-surface p-4 rounded-xl border border-line">
                                    <span className="text-[10px] text-ink-muted uppercase font-semibold block">
                                        Completion
                                    </span>
                                    <span className="text-2xl font-semibold text-ink font-mono mt-1 block">
                                        {completionPercentage}%
                                    </span>
                                </div>
                            </div>

                            {/* Progress Load Bar */}
                            <div className="space-y-1.5">
                                <div className="flex justify-between text-xs font-bold text-ink-muted">
                                    <span>Weekly Target Progress</span>
                                    <span className="text-primary-ink font-mono">
                                        {currentSets} / {currentTarget} sets
                                    </span>
                                </div>
                                <div className="w-full bg-surface h-2.5 rounded-full overflow-hidden border border-line">
                                    <div
                                        className="bg-primary h-full rounded-full transition-all duration-500"
                                        style={{
                                            width: `${Math.min(100, completionPercentage)}%`,
                                        }}
                                    />
                                </div>
                            </div>

                            {/* Recommended Exercises Chips */}
                            <div className="space-y-2 pt-2 border-t border-line">
                                <span className="text-[10px] text-ink-muted uppercase font-bold tracking-wider block">
                                    Recommended Exercises
                                </span>
                                <div className="flex flex-wrap gap-2">
                                    {(RECOMMENDED_EXERCISES[selectedMuscle] || ["Compound Movements", "Accessory Sets"]).map((ex, i) => (
                                        <span
                                            key={i}
                                            className="px-2.5 py-1 rounded-md bg-surface text-ink-muted text-xs border border-line hover:border-primary/30 transition-colors cursor-pointer"
                                        >
                                            • {ex}
                                        </span>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Weekly Load List with Custom Sleek Dark Scrollbar */}
                        <div className="bg-surface border border-line rounded-2xl p-6 shadow-xl space-y-4">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <h4 className="text-sm font-bold text-ink flex items-center gap-2">
                                    <span>Weekly Load by Anatomy ({filteredSlugs.length})</span>
                                </h4>

                                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                                    {["All", "Upper Body", "Core", "Lower Body", "Arms"].map((cat) => (
                                        <button
                                            key={cat}
                                            onClick={() => setFilterCategory(cat)}
                                            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all border ${filterCategory === cat
                                                    ? "bg-primary text-white border-primary"
                                                    : "bg-surface text-ink-muted border-line hover:text-ink"
                                                }`}
                                        >
                                            {cat}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Sleek Dark Scrollable Roster */}
                            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-2 [scrollbar-width:thin] [scrollbar-color:#d1d5db_transparent] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-line-strong [&::-webkit-scrollbar-thumb]:rounded-full hover:[&::-webkit-scrollbar-thumb]:bg-ink-subtle">
                                {filteredSlugs.map((slug) => {
                                    const meta = MUSCLE_META[slug];
                                    const sets = DEFAULT_VOLUME[slug] || 0;
                                    const target = TARGET_VOLUME[slug] || 12;
                                    const isSelected = selectedMuscle === slug;
                                    const ratio = Math.round((sets / target) * 100);

                                    return (
                                        <div
                                            key={slug}
                                            onClick={() => {
                                                setSelectedMuscle(slug);
                                                if (meta.anterior && viewMode !== "front") setViewMode("front");
                                                if (!meta.anterior && viewMode !== "back") setViewMode("back");
                                            }}
                                            className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${isSelected
                                                    ? "bg-surface border-primary/60 shadow-md"
                                                    : "bg-surface border-line hover:bg-surface-subtle hover:border-line-strong"
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <span
                                                    className="w-2.5 h-2.5 rounded-full"
                                                    style={{ backgroundColor: getHeatColor(slug) }}
                                                />
                                                <div>
                                                    <span className="text-xs font-bold text-ink block">
                                                        {meta?.label || slug}
                                                    </span>
                                                    <span className="text-[10px] text-ink-subtle font-mono">
                                                        {sets} / {target} sets • {ratio}%
                                                    </span>
                                                </div>
                                            </div>

                                            <div className="flex items-center gap-3">
                                                <div className="w-24 bg-surface-muted h-1.5 rounded-full overflow-hidden hidden sm:block">
                                                    <div
                                                        className="bg-primary h-full rounded-full transition-all"
                                                        style={{ width: `${Math.min(100, ratio)}%` }}
                                                    />
                                                </div>
                                                <span className="text-xs font-mono font-bold text-ink min-w-[32px] text-right">
                                                    {sets}s
                                                </span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
