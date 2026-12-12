'use client';

import { memo, useEffect, useMemo, useState } from 'react';
import {
    Calendar, CalendarOff, CheckCircle2, ChevronDown, ChevronLeft, ChevronRight,
    ChevronUp, Download, FileSpreadsheet, Plus, Printer, RotateCcw, Sparkles, Trash2,
} from 'lucide-react';
import type { ClosedDayRules, DayRow, DaySummary, LedgerField } from './types';
import { WEEKDAYS, currentMonth, formatINR, monthLabel, roundToStep } from './lib';

// ---------- Toast ----------
export function Toast({ msg }: { msg: string }) {
    return (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border border-primary-7 bg-accent-primary text-white font-bold text-xs shadow-2xl">
            <CheckCircle2 className="w-4 h-4 shrink-0" /><span>{msg}</span>
        </div>
    );
}

// ---------- Month picker ----------
export function MonthPicker({
    month, onChange,
}: {
    month: string;
    onChange: (m: string) => void;
}) {
    const shift = (delta: number) => {
        const [y, m] = month.split('-').map(Number);
        const d = new Date(y, m - 1 + delta, 1);
        onChange(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    };
    return (
        <div className="flex items-center gap-1 px-1.5 py-1 rounded-xl border border-primary-7 bg-primary-4">
            <Calendar className="w-3.5 h-3.5 text-accent-primary shrink-0" />
            <button type="button" onClick={() => shift(-1)} aria-label="Previous month" className="p-1 rounded-md hover:bg-primary-6 cursor-pointer">
                <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <input
                type="month"
                value={month}
                onChange={(e) => { if (e.target.value) onChange(e.target.value); }}
                aria-label="Report month"
                className="bg-transparent text-xs font-mono font-bold text-secondary focus:outline-none cursor-pointer min-w-[110px]"
            />
            <button type="button" onClick={() => shift(1)} aria-label="Next month" className="p-1 rounded-md hover:bg-primary-6 cursor-pointer">
                <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
                type="button"
                onClick={() => onChange(currentMonth())}
                title="Jump to current month"
                className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded bg-primary-6 text-secondary-3 hover:bg-primary-7 transition cursor-pointer"
            >
                Today
            </button>
        </div>
    );
}

// ---------- Header ----------
export function Header({
    title, businessName, month, onMonthChange, onCsv, onXls, onPrint,
}: {
    title: string;
    businessName: string;
    month: string;
    onMonthChange: (m: string) => void;
    onCsv: () => void;
    onXls: () => void;
    onPrint: () => void;
}) {
    return (
        <header className="sticky top-0 z-30 bg-primary-2/95 backdrop-blur-md border-b border-primary-7 px-[var(--adaptive-padding)] py-3 print:hidden">
            <div className="max-w-[1600px] mx-auto flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                    <div className="p-[2px] rounded-xl bg-animated-border shrink-0">
                        <div className="w-10 h-10 rounded-[10px] bg-primary text-secondary flex items-center justify-center font-mono font-extrabold text-lg">₹</div>
                    </div>
                    <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                            <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-secondary truncate">{title}</h1>
                            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-accent-primary/20 text-accent-primary border border-accent-primary/40">Report</span>
                        </div>
                        <p className="text-xs text-secondary-5 truncate">{businessName}</p>
                    </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <MonthPicker month={month} onChange={onMonthChange} />
                    <button type="button" onClick={onCsv} className="links px-3.5 py-2 rounded-xl border border-primary-7 text-xs font-bold flex items-center gap-1.5 transition">
                        <Download className="w-3.5 h-3.5 text-accent-primary" /> CSV
                    </button>
                    <button type="button" onClick={onPrint} className="links px-3.5 py-2 rounded-xl border border-primary-7 text-xs font-bold flex items-center gap-1.5 transition">
                        <Printer className="w-3.5 h-3.5 text-accent-secondary" /> Print / PDF
                    </button>
                    <div className="p-[2px] rounded-xl bg-animated-border">
                        <button type="button" onClick={onXls} className="px-4 py-2 rounded-[10px] bg-accent-primary hover:opacity-95 text-white text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition cursor-pointer">
                            <FileSpreadsheet className="w-4 h-4" /> Export .xls
                        </button>
                    </div>
                </div>
            </div>
        </header>
    );
}
// ---------- Report banner (always visible; the ONLY thing visible in print at top) ----------
export function ReportBanner({
    title, businessName, villageWard, month, daysInMonth, openDays,
}: {
    title: string; businessName: string; villageWard: string;
    month: string; daysInMonth: number; openDays: number;
}) {
    return (
        <div className="border-b-2 border-primary-7 pb-3 mb-1">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold text-secondary">
                    {title} — <span className="text-accent-primary">{monthLabel(month)}</span>
                </h2>
                <span className="text-[11px] font-mono text-secondary-5">
                    {openDays}/{daysInMonth} open days
                </span>
            </div>
            <p className="text-xs text-secondary-5 font-mono mt-0.5">
                {businessName}{villageWard ? ` • ${villageWard}` : ''}
            </p>
        </div>
    );
}

// ---------- Step shell ----------
export function Step({
    number, title, subtitle, open, onToggle, actions, children,
}: {
    number: string; title: string; subtitle?: string;
    open: boolean; onToggle: () => void; actions?: React.ReactNode; children: React.ReactNode;
}) {
    return (
        <section className="bg-primary-2 border border-primary-7 rounded-2xl overflow-hidden shadow-sm">
            <div className="px-4 py-3 bg-primary-4 border-b border-primary-7 flex items-center justify-between gap-2">
                <button type="button" onClick={onToggle} aria-expanded={open} className="flex items-center gap-2 text-left cursor-pointer">
                    <span className="w-6 h-6 rounded-lg bg-accent-primary/20 text-accent-primary font-mono font-bold text-xs flex items-center justify-center border border-accent-primary/40">{number}</span>
                    <div>
                        <div className="font-extrabold text-xs sm:text-sm uppercase tracking-wider text-secondary">{title}</div>
                        {subtitle && <div className="text-[10px] text-secondary-5 font-mono">{subtitle}</div>}
                    </div>
                </button>
                <div className="flex items-center gap-2">
                    {actions}
                    <button type="button" onClick={onToggle} aria-label={open ? 'Collapse' : 'Expand'} className="cursor-pointer">
                        {open ? <ChevronUp className="w-4 h-4 text-secondary-5" /> : <ChevronDown className="w-4 h-4 text-secondary-5" />}
                    </button>
                </div>
            </div>
            {open && <div className="p-4 space-y-3.5">{children}</div>}
        </section>
    );
}

// ---------- KPI ----------
export function KpiRibbon({ label, summary, accent }: { label: string; summary: DaySummary; accent: 'emerald' | 'rose' }) {
    const color = accent === 'emerald' ? 'text-emerald-500' : 'text-rose-500';
    return (
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <Kpi title="Grand Total" value={formatINR(summary.grandTotal)} sub={label} valueClass={color} />
            <Kpi title="Daily Avg (open days)" value={formatINR(summary.dailyAvg)} sub={`÷ ${summary.openDays} days`} />
            <Kpi title="Days in month" value={String(summary.daysInMonth)} sub="calendar" />
            <Kpi title="Open / Closed" value={`${summary.openDays} / ${summary.closedDays}`} sub="accounted" />
        </section>
    );
}
function Kpi({ title, value, sub, valueClass = 'text-secondary' }: { title: string; value: string; sub: string; valueClass?: string }) {
    return (
        <div className="bg-primary-2 border border-primary-7 rounded-2xl p-3.5">
            <div className="text-[11px] font-mono uppercase text-secondary-5">{title}</div>
            <div className={`text-base sm:text-lg font-mono font-extrabold mt-0.5 tabular-nums ${valueClass}`}>{value}</div>
            <div className="text-[10px] font-mono text-secondary-5 mt-0.5 truncate">{sub}</div>
        </div>
    );
}

// ---------- Closed Days panel ----------
export function ClosedDaysPanel({
    open, onToggle, rules, onChange, daysInMonth, openDays, closedCount,
}: {
    open: boolean; onToggle: () => void;
    rules: ClosedDayRules; onChange: (next: ClosedDayRules) => void;
    daysInMonth: number; openDays: number; closedCount: number;
}) {
    const [newDate, setNewDate] = useState('');
    const add = () => {
        if (!newDate || rules.specificDates.includes(newDate)) return;
        onChange({ ...rules, specificDates: [...rules.specificDates, newDate] });
        setNewDate('');
    };
    return (
        <Step number="02" title="Closed Days" subtitle="Weekly offs + specific dates" open={open} onToggle={onToggle}>
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono text-secondary-5">Weekly closed:</span>
                {WEEKDAYS.map((d, i) => (
                    <label key={d} className={`px-2.5 py-1 rounded-lg border text-xs font-bold cursor-pointer transition ${rules.weekly[i] ? 'bg-rose-500/20 border-rose-500 text-rose-500' : 'bg-primary-4 border-primary-7 text-secondary-3'}`}>
                        <input type="checkbox" checked={rules.weekly[i]} onChange={(e) => { const w = [...rules.weekly]; w[i] = e.target.checked; onChange({ ...rules, weekly: w }); }} className="sr-only" />{d}
                    </label>
                ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono text-secondary-5">Specific dates:</span>
                <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="px-2 py-1 text-xs font-mono rounded-lg border border-primary-7 bg-primary-4 text-secondary" />
                <button type="button" onClick={add} disabled={!newDate} className="links px-2.5 py-1 rounded-lg border border-primary-7 text-xs font-bold disabled:opacity-40"><Plus className="w-3 h-3 inline mr-1" />Add</button>
                {rules.specificDates.map((d) => (
                    <span key={d} className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/40 text-rose-500 text-xs font-mono flex items-center gap-1">
                        {d}<button type="button" onClick={() => onChange({ ...rules, specificDates: rules.specificDates.filter((x) => x !== d) })} className="hover:text-white">×</button>
                    </span>
                ))}
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-primary-7 text-xs font-mono">
                <div className="p-2 rounded-lg bg-primary-4 border border-primary-7"><div className="text-[10px] uppercase text-secondary-5">Days in month</div><div className="font-extrabold tabular-nums text-secondary">{daysInMonth}</div></div>
                <div className="p-2 rounded-lg bg-rose-500/10 border border-rose-500/40"><div className="text-[10px] uppercase text-rose-500">Closed</div><div className="font-extrabold tabular-nums text-rose-500">{closedCount}</div></div>
                <div className="p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/40"><div className="text-[10px] uppercase text-emerald-500">Open / accounted</div><div className="font-extrabold tabular-nums text-emerald-500">{openDays}</div></div>
            </div>
        </Step>
    );
}

// ---------- Field editor ----------
export function FieldEditor({
    open, onToggle, title, number, accent, fields, onChange, onAdd, onRemove,
}: {
    open: boolean; onToggle: () => void; title: string; number: string;
    accent: 'emerald' | 'rose';
    fields: LedgerField[];
    onChange: (id: string, next: LedgerField) => void;
    onAdd: () => void; onRemove: (id: string) => void;
}) {
    const btn = accent === 'emerald' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500';
    return (
        <Step number={number} title={title} subtitle="min, max, round-to per field" open={open} onToggle={onToggle}
            actions={<button type="button" onClick={onAdd} className={`px-2.5 py-1 rounded-lg ${btn} text-white text-xs font-bold flex items-center gap-1 cursor-pointer`}><Plus className="w-3 h-3" />Add</button>}>
            <div className="grid grid-cols-12 gap-1.5 text-[10px] font-mono uppercase text-secondary-5 px-1">
                <div className="col-span-4">Header</div>
                <div className="col-span-3 text-center">Min / Max</div>
                <div className="col-span-2 text-center">Round</div>
                <div className="col-span-3 text-right">Remove</div>
            </div>
            {fields.map((f) => (
                <div key={f.id} className="grid grid-cols-12 gap-1.5 items-center bg-primary-4 p-1.5 rounded-xl border border-primary-7 text-xs">
                    <div className="col-span-4">
                        <input type="text" value={f.title} onChange={(e) => onChange(f.id, { ...f, title: e.target.value })} className="w-full px-2 py-1 font-semibold rounded-lg border border-primary-7 bg-primary-2 text-secondary focus:border-accent-primary focus:outline-none" aria-label="Field title" />
                    </div>
                    <div className="col-span-3 flex gap-1">
                        <input type="number" inputMode="decimal" value={f.min} onChange={(e) => onChange(f.id, { ...f, min: Number(e.target.value) })} className="w-1/2 px-1 py-1 font-mono tabular-nums text-[11px] text-right rounded-lg border border-primary-7 bg-primary-2 text-secondary" aria-label="Min" title="Min" />
                        <input type="number" inputMode="decimal" value={f.max} onChange={(e) => onChange(f.id, { ...f, max: Number(e.target.value) })} className="w-1/2 px-1 py-1 font-mono tabular-nums text-[11px] text-right rounded-lg border border-primary-7 bg-primary-2 text-secondary" aria-label="Max" title="Max" />
                    </div>
                    <div className="col-span-2">
                        <input type="number" inputMode="numeric" value={f.roundTo} onChange={(e) => onChange(f.id, { ...f, roundTo: Math.max(1, Number(e.target.value) || 1) })} className="w-full px-1 py-1 font-mono tabular-nums text-[11px] text-right rounded-lg border border-primary-7 bg-primary-2 text-secondary" aria-label="Round to" title="Round to" />
                    </div>
                    <div className="col-span-3 text-right">
                        <button type="button" onClick={() => onRemove(f.id)} disabled={fields.length <= 1} className="p-1 text-secondary-5 hover:text-rose-500 disabled:opacity-30 cursor-pointer" aria-label="Remove"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                    </div>
                </div>
            ))}
        </Step>
    );
}

// ---------- Sparkline ----------
export function Sparkline({ fields, seed }: { fields: LedgerField[]; seed: string }) {
    const data = useMemo(() => {
        if (!fields.length) return null;
        const W = 640, H = 90, pad = 6, N = 30;
        let h = 2166136261 >>> 0;
        const s = seed || 'preview';
        for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
        const rng = () => { h += 0x6d2b79f5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
        const rows = fields.map((f) => {
            const vals: number[] = [];
            for (let i = 0; i < N; i++) vals.push(roundToStep(f.min + rng() * (f.max - f.min), f.roundTo));
            const lo = Math.min(...vals), hi = Math.max(...vals);
            const y = (v: number) => H - pad - ((v - lo) / Math.max(1, hi - lo)) * (H - pad * 2);
            return { title: f.title, lo, hi, pts: vals.map((v, i) => `${(i / (N - 1)) * W},${y(v)}`).join(' ') };
        });
        return { W, H, rows };
    }, [fields, seed]);
    if (!data) return null;
    return (
        <div className="space-y-1.5 pt-2 border-t border-primary-7">
            <div className="text-[10px] font-mono uppercase text-secondary-5">Preview: 30 sample days per field</div>
            {data.rows.map((r) => (
                <div key={r.title} className="flex items-center gap-2">
                    <div className="w-40 truncate text-[11px] font-semibold text-secondary-3">{r.title}</div>
                    <svg viewBox={`0 0 ${data.W} ${data.H}`} className="flex-1 h-10" preserveAspectRatio="none">
                        <polyline points={r.pts} fill="none" stroke="currentColor" strokeWidth="1.5" className="text-accent-primary" />
                    </svg>
                    <div className="text-[10px] font-mono text-secondary-5 tabular-nums w-40 text-right">{formatINR(r.lo)} → {formatINR(r.hi)}</div>
                </div>
            ))}
        </div>
    );
}

// ---------- Generate step ----------
export function GenerateStep({
    open, onToggle, seed, onSeed, onGenerate, onClear, fields, openDays,
}: {
    open: boolean; onToggle: () => void;
    seed: string; onSeed: (v: string) => void;
    onGenerate: () => void; onClear: () => void;
    fields: LedgerField[]; openDays: number;
}) {
    return (
        <Step number="03" title="Generate Data" subtitle="Seeded random within min/max" open={open} onToggle={onToggle}>
            <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-mono text-secondary-5">Seed:</span>
                <input type="text" value={seed} onChange={(e) => onSeed(e.target.value)} className="w-24 px-2 py-1 text-xs font-mono rounded-lg border border-primary-7 bg-primary-4 text-secondary" />
                <button type="button" onClick={onGenerate} className="px-3 py-1.5 rounded-xl bg-accent-primary text-white font-extrabold text-xs flex items-center gap-1 hover:opacity-90 cursor-pointer"><Sparkles className="w-3.5 h-3.5" /> Generate {openDays} open days</button>
                <button type="button" onClick={onClear} className="links px-3 py-1.5 rounded-xl text-xs font-bold border border-primary-7"><RotateCcw className="w-3.5 h-3.5 inline mr-1" />Clear to 0</button>
            </div>
            <Sparkline fields={fields} seed={seed} />
        </Step>
    );
}

// ---------- Ledger table ----------
const MemoRow = memo(function MemoRow({
    row, fields, onCell, onNote, onToggle,
}: {
    row: DayRow; fields: LedgerField[];
    onCell: (id: string, v: number) => void;
    onNote: (v: string) => void;
    onToggle: () => void;
}) {
    const total = fields.reduce((a, f) => a + (row.values[f.id] || 0), 0);
    return (
        <tr className={`hover:bg-accent-primary/10 transition-colors ${row.isClosed ? 'opacity-50' : 'bg-primary-2'}`}>
            <td className="py-1.5 px-2 text-center text-secondary-5 font-bold">{row.slNo}</td>
            <td className="py-1.5 px-2 text-center font-mono text-[11px]">{row.date}</td>
            <td className="py-1.5 px-2 text-center">
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${row.isClosed ? 'bg-primary-6 text-secondary-5' : 'bg-primary-6 text-secondary-3'}`}>{row.dayName}</span>
            </td>
            <td className="py-1.5 px-2 text-center">
                <input type="checkbox" checked={row.isClosed} onChange={onToggle} className="accent-rose-500" aria-label="Closed" />
            </td>
            {fields.map((f) => (
                <td key={f.id} className="py-1 px-2 text-right">
                    <input type="number" inputMode="decimal" min={0} step="0.01" disabled={row.isClosed} value={row.values[f.id] ?? 0} onChange={(e) => onCell(f.id, Number(e.target.value))} className="w-full text-right bg-transparent border border-transparent hover:border-primary-7 focus:border-accent-primary focus:bg-accent-primary/10 focus:outline-none rounded px-1.5 py-1 text-xs font-medium text-secondary tabular-nums disabled:opacity-50" />
                </td>
            ))}
            <td className="py-1.5 px-2 text-right font-bold text-emerald-500 bg-emerald-500/5 tabular-nums">{formatINR(total)}</td>
            <td className="py-1 px-2">
                <input type="text" placeholder="Note…" value={row.note} onChange={(e) => onNote(e.target.value)} className="w-full font-sans bg-transparent border border-transparent hover:border-primary-7 focus:border-accent-primary focus:outline-none rounded px-1.5 py-0.5 text-xs text-secondary" />
            </td>
        </tr>
    );
});

export function LedgerTable({
    fields, rows, summary, onCell, onNote, onToggle,
}: {
    fields: LedgerField[]; rows: DayRow[]; summary: DaySummary;
    onCell: (rowIdx: number, id: string, v: number) => void;
    onNote: (rowIdx: number, v: string) => void;
    onToggle: (rowIdx: number) => void;
}) {
    return (
        <div className="overflow-x-auto max-h-[620px] print:max-h-none">
            <table className="w-full text-left border-collapse text-xs">
                <caption className="sr-only">Daily ledger</caption>
                <thead className="sticky top-0 z-20 bg-primary-1 text-secondary font-mono">
                    <tr className="border-b-2 border-primary-7">
                        <th className="py-2 px-2 text-center w-12">Sl.</th>
                        <th className="py-2 px-2 text-center w-24">Date</th>
                        <th className="py-2 px-2 text-center w-14">Day</th>
                        <th className="py-2 px-2 text-center w-14">Closed</th>
                        {fields.map((f) => (
                            <th key={f.id} className="py-2 px-2 min-w-[130px] text-right">
                                <div className="text-xs font-bold truncate">{f.title}</div>
                            </th>
                        ))}
                        <th className="py-2 px-2 min-w-[120px] text-right bg-emerald-500/10 text-emerald-500">Total</th>
                        <th className="py-2 px-2 min-w-[130px] text-left">Notes</th>
                    </tr>
                </thead>
                <tbody className="divide-y divide-primary-7 font-mono tabular-nums">
                    {rows.map((r, i) => (
                        <MemoRow key={`${r.slNo}-${r.date}`} row={r} fields={fields} onCell={(id, v) => onCell(i, id, v)} onNote={(v) => onNote(i, v)} onToggle={() => onToggle(i)} />
                    ))}
                </tbody>
                <tfoot className="sticky bottom-0 z-20 bg-primary-1 border-t-2 border-primary-7 font-mono text-xs tabular-nums text-secondary">
                    <tr className="font-extrabold">
                        <td className="py-2 px-2 text-center">Σ</td>
                        <td className="py-2 px-2 text-center font-sans" colSpan={3}>TOTAL · {summary.daysInMonth}d ({summary.openDays} open)</td>
                        {fields.map((f) => (<td key={f.id} className="py-2 px-2 text-right">{formatINR(summary.perField[f.id]?.total || 0)}</td>))}
                        <td className="py-2 px-2 text-right text-emerald-500">{formatINR(summary.grandTotal)}</td>
                        <td />
                    </tr>
                    <tr className="border-t border-primary-7 bg-primary-4 font-semibold text-[11px] text-secondary-5">
                        <td className="py-1.5 px-2 text-center">μ</td>
                        <td className="py-1.5 px-2 text-center font-sans" colSpan={3}>DAILY AVG · {summary.openDays} open days</td>
                        {fields.map((f) => (<td key={f.id} className="py-1.5 px-2 text-right">{formatINR(summary.perField[f.id]?.avg || 0)}</td>))}
                        <td className="py-1.5 px-2 text-right text-emerald-500/80">{formatINR(summary.dailyAvg)}</td>
                        <td />
                    </tr>
                </tfoot>
            </table>
        </div>
    );
}