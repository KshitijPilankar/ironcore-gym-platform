"use client";

import React, { useState } from "react";
import { Dumbbell, Flame, Trophy, Smartphone, ArrowRight, CheckCircle2, MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { currentGym } from "../gymConfig";
import RazorpayPaymentBtn from "../components/RazorpayPaymentBtn";

export default function GymHomePage() {
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [claimed, setClaimed] = useState(false);
  const [selectedTierId, setSelectedTierId] = useState<"1m" | "3m" | "12m">("1m");

  const activeTier =
    currentGym.durationTiers.find((t) => t.id === selectedTierId) || currentGym.durationTiers[0];

  const handleFreePass = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) return;
    setClaimed(true);
  };

  const openWhatsAppConfirmation = () => {
    const passId = `IC-${Math.floor(1000 + Math.random() * 9000)}`;
    const msg = `Hi ${currentGym.shortName}! I have generated my 1-Day VIP Pass.\n\n👤 Name: ${name}\n📱 Phone: ${phone}\n🎟️ Pass ID: ${passId}\n\nPlease confirm my slot!`;
    window.open(`https://wa.me/${currentGym.phone}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  return (
    <div className="min-h-screen bg-surface-subtle text-ink flex flex-col">
      {/* Navbar */}
      <nav className="border-b border-line bg-surface/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-primary p-2 rounded-lg text-white font-semibold">
              <Dumbbell className="w-5 h-5" />
            </div>
            <span className="font-semibold tracking-tight text-lg">
              {currentGym.name}
            </span>
          </div>

          {/* Secure Login Gateways */}
          <div className="flex items-center gap-4">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-semibold text-ink-muted hover:text-ink transition flex items-center gap-1.5 bg-surface border border-line px-3.5 py-1.5 rounded-full hover:border-primary/30"
            >
              <Smartphone className="w-4 h-4 text-primary-ink" /> Member App
            </Link>
            <Link
              href="/admin/login"
              className="text-xs sm:text-sm font-semibold bg-primary hover:bg-primary-hover text-white px-4 py-1.5 rounded-full transition shadow-sm"
            >
              Owner Portal
            </Link>
          </div>
        </div>
      </nav>

      <main className="flex-grow">
        {/* Hero Section */}
        <section className="relative px-6 pt-20 pb-16 max-w-5xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-primary/30 bg-primary-soft text-primary-ink text-xs font-semibold mb-6">
            <Flame className="w-4 h-4" /> {currentGym.tagline}
          </div>

          <h1 className="text-4xl sm:text-6xl font-semibold tracking-tight leading-tight">
            Build Real Muscle. <br />
            <span className="text-primary-ink">
              Powered by Digital Tracking.
            </span>
          </h1>

          <p className="mt-6 text-ink-muted max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">
            Stop guessing in the gym. Every {currentGym.shortName} member gets access to 5,600+ animated exercise guides, automated volume tracking, and monthly streak competitions.
          </p>

          {/* Lead Capture Form */}
          <form onSubmit={handleFreePass} className="mt-10 max-w-md mx-auto flex flex-col sm:flex-row gap-3">
            <input
              type="text"
              placeholder="Your Full Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              className="w-full px-4 py-3 rounded-xl bg-surface border border-line text-sm focus:outline-none focus:border-primary text-ink"
            />
            <input
              type="tel"
              placeholder="WhatsApp Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              required
              className="w-full px-4 py-3 rounded-xl bg-surface border border-line text-sm focus:outline-none focus:border-primary text-ink"
            />
            <button
              type="submit"
              className="whitespace-nowrap px-6 py-3 rounded-xl bg-primary hover:bg-primary-hover text-white font-bold text-sm flex items-center justify-center gap-2 transition shadow-sm"
            >
              Claim Pass <ArrowRight className="w-4 h-4" />
            </button>
          </form>
          <p className="text-xs text-ink-subtle mt-3 flex items-center justify-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-primary-ink" /> Free 1-Day Trial. Instant activation.
          </p>
        </section>

        {/* Claimed Digital Pass Modal */}
        {claimed && (
          <div className="fixed inset-0 bg-ink/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div className="bg-surface border border-primary/30 rounded-2xl p-6 sm:p-8 max-w-sm w-full relative shadow-2xl text-center">
              <button
                onClick={() => setClaimed(false)}
                className="absolute top-4 right-4 text-ink-muted hover:text-ink"
              >
                <X className="w-5 h-5" />
              </button>
              <div className="w-12 h-12 bg-primary-soft text-primary-ink rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-semibold tracking-tight">VIP pass generated</h3>
              <p className="text-ink-muted text-xs mt-1">Show this digital pass at the {currentGym.shortName} reception.</p>

              <div className="my-6 p-4 rounded-xl bg-surface-subtle border border-line text-left">
                <div className="flex justify-between items-center border-b border-line pb-2 mb-2">
                  <span className="text-xs text-ink-muted">Pass Holder</span>
                  <span className="text-xs font-bold text-primary-ink">{name}</span>
                </div>
                <div className="flex justify-between items-center border-b border-line pb-2 mb-2">
                  <span className="text-xs text-ink-muted">Registered Phone</span>
                  <span className="text-xs font-mono">{phone}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-xs text-ink-muted">Validity</span>
                  <span className="text-xs font-bold text-warning-ink">24 Hours Active</span>
                </div>
              </div>

              <button
                onClick={openWhatsAppConfirmation}
                className="w-full py-3 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-semibold uppercase tracking-wider flex items-center justify-center gap-2 transition"
              >
                <MessageCircle className="w-4 h-4" /> Send Pass to WhatsApp
              </button>
            </div>
          </div>
        )}

        {/* App Integration Showcase */}
        <section className="px-6 py-16 border-t border-line bg-surface">
          <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
            <Link
              href="/portal/exercises"
              className="p-6 rounded-2xl bg-surface-subtle border border-line hover:border-primary/30 transition block group"
            >
              <Smartphone className="w-8 h-8 text-primary-ink mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="font-bold text-lg text-ink group-hover:text-primary-ink transition-colors">5,600+ Exercise Engine</h3>
              <p className="text-ink-muted text-xs sm:text-sm mt-2">
                Cannot afford a Personal Trainer? Our official member app guides your form, sets, reps, and plate math live during your workout.
              </p>
            </Link>

            <Link
              href="/portal"
              className="p-6 rounded-2xl bg-surface-subtle border border-line hover:border-primary/30 transition block group"
            >
              <Flame className="w-8 h-8 text-warning-ink mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="font-bold text-lg text-ink group-hover:text-warning-ink transition-colors">Snapchat-Style Streaks</h3>
              <p className="text-ink-muted text-xs sm:text-sm mt-2">
                Log your daily check-in. Maintain your 30-day workout streak on the gym leaderboard and win free supplements every month.
              </p>
            </Link>

            <Link
              href="/portal/stats"
              className="p-6 rounded-2xl bg-surface-subtle border border-line hover:border-primary/30 transition block group"
            >
              <Trophy className="w-8 h-8 text-sky-700 mb-4 group-hover:scale-110 transition-transform" />
              <h3 className="font-bold text-lg text-ink group-hover:text-sky-700 transition-colors">Muscle Balance Map</h3>
              <p className="text-ink-muted text-xs sm:text-sm mt-2">
                Watch your personal 3D muscle heatmap light up as you complete sets. Target weak muscles before injury strikes.
              </p>
            </Link>
          </div>
        </section>

        {/* Pricing Cards */}
        <section className="px-6 py-16 max-w-5xl mx-auto">
          <h2 className="text-3xl font-semibold text-center mb-4 tracking-tight">Membership plans</h2>
          <p className="text-xs text-ink-muted text-center mb-6">
            Select duration below — apply coupon <span className="text-primary-ink font-mono font-bold">IRON10</span> at checkout for 10% OFF!
          </p>

          {/* Duration Tier Selector (1M / 3M / 12M) */}
          <div className="flex items-center justify-center gap-2 mb-10 flex-wrap">
            {currentGym.durationTiers.map((tier) => {
              const active = tier.id === selectedTierId;
              return (
                <button
                  key={tier.id}
                  type="button"
                  onClick={() => setSelectedTierId(tier.id)}
                  className={`relative px-4 py-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer flex items-center gap-2 ${
                    active
                      ? "bg-primary text-white border-primary shadow-sm"
                      : "bg-surface text-ink-muted border-line hover:border-line-strong"
                  }`}
                >
                  <span>{tier.label}</span>
                  <span className={`text-[10px] font-mono ${active ? "text-white/80" : "text-ink-subtle"}`}>
                    ({tier.days}d)
                  </span>
                  {tier.badge && (
                    <span
                      className={`text-[9px] uppercase font-semibold px-1.5 py-0.5 rounded-full ${
                        active ? "bg-white/20 text-white" : "bg-primary-soft text-primary-ink"
                      }`}
                    >
                      {tier.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
            {/* Basic */}
            <div className="p-8 rounded-2xl bg-surface border border-line flex flex-col justify-between">
              <div>
                <span className="text-xs font-bold text-ink-muted uppercase tracking-wider">Standard Gym</span>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold">₹{activeTier.standardPrice.toLocaleString("en-IN")}</span>
                  <span className="text-ink-subtle text-sm">/ {activeTier.label}</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-ink-muted">
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary-ink" /> Full Gym Equipment Access</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary-ink" /> Locker &amp; Shower Facility</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary-ink" /> QR Gate Attendance ({activeTier.days} Days)</li>
                </ul>
              </div>

              {/* Razorpay Integrated Button - Standard Plan */}
              <RazorpayPaymentBtn
                amount={activeTier.standardPrice}
                planName={`Standard Gym Plan (${activeTier.label})`}
                durationDays={activeTier.days}
                buttonText={`Get Started • ₹${activeTier.standardPrice.toLocaleString("en-IN")}`}
                memberPhone={phone}
                memberName={name}
                className="mt-8 w-full py-3 rounded-xl bg-surface-muted hover:bg-line text-sm font-bold transition text-center text-ink disabled:opacity-50 cursor-pointer"
              />
            </div>

            {/* Smart Pass */}
            <div className="p-8 rounded-2xl bg-surface border-2 border-primary relative flex flex-col justify-between shadow-sm">
              <span className="absolute -top-3.5 right-6 px-3 py-1 rounded-full bg-primary text-white text-xs font-semibold uppercase tracking-wider">
                Most Popular
              </span>
              <div>
                <span className="text-xs font-bold text-primary-ink uppercase tracking-wider">Smart Athlete Pass</span>
                <div className="mt-3 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold">₹{activeTier.smartPrice.toLocaleString("en-IN")}</span>
                  <span className="text-ink-subtle text-sm">/ {activeTier.label}</span>
                </div>
                <ul className="mt-6 space-y-3 text-sm text-ink-muted">
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary-ink" /> Everything in Standard Gym</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary-ink" /> Official openGym App Sync</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary-ink" /> 5,600+ Guided Exercise Library</li>
                  <li className="flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-primary-ink" /> Streak Rewards &amp; Monthly Supplements</li>
                </ul>
              </div>

              {/* Razorpay Integrated Button - Smart Athlete Pass */}
              <RazorpayPaymentBtn
                amount={activeTier.smartPrice}
                planName={`Smart Athlete Pass (${activeTier.label})`}
                durationDays={activeTier.days}
                buttonText={`Join Smart Pass • ₹${activeTier.smartPrice.toLocaleString("en-IN")}`}
                memberPhone={phone}
                memberName={name}
                className="mt-8 w-full py-3 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-bold transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
              />
            </div>
          </div>
        </section>
      </main>

      {/* Compliance Footer for Razorpay Verification */}
      <footer className="border-t border-line bg-surface px-6 py-10 mt-12">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <p>© 2026 {currentGym.name}. All rights reserved.</p>
          <div className="flex flex-wrap items-center justify-center gap-6">
            <Link href="/contact" className="hover:text-primary-ink transition">Contact Us</Link>
            <Link href="/terms" className="hover:text-primary-ink transition">Terms & Conditions</Link>
            <Link href="/privacy" className="hover:text-primary-ink transition">Privacy Policy</Link>
            <Link href="/refund" className="hover:text-primary-ink transition">Refund Policy</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}