'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { currentGym } from '@/gymConfig';

interface PaymentProps {
    amount: number;
    planName: string;
    durationDays?: number;
    memberId?: string;
    memberPhone?: string;
    memberName?: string;
    className?: string;
    buttonText?: string;
    onSuccess?: () => void;
}

interface PaymentReceipt {
    paymentId: string;
    orderId?: string;
    planName: string;
    amount: number;
    durationDays: number;
    memberName?: string;
    memberPhone?: string;
    date: string;
    time: string;
}

export default function RazorpayPaymentBtn({
    amount,
    planName,
    durationDays = 30,
    memberId = 'member_direct',
    memberPhone = '',
    memberName = '',
    className = '',
    buttonText,
    onSuccess,
}: PaymentProps) {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [receipt, setReceipt] = useState<PaymentReceipt | null>(null);
    const [countdown, setCountdown] = useState<number>(3);
    const [copied, setCopied] = useState(false);

    // Pre-checkout modal state (Name, Phone & Optional Promo Code)
    const [showPreModal, setShowPreModal] = useState(false);
    const [inputName, setInputName] = useState('');
    const [inputPhone, setInputPhone] = useState('');
    const [promoInput, setPromoInput] = useState('');
    const [appliedPromo, setAppliedPromo] = useState<{ code: string; discountPercent: number } | null>(null);
    const [promoFeedback, setPromoFeedback] = useState('');
    const [preModalError, setPreModalError] = useState('');

    // Auto-redirect to /portal once payment is confirmed
    useEffect(() => {
        if (!receipt) return;

        if (countdown <= 0) {
            router.push('/portal');
            return;
        }

        const timer = setTimeout(() => {
            setCountdown((prev) => prev - 1);
        }, 1000);

        return () => clearTimeout(timer);
    }, [receipt, countdown, router]);

    const loadRazorpayScript = () => {
        return new Promise((resolve) => {
            if ((window as any).Razorpay) {
                resolve(true);
                return;
            }
            const script = document.createElement('script');
            script.src = 'https://checkout.razorpay.com/v1/checkout.js';
            script.onload = () => resolve(true);
            script.onerror = () => resolve(false);
            document.body.appendChild(script);
        });
    };

    const computePayableAmount = (base: number, promo: { code: string; discountPercent: number } | null) => {
        if (!promo) return base;
        const discounted = Math.round(base * (1 - promo.discountPercent / 100));
        return Math.max(1, discounted);
    };

    const handleApplyPromo = () => {
        const cleanCode = promoInput.trim().toUpperCase();
        if (!cleanCode) {
            setAppliedPromo(null);
            setPromoFeedback('');
            return;
        }
        const match = currentGym.promoCodes?.[cleanCode];
        if (match) {
            setAppliedPromo({ code: match.code, discountPercent: match.discountPercent });
            setPromoFeedback(`✓ ${match.code} applied: ${match.discountPercent}% OFF!`);
        } else {
            setAppliedPromo(null);
            setPromoFeedback('Invalid promo code. Try IRON10.');
        }
    };

    // User clicks the main pay button
    const handleButtonClick = () => {
        const cleanPhone = (memberPhone || '').replace(/[^0-9]/g, '');
        const rawTen = cleanPhone.length > 10 ? cleanPhone.slice(-10) : cleanPhone;
        const hasValidPhone = /^[6-9]\d{9}$/.test(rawTen);
        const hasValidName = Boolean(memberName && memberName.trim().length >= 2);

        if (!hasValidPhone || !hasValidName) {
            setInputName(memberName || '');
            setInputPhone(rawTen || '');
            setPreModalError('');
            setShowPreModal(true);
            return;
        }

        initiateRazorpay(memberName.trim(), rawTen, computePayableAmount(amount, appliedPromo), appliedPromo?.code || '');
    };

    // Submit handler from pre-checkout modal
    const handlePreModalSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setPreModalError('');

        const trimmedName = inputName.trim();
        if (trimmedName.length < 2) {
            setPreModalError('Please enter your full name (at least 2 letters).');
            return;
        }

        const clean = inputPhone.replace(/[^0-9]/g, '');
        const rawTen = clean.length > 10 ? clean.slice(-10) : clean;
        if (!/^[6-9]\d{9}$/.test(rawTen)) {
            setPreModalError('Please enter a valid 10-digit Indian WhatsApp number (starts with 6, 7, 8, or 9).');
            return;
        }

        const finalPayable = computePayableAmount(amount, appliedPromo);
        setShowPreModal(false);
        initiateRazorpay(trimmedName, rawTen, finalPayable, appliedPromo?.code || '');
    };

    const initiateRazorpay = async (
        finalName: string,
        finalTenDigitPhone: string,
        payableAmount: number,
        promoCodeApplied: string
    ) => {
        setLoading(true);

        const res = await loadRazorpayScript();
        if (!res) {
            alert('Razorpay SDK failed to load. Please check your internet connection.');
            setLoading(false);
            return;
        }

        try {
            const recipientPhone = `91${finalTenDigitPhone}`;

            const orderRes = await fetch('/api/payment/create-order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    amount: payableAmount,
                    memberId,
                    planName,
                    durationDays,
                    promoCode: promoCodeApplied,
                    memberName: finalName,
                    memberPhone: recipientPhone,
                }),
            });

            const orderData = await orderRes.json();
            if (!orderRes.ok) throw new Error(orderData.error || 'Failed to create order');

            const options = {
                key: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
                amount: orderData.amount,
                currency: orderData.currency,
                name: 'IronCore Fitness',
                description: `${planName} (${durationDays} Days)`,
                order_id: orderData.orderId,
                prefill: {
                    name: finalName,
                    contact: recipientPhone,
                },
                notes: {
                    memberName: finalName,
                    memberPhone: recipientPhone,
                    planName,
                    durationDays: String(durationDays),
                    promoCode: promoCodeApplied,
                },
                theme: {
                    color: '#3B82F6',
                },
                handler: function (response: any) {
                    const now = new Date();
                    const dueDateDynamic = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000)
                        .toISOString()
                        .split('T')[0];

                    const paymentRecord: PaymentReceipt = {
                        paymentId: response.razorpay_payment_id || `pay_${Date.now()}`,
                        orderId: response.razorpay_order_id || orderData.orderId,
                        planName,
                        amount: Number(payableAmount),
                        durationDays,
                        memberName: finalName,
                        memberPhone: recipientPhone,
                        date: now.toISOString().split('T')[0],
                        time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                    };

                    // 1. Post-Payment Member Auto-Provisioning & Linking
                    try {
                        const storedMembers = localStorage.getItem('ironcore_members_db');
                        let membersList: any[] = [];
                        if (storedMembers) {
                            try {
                                membersList = JSON.parse(storedMembers);
                                if (!Array.isArray(membersList)) membersList = [];
                            } catch {
                                membersList = [];
                            }
                        }

                        const matchIdx = membersList.findIndex(
                            (m: any) =>
                                m.phone &&
                                (m.phone.includes(finalTenDigitPhone) ||
                                    finalTenDigitPhone.includes(m.phone.replace(/[^0-9]/g, '').slice(-10)))
                        );

                        const existingStreak = matchIdx >= 0 ? membersList[matchIdx].streakDays || 1 : 1;

                        const activeUser = {
                            ...(matchIdx >= 0 ? membersList[matchIdx] : {}),
                            id: matchIdx >= 0 ? membersList[matchIdx].id : `mem_${recipientPhone}`,
                            name: finalName,
                            phone: recipientPhone,
                            plan: planName,
                            dueDate: dueDateDynamic,
                            streakDays: existingStreak,
                            status: 'Paid' as const,
                        };

                        localStorage.setItem('ironcore_active_member', JSON.stringify(activeUser));
                        localStorage.setItem('ironcore_member_session', 'authenticated');

                        if (matchIdx >= 0) {
                            membersList[matchIdx] = activeUser;
                        } else {
                            membersList.unshift(activeUser);
                        }

                        localStorage.setItem('ironcore_members_db', JSON.stringify(membersList));

                        // Save payment into localStorage payments database
                        const existingPayments = JSON.parse(
                            localStorage.getItem('ironcore_payments_db') || '[]'
                        );
                        localStorage.setItem(
                            'ironcore_payments_db',
                            JSON.stringify([
                                {
                                    ...paymentRecord,
                                    status: 'Captured',
                                },
                                ...existingPayments,
                            ])
                        );
                    } catch (storageErr) {
                        console.warn('Error provisioning member in localStorage', storageErr);
                    }

                    // 2. Auto-Login API call to set HttpOnly session cookie
                    fetch('/api/auth/auto-login', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            phone: recipientPhone,
                            name: finalName,
                            paymentId: response.razorpay_payment_id,
                            orderId: response.razorpay_order_id,
                            signature: response.razorpay_signature,
                        }),
                    }).catch((err) => console.error('Auto-login call failed:', err));

                    // 3. Post to backend record endpoint for server-side persistence
                    // (server verifies the signature and reads amount/plan/member from Razorpay)
                    fetch('/api/payment/record', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                            paymentId: response.razorpay_payment_id,
                            orderId: response.razorpay_order_id,
                            signature: response.razorpay_signature,
                        }),
                    }).catch(() => {});

                    // 4. Trigger UI Receipt modal and callback
                    setReceipt(paymentRecord);
                    setCountdown(3);
                    if (onSuccess) onSuccess();
                },
                modal: {
                    ondismiss: function () {
                        setLoading(false);
                    },
                },
            };

            const paymentObject = new (window as any).Razorpay(options);
            paymentObject.open();
        } catch (err: any) {
            alert('Payment Error: ' + err.message);
        } finally {
            setLoading(false);
        }
    };

    const handleCopyId = () => {
        if (!receipt?.paymentId) return;
        navigator.clipboard.writeText(receipt.paymentId);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    const handleGoToMemberApp = () => {
        router.push('/portal');
    };

    const previewPayable = computePayableAmount(amount, appliedPromo);

    return (
        <>
            <button
                onClick={handleButtonClick}
                disabled={loading}
                className={className}
            >
                {loading ? 'Processing...' : (buttonText || `Pay ₹${amount}`)}
            </button>

            {/* Inline Pre-Checkout Modal (Captures Name, Phone & Optional Promo Code before Razorpay) */}
            {showPreModal && (
                <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div
                        className="bg-surface border border-line rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-5 shadow-2xl relative overflow-hidden text-ink text-left"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Glow accent */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-20 bg-primary-soft blur-3xl pointer-events-none" />

                        <div className="flex items-start justify-between">
                            <div>
                                <span className="text-[10px] font-mono uppercase tracking-wider text-primary-ink font-bold bg-primary-soft border border-primary/30 px-2.5 py-0.5 rounded-full inline-block">
                                    FAST CHECKOUT • {durationDays} DAYS
                                </span>
                                <h3 className="text-xl font-semibold text-ink mt-2">
                                    Athlete Details
                                </h3>
                                <p className="text-xs text-ink-muted mt-0.5">
                                    Link your <span className="text-ink font-semibold">{planName}</span>{' '}
                                    ({appliedPromo ? (
                                        <>
                                            <span className="line-through text-ink-subtle">₹{amount}</span>{' '}
                                            <span className="text-primary-ink font-bold">₹{previewPayable}</span>
                                        </>
                                    ) : (
                                        <span>₹{amount}</span>
                                    )}).
                                </p>
                            </div>
                            <button
                                onClick={() => setShowPreModal(false)}
                                className="text-ink-subtle hover:text-ink text-lg p-1 cursor-pointer"
                            >
                                ✕
                            </button>
                        </div>

                        {preModalError && (
                            <div className="p-3 rounded-xl bg-danger-soft border border-danger/30 text-danger-ink text-xs font-medium">
                                {preModalError}
                            </div>
                        )}

                        <form onSubmit={handlePreModalSubmit} className="space-y-4">
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                                    Full Name
                                </label>
                                <input
                                    type="text"
                                    required
                                    placeholder="e.g. Kshitij Pilankar"
                                    value={inputName}
                                    onChange={(e) => setInputName(e.target.value)}
                                    className="w-full px-4 py-3 rounded-xl bg-surface-subtle border border-line text-sm focus:outline-none focus:border-primary text-ink placeholder-ink-subtle font-medium"
                                />
                            </div>

                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                                    10-Digit WhatsApp Mobile
                                </label>
                                <div className="flex items-center rounded-xl bg-surface-subtle border border-line focus-within:border-primary overflow-hidden">
                                    <span className="px-3.5 text-xs font-mono text-ink-muted border-r border-line bg-surface-subtle py-3">
                                        +91
                                    </span>
                                    <input
                                        type="tel"
                                        required
                                        maxLength={10}
                                        placeholder="9004884885"
                                        value={inputPhone}
                                        onChange={(e) => setInputPhone(e.target.value.replace(/[^0-9]/g, ''))}
                                        className="w-full px-4 py-3 bg-transparent text-sm focus:outline-none text-ink placeholder-ink-subtle font-mono"
                                    />
                                </div>
                            </div>

                            {/* Promo / Coupon Code Input */}
                            <div>
                                <label className="block text-[11px] font-bold uppercase tracking-wider text-ink-muted mb-1.5">
                                    Promo / Coupon Code (Optional)
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        placeholder="Try IRON10 for 10% off"
                                        value={promoInput}
                                        onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                                        className="flex-1 px-3.5 py-2.5 rounded-xl bg-surface-subtle border border-line text-xs focus:outline-none focus:border-primary text-ink placeholder-ink-subtle font-mono uppercase"
                                    />
                                    <button
                                        type="button"
                                        onClick={handleApplyPromo}
                                        className="px-4 py-2.5 rounded-xl bg-surface-muted hover:bg-line text-primary-ink text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                                    >
                                        Apply
                                    </button>
                                </div>
                                {promoFeedback && (
                                    <span
                                        className={`text-[11px] font-mono mt-1 block ${
                                            appliedPromo ? 'text-success-ink' : 'text-warning-ink'
                                        }`}
                                    >
                                        {promoFeedback}
                                    </span>
                                )}
                            </div>

                            <button
                                type="submit"
                                className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white font-semibold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                            >
                                <span>Pay ₹{previewPayable.toLocaleString('en-IN')} &amp; Activate</span>
                                <span>→</span>
                            </button>
                        </form>
                    </div>
                </div>
            )}

            {/* Sleek Dark-Mode Payment Receipt Modal */}
            {receipt && (
                <div className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in duration-200">
                    <div
                        className="bg-surface border border-line rounded-3xl max-w-md w-full p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden text-ink text-left"
                        onClick={(e) => e.stopPropagation()}
                    >
                        {/* Glow accent in background */}
                        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-24 bg-primary-soft blur-3xl pointer-events-none" />

                        {/* Success Icon & Header */}
                        <div className="text-center space-y-2">
                            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary-soft border-2 border-primary/60 text-primary-ink text-3xl font-semibold shadow-lg mb-1">
                                ✓
                            </div>
                            <div>
                                <span className="text-[10px] font-mono uppercase tracking-wider text-primary-ink font-bold bg-primary-soft border border-primary/30 px-2.5 py-0.5 rounded-full inline-block">
                                    PAYMENT CONFIRMED
                                </span>
                                <h2 className="text-2xl font-semibold tracking-tight text-ink mt-1.5">
                                    Official Gym Receipt
                                </h2>
                                <p className="text-xs text-ink-muted">
                                    Welcome, <span className="text-ink font-semibold">{receipt.memberName}</span>! Your membership is activated for {receipt.durationDays} days.
                                </p>
                            </div>
                        </div>

                        {/* Receipt Details Card */}
                        <div className="bg-surface-subtle border border-line rounded-2xl p-4 sm:p-5 space-y-3.5 text-xs">
                            <div className="flex items-center justify-between border-b border-line pb-2.5">
                                <span className="text-ink-muted font-medium">Athlete Name</span>
                                <span className="text-ink font-bold">{receipt.memberName}</span>
                            </div>

                            <div className="flex items-center justify-between border-b border-line pb-2.5">
                                <span className="text-ink-muted font-medium">Plan Activated</span>
                                <span className="text-ink font-bold">{receipt.planName} ({receipt.durationDays}d)</span>
                            </div>

                            <div className="flex items-center justify-between border-b border-line pb-2.5">
                                <span className="text-ink-muted font-medium">Amount Paid</span>
                                <span className="text-primary-ink font-mono text-base font-semibold">
                                    ₹{receipt.amount.toLocaleString('en-IN')}
                                </span>
                            </div>

                            <div className="flex items-center justify-between border-b border-line pb-2.5">
                                <span className="text-ink-muted font-medium">Payment ID</span>
                                <div className="flex items-center gap-1.5">
                                    <span className="font-mono text-ink-muted text-[11px]">
                                        {receipt.paymentId}
                                    </span>
                                    <button
                                        onClick={handleCopyId}
                                        title="Copy Payment ID"
                                        className="text-ink-subtle hover:text-ink text-[10px] px-1.5 py-0.5 rounded bg-surface-muted cursor-pointer"
                                    >
                                        {copied ? '✓' : 'Copy'}
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center justify-between border-b border-line pb-2.5">
                                <span className="text-ink-muted font-medium">Transaction Time</span>
                                <span className="text-ink-muted font-mono text-[11px]">
                                    {receipt.date} • {receipt.time}
                                </span>
                            </div>

                            <div className="flex items-center justify-between pt-0.5">
                                <span className="text-ink-muted font-medium">Gateway Status</span>
                                <span className="inline-flex items-center gap-1.5 text-primary-ink font-semibold text-[11px]">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                                    Captured &amp; Auto-Logged In
                                </span>
                            </div>
                        </div>

                        {/* Auto-redirect Banner & Action Button */}
                        <div className="space-y-3 pt-1">
                            <div className="flex items-center justify-between text-[11px] text-ink-muted font-mono">
                                <span className="flex items-center gap-1.5">
                                    <span>⏱️</span> Auto-redirecting to Athlete Hub:
                                </span>
                                <span className="text-primary-ink font-bold">
                                    {countdown}s
                                </span>
                            </div>

                            <div className="w-full bg-surface-muted h-1 rounded-full overflow-hidden">
                                <div
                                    className="bg-primary h-full transition-all duration-1000 ease-linear"
                                    style={{ width: `${(countdown / 3) * 100}%` }}
                                />
                            </div>

                            <button
                                onClick={handleGoToMemberApp}
                                className="w-full py-3.5 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white font-semibold text-xs uppercase tracking-wider transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer active:scale-95"
                            >
                                <span>Go to Athlete Portal</span>
                                <span>→</span>
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
