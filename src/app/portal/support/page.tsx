"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { MessageCircle, Send } from "lucide-react";
import { currentGym } from "@/gymConfig";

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

interface Member {
    id: string;
    name: string;
    phone: string;
    plan: string;
    dueDate: string;
    streakDays: number;
    status: "Due" | "Paid" | "Overdue";
}

const DEFAULT_MEMBER: Member = {
    id: "mem-kshitij",
    name: "Kshitij Pilankar",
    phone: "919004884885",
    plan: "Smart Pass",
    dueDate: "2026-11-20",
    streakDays: 2,
    status: "Due",
};

export default function AthleteSupportFullPage() {
    const [member, setMember] = useState<Member>(DEFAULT_MEMBER);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputText, setInputText] = useState("");
    const messagesEndRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        let activeMember: Member = DEFAULT_MEMBER;

        try {
            const storedActive = localStorage.getItem("ironcore_active_member");
            if (storedActive) {
                const parsed = JSON.parse(storedActive);
                if (parsed && typeof parsed === "object" && parsed.name) {
                    activeMember = { ...DEFAULT_MEMBER, ...parsed };
                }
            } else {
                const storedMembers = localStorage.getItem("ironcore_members_db");
                if (storedMembers) {
                    const membersList: Member[] = JSON.parse(storedMembers);
                    if (Array.isArray(membersList) && membersList.length > 0) {
                        activeMember = { ...DEFAULT_MEMBER, ...membersList[0] };
                    }
                }
            }
        } catch (e) {
            console.error("Failed to load member profile", e);
        }

        setMember(activeMember);

        const memberName = activeMember ? activeMember.name : "Athlete";
        const savedRoster = localStorage.getItem("ironcore_crm_chat_roster");

        if (savedRoster) {
            try {
                const roster: ChatMember[] = JSON.parse(savedRoster);
                const matching = roster.find(
                    (m) => m.name.toLowerCase() === memberName.toLowerCase()
                );
                if (matching && matching.messages && matching.messages.length > 0) {
                    setMessages(matching.messages);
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
        setMessages(initialMsgs);
    };

    useEffect(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, [messages]);

    const handleSendMessage = (textToSend?: string) => {
        const content = textToSend || inputText;
        if (!content.trim() || !member) return;

        const timeStr = new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
        });

        const newMsg: ChatMessage = {
            id: `msg-${Date.now()}`,
            sender: "member",
            text: content.trim(),
            timestamp: timeStr,
            status: "delivered",
        };

        const updatedMessages = [...messages, newMsg];
        setMessages(updatedMessages);
        setInputText("");

        // Sync with CRM roster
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
                        lastMessage: content.trim(),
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

        // Instant automated desk acknowledgment
        setTimeout(() => {
            const replyMsg: ChatMessage = {
                id: `reply-${Date.now()}`,
                sender: "admin",
                text: "Thanks for reaching out! A coach or desk manager has received your message and will respond shortly. You can also tap 'Direct WhatsApp' above for urgent inquiries.",
                timestamp: new Date().toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                }),
                status: "read",
            };
            setMessages((prev) => [...prev, replyMsg]);
        }, 1200);
    };

    const directWhatsAppUrl = `https://wa.me/${currentGym.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
        `Hi ${currentGym.name} Coach, this is ${member.name} (${member.plan}). I need assistance with my workout plan & desk support.`
    )}`;

    return (
        <div className="min-h-screen bg-surface-subtle text-ink pt-8 sm:pt-10 pb-20 px-4 sm:px-8 font-sans">
            <div className="max-w-4xl mx-auto space-y-5">
                {/* Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-line pb-5">
                    <div>
                        <Link
                            href="/portal"
                            className="text-xs text-ink-muted hover:text-ink transition-colors flex items-center gap-1.5 mb-2"
                        >
                            ← Back to Athlete Hub
                        </Link>
                        <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight">
                            COACH & DESK <span className="text-primary-ink">LIVE SUPPORT</span>
                        </h1>
                        <p className="text-xs text-ink-muted mt-1">
                            Direct two-way channel with IronCore coaches, trainers, and front-desk staff.
                        </p>
                    </div>

                    <div className="flex items-center gap-3">
                        <div className="bg-surface border border-line px-3.5 py-2 rounded-xl flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-primary animate-pulse" />
                            <span className="text-xs font-mono font-bold text-ink">
                                Desk Online • Reply &lt; 5m
                            </span>
                        </div>

                        <a
                            href={directWhatsAppUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="bg-primary hover:bg-primary-hover text-white font-semibold text-xs px-4 py-2 rounded-xl transition-all shadow-md flex items-center gap-1.5"
                        >
                            <MessageCircle className="w-4 h-4" /> Direct WhatsApp
                        </a>
                    </div>
                </div>

                {/* Quick Inquiry Chips */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                    <span className="text-[10px] font-bold uppercase text-ink-subtle whitespace-nowrap">
                        Quick Inquiries:
                    </span>
                    {[
                        "Freeze Membership for 1 Week",
                        "Need advice on my daily protein intake",
                        "When does my Smart Pass renew?",
                        "Form feedback for Squat / Deadlift",
                    ].map((pill, i) => (
                        <button
                            key={i}
                            onClick={() => handleSendMessage(pill)}
                            className="px-3 py-1.5 rounded-lg bg-surface hover:bg-surface-subtle text-ink-muted hover:text-primary-ink border border-line text-xs font-semibold whitespace-nowrap transition-all active:scale-95 cursor-pointer"
                        >
                            {pill}
                        </button>
                    ))}
                </div>

                {/* Main Full-Screen Conversation Window */}
                <div className="bg-surface border border-line rounded-2xl shadow-xl flex flex-col h-[580px] overflow-hidden">
                    {/* Channel Info Strip */}
                    <div className="bg-surface-subtle px-5 py-3 border-b border-line flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-primary-soft border border-primary/30 flex items-center justify-center text-sm font-semibold text-primary-ink">
                                IC
                            </div>
                            <div>
                                <h3 className="text-xs font-bold text-ink flex items-center gap-1.5">
                                    IronCore Head Coach & Desk
                                    <span className="text-[9px] bg-surface-muted text-primary-ink px-1.5 py-0.5 rounded font-mono">
                                        VERIFIED
                                    </span>
                                </h3>
                                <span className="text-[10px] font-mono text-ink-muted">
                                    {member.name} ({member.plan} • {member.phone})
                                </span>
                            </div>
                        </div>

                        <span className="text-[10px] font-mono text-ink-subtle bg-surface px-2.5 py-1 rounded-lg border border-line">
                            Meta Cloud API Synchronized
                        </span>
                    </div>

                    {/* Scrollable Message Thread */}
                    <div className="flex-1 p-5 overflow-y-auto space-y-3.5 bg-surface-subtle">
                        <div className="text-center my-2">
                            <span className="text-[10px] font-mono text-ink-subtle bg-surface px-3 py-1 rounded-full border border-line">
                                Official Athlete Communication Gateway
                            </span>
                        </div>

                        {messages.map((msg) => {
                            const isMe = msg.sender === "member";
                            return (
                                <div
                                    key={msg.id}
                                    className={`flex flex-col ${isMe ? "items-end" : "items-start"
                                        }`}
                                >
                                    <div
                                        className={`max-w-[78%] sm:max-w-[65%] rounded-2xl p-3.5 text-xs shadow-md space-y-1.5 ${isMe
                                                ? "bg-primary-soft text-ink border border-primary/30 rounded-tr-xs"
                                                : "bg-surface-subtle text-ink border border-line rounded-tl-xs"
                                            }`}
                                    >
                                        <p className="leading-relaxed whitespace-pre-wrap">
                                            {msg.text}
                                        </p>
                                        <div
                                            className={`flex items-center gap-1.5 text-[9px] font-mono ${isMe
                                                    ? "text-primary-ink justify-end"
                                                    : "text-ink-subtle justify-start"
                                                }`}
                                        >
                                            <span>{msg.timestamp}</span>
                                            {isMe && <span className="font-bold">✓✓</span>}
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                        <div ref={messagesEndRef} />
                    </div>

                    {/* Bottom Message Input Bar */}
                    <div className="p-3.5 bg-surface-subtle border-t border-line">
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                handleSendMessage();
                            }}
                            className="flex items-center gap-2"
                        >
                            <input
                                type="text"
                                placeholder="Type your message to coach or front desk..."
                                value={inputText}
                                onChange={(e) => setInputText(e.target.value)}
                                className="flex-1 bg-surface border border-line rounded-xl px-4 py-2.5 text-xs text-ink placeholder-ink-subtle focus:outline-none focus:border-primary"
                            />
                            <button
                                type="submit"
                                disabled={!inputText.trim()}
                                className="bg-primary disabled:bg-surface-muted disabled:text-ink-subtle hover:bg-primary-hover text-white font-semibold text-xs px-5 py-2.5 rounded-xl transition-all shadow-md flex items-center gap-1.5 cursor-pointer"
                            >
                                <span>Send</span>
                                <Send className="w-3.5 h-3.5" />
                            </button>
                        </form>
                    </div>
                </div>
            </div>
        </div>
    );
}