import type { ClosedDayRules, DayRow, DaySummary, LedgerField, LedgerPreset } from './types';

export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export const DEFAULT_ROUND_TO = 10;
export const MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
];

// ---------- format ----------
export function formatINR(v: number): string {
    const n = Number.isFinite(v) ? v : 0;
    return new Intl.NumberFormat('en-IN', {
        style: 'currency', currency: 'INR',
        minimumFractionDigits: 2, maximumFractionDigits: 2,
    }).format(n);
}

export function roundToStep(n: number, step: number): number {
    if (step <= 0) return Math.round(n);
    return Math.round(n / step) * step;
}

export function currentMonth(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** '2026-12' → 'December 2026' */
export function monthLabel(ym: string): string {
    const [y, m] = ym.split('-').map(Number);
    if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return ym;
    return `${MONTH_NAMES[m - 1]} ${y}`;
}

// ---------- rng ----------
export function createSeededRng(seed: string): () => number {
    if (!seed.trim()) return Math.random;
    let h = 2166136261 >>> 0;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    return () => {
        h += 0x6d2b79f5;
        let t = Math.imul(h ^ (h >>> 15), 1 | h);
        t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export function generateValue(f: LedgerField, rng: () => number): number {
    const lo = Math.min(f.min, f.max), hi = Math.max(f.min, f.max);
    return Math.max(0, roundToStep(lo + rng() * (hi - lo), f.roundTo));
}

// ---------- dates ----------
export function monthDates(ym: string) {
    const [y, m] = ym.split('-');
    const year = Number(y) || new Date().getFullYear();
    const monthIdx = Math.max(0, Math.min(11, (Number(m) || 1) - 1));
    const days = new Date(year, monthIdx + 1, 0).getDate();
    const out: { date: string; dayName: string; dayIdx: number }[] = [];
    for (let d = 1; d <= days; d++) {
        const dt = new Date(year, monthIdx, d);
        out.push({
            date: `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
            dayName: WEEKDAYS[dt.getDay()],
            dayIdx: dt.getDay(),
        });
    }
    return out;
}

export function closureFor(date: string, dayIdx: number, rules: ClosedDayRules) {
    if (rules.weekly[dayIdx]) return 'weekly' as const;
    if (rules.specificDates.includes(date)) return 'specific' as const;
    return null;
}

// ---------- generate ----------
export function generateMonth(preset: LedgerPreset, ym: string, seed: string): DayRow[] {
    const rng = createSeededRng(`${preset.id}:${ym}:${seed}`);
    return monthDates(ym).map((d, i) => {
        const closure = closureFor(d.date, d.dayIdx, preset.closedDays);
        const isClosed = closure !== null;
        const values: Record<string, number> = {};
        preset.fields.forEach((f) => (values[f.id] = isClosed ? 0 : generateValue(f, rng)));
        return {
            slNo: i + 1,
            date: d.date,
            dayName: d.dayName,
            isClosed,
            closedReason: closure,
            values,
            note: isClosed ? (closure === 'weekly' ? 'Weekly closure' : 'Specific closure') : '',
        };
    });
}

/** Re-apply closed-day rules to existing rows (keeps their values for open days). */
export function reapplyClosures(rows: DayRow[], rules: ClosedDayRules): DayRow[] {
    return rows.map((r) => {
        const idx = WEEKDAYS.indexOf(r.dayName);
        const closure = closureFor(r.date, idx, rules);
        const isClosed = closure !== null;
        if (isClosed) {
            const values: Record<string, number> = {};
            Object.keys(r.values).forEach((k) => (values[k] = 0));
            return {
                ...r, isClosed: true, closedReason: closure, values,
                note: r.note || (closure === 'weekly' ? 'Weekly closure' : 'Specific closure'),
            };
        }
        return { ...r, isClosed: false, closedReason: null };
    });
}

// ---------- summarize ----------
export function summarize(rows: DayRow[], fields: LedgerField[]): DaySummary {
    const openRows = rows.filter((r) => !r.isClosed);
    const openDays = Math.max(1, openRows.length);
    const perField: DaySummary['perField'] = {};
    fields.forEach((f) => {
        const total = rows.reduce((a, r) => a + (r.values[f.id] || 0), 0);
        perField[f.id] = { total, avg: total / openDays };
    });
    const grandTotal = fields.reduce((a, f) => a + (perField[f.id]?.total || 0), 0);
    return {
        daysInMonth: rows.length,
        openDays: openRows.length,
        closedDays: rows.length - openRows.length,
        perField,
        grandTotal,
        dailyAvg: grandTotal / openDays,
    };
}

// ---------- storage ----------
export function loadJson<T>(key: string, fallback: T): T {
    if (typeof window === 'undefined') return fallback;
    try { const raw = localStorage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; }
    catch { return fallback; }
}
export function saveJson(key: string, v: unknown) {
    if (typeof window === 'undefined') return;
    try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* quota */ }
}
export function loadString(key: string, fallback: string): string {
    if (typeof window === 'undefined') return fallback;
    try { return localStorage.getItem(key) || fallback; } catch { return fallback; }
}
export function saveString(key: string, v: string) {
    if (typeof window === 'undefined') return;
    try { localStorage.setItem(key, v); } catch { /* quota */ }
}

// ---------- CSV export ----------
export function downloadBlob(blob: Blob, fileName: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
}

export function toCsv(
    preset: LedgerPreset,
    rows: DayRow[],
    reportTitle: string,
    monthLabelText: string,
): string {
    const q = (s: string) => `"${String(s).replace(/"/g, '""')}"`;
    const lines: string[] = [];

    // Row 1: "<Report> — <Month Year>"
    lines.push(q(`${reportTitle} — ${monthLabelText}`));

    // Row 2: empty
    lines.push('');

    // Row 3: header
    const header = ['Sl.', 'Date', 'Day', 'Closed', ...preset.fields.map((f) => f.title), 'Total', 'Notes'];
    lines.push(header.map(q).join(','));

    // Row 4+: data
    rows.forEach((r) => {
        const rowTotal = preset.fields.reduce((a, f) => a + (r.values[f.id] || 0), 0);
        const vals = [
            r.slNo,
            r.date,
            r.dayName,
            r.isClosed ? 'Yes' : 'No',
            ...preset.fields.map((f) => (r.values[f.id] || 0).toFixed(2)),
            rowTotal.toFixed(2),
            q(r.note || ''),
        ];
        lines.push(vals.join(','));
    });

    return '\uFEFF' + lines.join('\n');
}

export function downloadCsv(
    preset: LedgerPreset,
    rows: DayRow[],
    fileName: string,
    reportTitle: string,
    monthLabelText: string,
) {
    const csv = toCsv(preset, rows, reportTitle, monthLabelText);
    downloadBlob(new Blob([csv], { type: 'text/csv;charset=utf-8;' }), `${fileName}.csv`);
}

// ---------- LibreOffice Calc (.xls / SpreadsheetML) export ----------
export function toXls(
    preset: LedgerPreset,
    rows: DayRow[],
    reportTitle: string,
    monthLabelText: string,
    summary: DaySummary,
): string {
    const esc = (s: string) =>
        String(s)
            .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');

    // ---- header columns ----
    const headerCols = ['Sl.', 'Date', 'Day', 'Closed', ...preset.fields.map((f) => f.title), 'Total', 'Notes'];
    const colCount = headerCols.length;

    // ---- cells ----
    const cell = (
        style: string,
        type: 'String' | 'Number',
        v: string | number,
        extra = '',
    ) =>
        `<Cell ss:StyleID="${style}"${extra}><Data ss:Type="${type}">${typeof v === 'number' ? v : esc(String(v))
        }</Data></Cell>`;

    // header row
    const headerRow = headerCols.map((h) => cell('sHeader', 'String', h)).join('');

    // data rows (solid borders via sCenter/sDate/sCurrency/sText styles)
    const dataRows = rows
        .map((r) => {
            const rowTotal = preset.fields.reduce((a, f) => a + (r.values[f.id] || 0), 0);
            const cells = [
                cell('sCenter', 'Number', r.slNo),
                cell('sDate', 'String', r.date),
                cell('sCenter', 'String', r.dayName),
                cell('sCenter', 'String', r.isClosed ? 'Yes' : 'No'),
                ...preset.fields.map((f) => cell('sCurrency', 'Number', r.values[f.id] || 0)),
                cell('sCurrencyBold', 'Number', rowTotal),
                cell('sText', 'String', r.note || ''),
            ].join('');
            return `<Row ss:Height="18">${cells}</Row>`;
        })
        .join('');

    // TOTALS row (Σ)
    const totalsCells = [
        cell('sTotalLabel', 'String', `Σ  TOTALS (${summary.daysInMonth} days · ${summary.openDays} open)`, ' ss:MergeAcross="3"'),
        ...preset.fields.map((f) => cell('sTotalValue', 'Number', summary.perField[f.id]?.total || 0)),
        cell('sTotalValue', 'Number', summary.grandTotal),
        cell('sTotalLabel', 'String', ''),
    ].join('');
    const totalsRow = `<Row ss:Height="20">${totalsCells}</Row>`;

    // AVERAGE row (μ)
    const avgCells = [
        cell('sAvgLabel', 'String', `μ  DAILY AVG (÷ ${summary.openDays || 1} open days)`, ' ss:MergeAcross="3"'),
        ...preset.fields.map((f) => cell('sAvgValue', 'Number', summary.perField[f.id]?.avg || 0)),
        cell('sAvgValue', 'Number', summary.dailyAvg),
        cell('sAvgLabel', 'String', ''),
    ].join('');
    const avgRow = `<Row ss:Height="18">${avgCells}</Row>`;

    // ---- explicit column widths (A4 portrait; total ≈ 190 mm printable) ----
    const colWidths: { w: number }[] = [
        { w: 34 },   // Sl.
        { w: 90 },   // Date
        { w: 46 },   // Day
        { w: 50 },   // Closed
        ...preset.fields.map(() => ({ w: 80 })),
        { w: 90 },   // Total
        { w: 150 },  // Notes
    ];
    const colWidthsXml = colWidths
        .map((c) => `<Column ss:AutoFitWidth="0" ss:Width="${c.w}"/>`)
        .join('');

    // ---- page setup for A4 portrait ----
    const pageSetup = `
        <PageSetup>
            <Layout x:Orientation="Portrait"/>
            <Header x:Margin="0.3"/>
            <Footer x:Margin="0.3"/>
            <PageMargins x:Bottom="0.6" x:Left="0.4" x:Right="0.4" x:Top="0.6"/>
        </PageSetup>
        <PrintOptions>
            <Layout x:Orientation="Portrait" x:CenterHorizontal="1"/>
            <Header x:Margin="0.3"/>
            <Footer x:Margin="0.3"/>
            <PageMargins x:Bottom="0.6" x:Left="0.4" x:Right="0.4" x:Top="0.6"/>
            <FitToPage/>
            <Scale>100</Scale>
            <ValidPrinterInfo/>
            <PaperSizeIndex>9</PaperSizeIndex>
        </PrintOptions>
        <WorksheetOptions xmlns="urn:schemas-microsoft-com:office:excel">
            <PageSetup>
                <Layout x:Orientation="Portrait"/>
                <PageMargins x:Bottom="0.6" x:Left="0.4" x:Right="0.4" x:Top="0.6"/>
            </PageSetup>
            <Print>
                <ValidPrinterInfo/>
                <PaperSizeIndex>9</PaperSizeIndex>
            </Print>
            <FitToPage/>
            <Selected/>
            <FreezePanes/>
            <FrozenNoSplit/>
            <SplitHorizontal>2</SplitHorizontal>
            <TopRowBottomPane>2</TopRowBottomPane>
            <ActivePane>2</ActivePane>
        </WorksheetOptions>`;

    return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
    xmlns:o="urn:schemas-microsoft-com:office:office"
    xmlns:x="urn:schemas-microsoft-com:office:excel"
    xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
<Styles>
    <Style ss:ID="Default" ss:Name="Normal">
        <Alignment ss:Vertical="Center"/>
        <Font ss:FontName="Liberation Sans" ss:Size="10"/>
    </Style>

    <!-- Title block: NO borders -->
    <Style ss:ID="sTitle">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Font ss:FontName="Liberation Sans" ss:Size="14" ss:Bold="1"/>
    </Style>
    <Style ss:ID="sSubtitle">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Font ss:FontName="Liberation Sans" ss:Size="10" ss:Italic="1" ss:Color="#444444"/>
    </Style>
    <Style ss:ID="sSpacer"/>

    <!-- Header row: dark bg, white text, solid border -->
    <Style ss:ID="sHeader">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
        <Font ss:FontName="Liberation Sans" ss:Size="10" ss:Bold="1" ss:Color="#FFFFFF"/>
        <Interior ss:Color="#0F172A" ss:Pattern="Solid"/>
    </Style>

    <!-- Data cells: solid borders, centered -->
    <Style ss:ID="sCenter">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
        <Font ss:FontName="Liberation Sans" ss:Size="10"/>
    </Style>
    <Style ss:ID="sDate">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
        <Font ss:FontName="Liberation Mono" ss:Size="9"/>
    </Style>
    <Style ss:ID="sCurrency">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
        <NumberFormat ss:Format='"₹"#,##0.00'/>
    </Style>
    <Style ss:ID="sCurrencyBold">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
        <Font ss:FontName="Liberation Sans" ss:Size="10" ss:Bold="1"/>
        <NumberFormat ss:Format='"₹"#,##0.00'/>
    </Style>
    <Style ss:ID="sText">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
    </Style>

    <!-- Totals row -->
    <Style ss:ID="sTotalLabel">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="2"/>
        </Borders>
        <Font ss:FontName="Liberation Sans" ss:Size="10" ss:Bold="1" ss:Color="#065F46"/>
        <Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="sTotalValue">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Double" ss:Weight="3"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="2"/>
        </Borders>
        <Font ss:FontName="Liberation Sans" ss:Size="10" ss:Bold="1" ss:Color="#065F46"/>
        <Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/>
        <NumberFormat ss:Format='"₹"#,##0.00'/>
    </Style>

    <!-- Average row -->
    <Style ss:ID="sAvgLabel">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
        <Font ss:FontName="Liberation Sans" ss:Size="9" ss:Italic="1" ss:Color="#374151"/>
        <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="sAvgValue">
        <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
        <Borders>
            <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Left"   ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Right"  ss:LineStyle="Continuous" ss:Weight="1"/>
            <Border ss:Position="Top"    ss:LineStyle="Continuous" ss:Weight="1"/>
        </Borders>
        <Font ss:FontName="Liberation Sans" ss:Size="9" ss:Italic="1" ss:Color="#374151"/>
        <Interior ss:Color="#F1F5F9" ss:Pattern="Solid"/>
        <NumberFormat ss:Format='"₹"#,##0.00'/>
    </Style>
</Styles>

<Worksheet ss:Name="${esc(reportTitle)}">
    <Table>
        ${colWidthsXml}

        <!-- Title block (NO borders) -->
        <Row ss:Height="26">
            <Cell ss:StyleID="sTitle" ss:MergeAcross="${colCount - 1}">
                <Data ss:Type="String">${esc(reportTitle)} — ${esc(monthLabelText)}</Data>
            </Cell>
        </Row>
        <Row ss:Height="18">
            <Cell ss:StyleID="sSubtitle" ss:MergeAcross="${colCount - 1}">
                <Data ss:Type="String">${esc(preset.businessName)}${preset.villageWard ? ' · ' + esc(preset.villageWard) : ''}</Data>
            </Cell>
        </Row>
        <Row ss:Height="8"><Cell ss:StyleID="sSpacer"/></Row>

        <!-- Header row (borders, centered) -->
        <Row ss:Height="24">${headerRow}</Row>

        <!-- Data rows (borders, centered) -->
        ${dataRows}

        <!-- Totals + Averages (borders, centered) -->
        ${totalsRow}
        ${avgRow}
    </Table>

    ${pageSetup}
</Worksheet>
</Workbook>`;
}

export function downloadXls(
    preset: LedgerPreset,
    rows: DayRow[],
    fileName: string,
    reportTitle: string,
    monthLabelText: string,
    summary: DaySummary,
) {
    const xml = toXls(preset, rows, reportTitle, monthLabelText, summary);
    downloadBlob(
        new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' }),
        `${fileName}.xls`,
    );
}