'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ClosedDayRules, DayRow, LedgerField, LedgerPreset } from './types';
import {
    DEFAULT_ROUND_TO, currentMonth, downloadCsv, downloadXls, generateMonth,
    loadJson, loadString, monthLabel, reapplyClosures,
    saveJson, saveString, summarize,
} from './lib';
import {
    ClosedDaysPanel, FieldEditor, GenerateStep, Header, KpiRibbon,
    LedgerTable, ReportBanner, Toast,
} from './shared';

const DEFAULT_PRESET: LedgerPreset = {
    id: 'liquor-bar-expenses',
    name: 'Liquor & Bar Expenses',
    businessName: 'Village Heritage Wine & Dine',
    villageWard: 'Ward 04, Gram Panchayat Main Chowk',
    fields: [
        { id: 'e_liquor_stock', title: 'Liquor Stock', min: 17000, max: 40000, roundTo: 100 },
        { id: 'e_kitchen_raw', title: 'Kitchen Raw Materials', min: 4200, max: 7200, roundTo: 10 },
        { id: 'e_mixers', title: 'Water & Mixers', min: 1000, max: 2200, roundTo: 10 },
        { id: 'e_staff_ops', title: 'Staff, Utilities & Ops', min: 3300, max: 4700, roundTo: 10 },
    ],
    closedDays: { weekly: [false, false, false, false, false, false, false], specificDates: [] },
};

const STORAGE = 'ledger:v1:expenses';
const PRESET_KEY = `${STORAGE}:preset`;
const MONTH_KEY = `${STORAGE}:month`;

export function ExpenseLedger() {
    const [preset, setPreset] = useState<LedgerPreset>(DEFAULT_PRESET);
    const [month, setMonth] = useState<string>(currentMonth());
    const [rows, setRows] = useState<DayRow[]>([]);
    const [seed, setSeed] = useState('');
    const [toast, setToast] = useState<string | null>(null);
    const [openSec, setOpenSec] = useState({ fields: true, closed: true, gen: true });

    const hydrated = useRef(false);
    const rowsKeyRef = useRef('');

    useEffect(() => {
        const savedPreset = loadJson<LedgerPreset>(PRESET_KEY, DEFAULT_PRESET);
        const savedMonth = loadString(MONTH_KEY, currentMonth());
        setPreset(savedPreset);
        setMonth(savedMonth);
        setSeed(`${savedPreset.id}:${savedMonth}`);
        hydrated.current = true;
    }, []);

    useEffect(() => {
        if (!hydrated.current) return;
        const rowsKey = `${STORAGE}:rows:${month}`;
        const saved = loadJson<DayRow[]>(rowsKey, []);
        if (Array.isArray(saved) && saved.length > 0) setRows(saved);
        else setRows(generateMonth(preset, month, seed || `${preset.id}:${month}`));
        rowsKeyRef.current = rowsKey;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [month, preset.id]);

    useEffect(() => {
        if (!hydrated.current) return;
        if (!rowsKeyRef.current) return;
        const key = rowsKeyRef.current;
        const t = setTimeout(() => saveJson(key, rows), 500);
        return () => clearTimeout(t);
    }, [rows]);

    useEffect(() => { if (hydrated.current) saveJson(PRESET_KEY, preset); }, [preset]);
    useEffect(() => { if (hydrated.current) saveString(MONTH_KEY, month); }, [month]);

    const summary = useMemo(() => summarize(rows, preset.fields), [rows, preset.fields]);
    const pushToast = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2500); };

    const handleMonthChange = useCallback((next: string) => {
        if (!next || next === month) return;
        setMonth(next);
        setSeed(`${preset.id}:${next}`);
        setPreset((p) => ({ ...p, closedDays: { ...p.closedDays, specificDates: [] } }));
    }, [month, preset.id]);

    const toggleClosed = (i: number) => setRows((prev) => prev.map((r, idx) => {
        if (idx !== i) return r;
        const next = !r.isClosed;
        const values = { ...r.values };
        if (next) Object.keys(values).forEach((k) => (values[k] = 0));
        return { ...r, isClosed: next, closedReason: next ? 'manual' : null, values };
    }));
    const setCell = (i: number, id: string, v: number) => setRows((prev) => prev.map((r, idx) => idx === i && !r.isClosed ? { ...r, values: { ...r.values, [id]: Math.max(0, v) } } : r));
    const setNote = (i: number, v: string) => setRows((prev) => prev.map((r, idx) => idx === i ? { ...r, note: v } : r));

    const updateField = (id: string, next: LedgerField) => setPreset((p) => ({ ...p, fields: p.fields.map((f) => (f.id === id ? next : f)) }));
    const addField = () => setPreset((p) => ({ ...p, fields: [...p.fields, { id: `e_${Date.now()}`, title: `Expense Head #${p.fields.length + 1}`, min: 1000, max: 2500, roundTo: DEFAULT_ROUND_TO }] }));
    const removeField = (id: string) => setPreset((p) => p.fields.length <= 1 ? p : ({ ...p, fields: p.fields.filter((f) => f.id !== id) }));

    const updateClosed = (rules: ClosedDayRules) => {
        setPreset((p) => ({ ...p, closedDays: rules }));
        setRows((prev) => reapplyClosures(prev, rules));
    };

    const regenerate = () => {
        setRows(generateMonth(preset, month, seed || `${preset.id}:${month}`));
        pushToast('Generated');
    };
    const clearAll = () => {
        setRows((prev) => prev.map((r) => ({ ...r, values: Object.fromEntries(preset.fields.map((f) => [f.id, 0])) })));
        pushToast('Cleared to ₹0');
    };

    const exportName = `Expenses_${month}`;
    const handleCsv = () => {
        downloadCsv(preset, rows, exportName, 'Expense Report', monthLabel(month));
        pushToast(`Exported ${exportName}.csv`);
    };
    const handleXls = () => {
        downloadXls(preset, rows, exportName, 'Expense Report', monthLabel(month), summary);
        pushToast(`Exported ${exportName}.xls`);
    };

    return (
        <div className="ledger-page min-h-screen w-full bg-primary-5 text-secondary box-pattern pb-16">
            <style>{`.ledger-page,.ledger-page *{scroll-snap-type:none!important;scroll-snap-align:none!important}`}</style>
            {toast && <Toast msg={toast} />}
            <Header
                title="Expense Ledger"
                businessName={preset.businessName}
                month={month}
                onMonthChange={handleMonthChange}
                onCsv={handleCsv}
                onXls={handleXls}
                onPrint={() => window.print()}
            />

            <main className="max-w-[1600px] mx-auto px-[var(--adaptive-padding)] pt-4 space-y-5">
                <ReportBanner
                    title="Expense Ledger"
                    businessName={preset.businessName}
                    villageWard={preset.villageWard}
                    month={month}
                    daysInMonth={summary.daysInMonth}
                    openDays={summary.openDays}
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 print:hidden">
                    <FieldEditor
                        open={openSec.fields} onToggle={() => setOpenSec((p) => ({ ...p, fields: !p.fields }))}
                        number="01" title="Expense Heads" accent="rose"
                        fields={preset.fields} onChange={updateField} onAdd={addField} onRemove={removeField}
                    />
                    <ClosedDaysPanel
                        open={openSec.closed} onToggle={() => setOpenSec((p) => ({ ...p, closed: !p.closed }))}
                        rules={preset.closedDays} onChange={updateClosed}
                        daysInMonth={summary.daysInMonth} openDays={summary.openDays} closedCount={summary.closedDays}
                    />
                    <div className="lg:col-span-2">
                        <GenerateStep
                            open={openSec.gen} onToggle={() => setOpenSec((p) => ({ ...p, gen: !p.gen }))}
                            seed={seed} onSeed={setSeed} onGenerate={regenerate} onClear={clearAll}
                            fields={preset.fields} openDays={summary.openDays}
                        />
                    </div>
                </div>

                <KpiRibbon label="Expense Total" summary={summary} accent="rose" />

                <section className="bg-primary-2 border border-primary-7 rounded-2xl overflow-hidden shadow-sm">
                    <LedgerTable
                        fields={preset.fields} rows={rows} summary={summary}
                        onCell={setCell} onNote={setNote} onToggle={toggleClosed}
                    />
                </section>
            </main>
        </div>
    );
}