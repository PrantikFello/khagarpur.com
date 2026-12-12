export interface LedgerField {
    id: string;
    title: string;
    min: number;
    max: number;
    roundTo: number;
}

export interface ClosedDayRules {
    weekly: boolean[];        // [Sun..Sat], true = closed
    specificDates: string[];  // YYYY-MM-DD
}

export interface LedgerPreset {
    id: string;
    name: string;
    businessName: string;
    villageWard: string;
    fields: LedgerField[];
    closedDays: ClosedDayRules;
}

export interface DayRow {
    slNo: number;
    date: string;
    dayName: string;
    isClosed: boolean;
    closedReason: 'weekly' | 'specific' | 'manual' | null;
    values: Record<string, number>;
    note: string;
}

export interface DaySummary {
    daysInMonth: number;
    openDays: number;
    closedDays: number;
    perField: Record<string, { total: number; avg: number }>;
    grandTotal: number;
    dailyAvg: number;
}