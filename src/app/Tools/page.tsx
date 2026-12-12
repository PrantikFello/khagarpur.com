// src/app/Tools/page.tsx
import Link from 'next/link';
import { ShoppingCart, Wallet, ArrowRight } from 'lucide-react';

export const metadata = {
    title: 'Tools',
    description: 'Business tools for village enterprises.',
};

const tools = [
    {
        href: '/Tools/sales',
        title: 'Sales Ledger',
        desc: 'Randomized daily sales, closed-day rules, printable monthly totals.',
        icon: ShoppingCart,
        accent: 'emerald',
    },
    {
        href: '/Tools/expenses',
        title: 'Expense Ledger',
        desc: 'Randomized daily expenses, closed-day rules, printable monthly totals.',
        icon: Wallet,
        accent: 'rose',
    },
] as const;

export default function ToolsPage() {
    return (
        <div className="min-h-screen w-full bg-primary-5 text-secondary box-pattern px-[var(--adaptive-padding)] py-10">
            <div className="max-w-[900px] mx-auto space-y-8">
                <header className="space-y-2">
                    <div className="flex items-center gap-2 flex-wrap">
                        <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-secondary">
                            Tools
                        </h1>
                        <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-accent-primary/20 text-accent-primary border border-accent-primary/40">
                            Village Portal
                        </span>
                    </div>
                    <p className="text-sm text-secondary-5">
                        Business tools for village enterprises. Pick a tool below.
                    </p>
                </header>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {tools.map((t) => {
                        const Icon = t.icon;
                        const accentText = t.accent === 'emerald' ? 'text-emerald-500' : 'text-rose-500';
                        const accentBg = t.accent === 'emerald' ? 'bg-emerald-500/15' : 'bg-rose-500/15';
                        const accentBorder = t.accent === 'emerald' ? 'border-emerald-500/40' : 'border-rose-500/40';
                        return (
                            <li key={t.href}>
                                <Link
                                    href={t.href}
                                    className="group block h-full bg-primary-2 border border-primary-7 rounded-2xl p-5 hover:border-accent-primary transition-colors shadow-sm"
                                >
                                    <div className="flex items-start justify-between gap-3">
                                        <div className={`w-11 h-11 rounded-xl ${accentBg} ${accentText} ${accentBorder} border flex items-center justify-center`}>
                                            <Icon className="w-5 h-5" />
                                        </div>
                                        <ArrowRight className="w-4 h-4 text-secondary-5 group-hover:text-accent-primary group-hover:translate-x-0.5 transition-transform" />
                                    </div>
                                    <h2 className="mt-3 text-base font-extrabold text-secondary">
                                        {t.title}
                                    </h2>
                                    <p className="mt-1 text-xs text-secondary-5 leading-relaxed">
                                        {t.desc}
                                    </p>
                                </Link>
                            </li>
                        );
                    })}
                </ul>

                <p className="text-[11px] font-mono text-secondary-5 text-center pt-4 border-t border-primary-7">
                    More tools coming soon.
                </p>
            </div>
        </div>
    );
}