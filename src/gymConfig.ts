export interface DurationTier {
    id: "1m" | "3m" | "12m";
    label: string;
    shortLabel: string;
    days: number;
    badge?: string;
    standardPrice: number;
    smartPrice: number;
}

export const currentGym = {
    name: "IRONCORE FITNESS",
    shortName: "IronCore",
    tagline: "The Next-Gen Smart Gym Experience",
    phone: "919004884885",
    primaryColor: "#10b981",
    pricing: {
        standard: "1",
        smartPass: "1,999",
    },
    durationTiers: [
        {
            id: "1m",
            label: "1 Mahina",
            shortLabel: "1M (30 Days)",
            days: 30,
            standardPrice: 1, // Live Razorpay test price
            smartPrice: 1999,
        },
        {
            id: "3m",
            label: "3 Mahine",
            shortLabel: "3M (90 Days)",
            days: 90,
            badge: "Popular",
            standardPrice: 3999,
            smartPrice: 5499,
        },
        {
            id: "12m",
            label: "12 Mahine",
            shortLabel: "12M (365 Days)",
            days: 365,
            badge: "Best Value",
            standardPrice: 12999,
            smartPrice: 17999,
        },
    ] as DurationTier[],
    promoCodes: {
        IRON10: { code: "IRON10", discountPercent: 10, description: "10% Instant Athlete Discount" },
        FIT20: { code: "FIT20", discountPercent: 20, description: "20% Special Gym Offer" },
    } as Record<string, { code: string; discountPercent: number; description: string }>,
};
