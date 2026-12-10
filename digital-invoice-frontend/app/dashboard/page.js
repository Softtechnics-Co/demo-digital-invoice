"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import AppShell from "@/components/layout/AppShell";
import { apiFetch } from "@/lib/api";

const TZ = "Asia/Karachi";

const QUICK_ACCESS = [
  { label: "Customer", href: "/setups/customer", icon: "users", tile: "bg-blue-200 border-blue-300", chip: "text-blue-800" },
  { label: "Product Category", href: "/setups/category", icon: "grid", tile: "bg-violet-200 border-violet-300", chip: "text-violet-800" },
  { label: "Product", href: "/setups/inventory", icon: "box", tile: "bg-cyan-200 border-cyan-300", chip: "text-cyan-800" },
  { label: "Sale Tax Invoice", href: "/sale/digital-invoicing", icon: "doc", tile: "bg-indigo-200 border-indigo-300", chip: "text-indigo-800" },
];

const REPORTS = [
  { label: "Ledger Report", href: "/reports/ledger" },
  { label: "Party Ledger Report", href: "/reports/party-ledger" },
  { label: "Outstanding Report", href: "/reports/outstanding" },
  { label: "Sale Tax Report", href: "/reports/sale-tax" },
];

const rs = (n) =>
  new Intl.NumberFormat("en-PK", { style: "currency", currency: "PKR", maximumFractionDigits: 0 })
    .format(Number(n) || 0)
    .replace("PKR", "Rs.");

const fmtNum = (n) => (Number(n) || 0).toLocaleString("en-PK");

const timeText = (d) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).format(d);

const dateText = (d) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "2-digit", month: "short", year: "numeric" }).format(d);

function useLiveClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

const PATHS = {
  doc: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  money: "M12 8c-2.2 0-4 .9-4 2s1.8 2 4 2 4 .9 4 2-1.8 2-4 2m0-8V6m0 10v2m9-4a9 9 0 11-18 0 9 9 0 0118 0z",
  clock: "M12 6v6l4 2m6-2a10 10 0 11-20 0 10 10 0 0120 0z",
  users: "M17 20h5v-2a4 4 0 00-3-3.87M9 20H4v-2a4 4 0 013-3.87m6-4.13a4 4 0 11-8 0 4 4 0 018 0zm6 0a3 3 0 11-6 0 3 3 0 016 0z",
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  box: "M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10",
  chart: "M3 17l6-6 4 4 8-8",
  book: "M4 19.5A2.5 2.5 0 016.5 17H20V3H6.5A2.5 2.5 0 004 5.5v14zM4 19.5A2.5 2.5 0 006.5 22H20v-5",
  chevron: "M9 5l7 7-7 7",
  bolt: "M13 2L3 14h9l-1 8 10-12h-9l1-8z",
};

function Icon({ name, className = "h-5 w-5" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

function BannerIllustration() {
  return (
    <svg viewBox="0 0 260 160" className="h-20 w-36 shrink-0 md:h-24 md:w-44" aria-hidden="true">
      <rect x="18" y="88" width="72" height="44" rx="6" fill="#1E3A8A" opacity="0.55" />
      <rect x="70" y="10" width="110" height="140" rx="10" fill="#EFF6FF" />
      <rect x="70" y="10" width="110" height="28" rx="10" fill="#3B82F6" />
      <text x="125" y="29" textAnchor="middle" fontSize="12" fontWeight="700" fill="white" fontFamily="sans-serif">INVOICE</text>
      <rect x="84" y="52" width="82" height="6" rx="3" fill="#BFDBFE" />
      <rect x="84" y="66" width="62" height="6" rx="3" fill="#BFDBFE" />
      <rect x="84" y="80" width="72" height="6" rx="3" fill="#BFDBFE" />
      <rect x="84" y="104" width="82" height="14" rx="4" fill="#1E40AF" opacity="0.25" />
      <circle cx="185" cy="120" r="24" fill="#22C55E" />
      <path d="M174 120l8 8 14-16" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Banner() {
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-600 via-blue-600 to-indigo-700 px-5 py-4 text-white shadow-[0_8px_24px_rgba(37,99,235,0.3)] md:px-7 md:py-5">
      <div className="relative z-10 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold tracking-tight md:text-2xl">Digital Invoicing Software</h2>
          <p className="mt-1 text-sm text-blue-100 md:text-base">Invoice • Track • Grow</p>
          <Link
            href="/sale/digital-invoicing"
            className="mt-3 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-md transition hover:-translate-y-0.5"
          >
            Create Invoice <span aria-hidden="true">→</span>
          </Link>
        </div>
        <BannerIllustration />
      </div>
      <div className="pointer-events-none absolute -right-10 -top-10 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
    </div>
  );
}

const KPI_TONES = {
  blue: { card: "bg-blue-200 border-blue-300", icon: "bg-white text-blue-800", icoName: "doc" },
  green: { card: "bg-emerald-200 border-emerald-300", icon: "bg-white text-emerald-800", icoName: "chart" },
  orange: { card: "bg-orange-200 border-orange-300", icon: "bg-white text-orange-800", icoName: "clock" },
  purple: { card: "bg-violet-200 border-violet-300", icon: "bg-white text-violet-800", icoName: "users" },
};

function KpiCard({ label, value, tone }) {
  const t = KPI_TONES[tone];
  return (
    <div className={`rounded-2xl border p-5 shadow-sm ${t.card}`}>
      <div className="flex items-center gap-3">
        <div className={`flex h-10 w-10 items-center justify-center rounded-xl shadow-sm ${t.icon}`}>
          <Icon name={t.icoName} />
        </div>
        <p className="text-sm font-medium text-slate-700">{label}</p>
      </div>
      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">{value}</p>
    </div>
  );
}

export default function DashboardPage() {
  const now = useLiveClock();
  const [summary, setSummary] = useState(null);
  const [customerCount, setCustomerCount] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.all([
      apiFetch("/api/dashboard/summary"),
      apiFetch("/api/customers").catch(() => []),
    ])
      .then(([s, cust]) => {
        if (!alive) return;
        setSummary(s);
        setCustomerCount(Array.isArray(cust) ? cust.length : null);
      })
      .catch((e) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, []);

  const sc = summary?.statusCounts || {};
  const pending = (sc.sent || 0) + (sc.draft || 0);

  const kpis = [
    { label: "Total Invoices", value: summary ? fmtNum(summary.totalCount) : "—", tone: "blue" },
    { label: "Total Sales", value: summary ? rs(summary.totalSales) : "—", tone: "green" },
    { label: "Pending Invoices", value: summary ? fmtNum(pending) : "—", tone: "orange" },
    { label: "Customers", value: customerCount === null ? "—" : fmtNum(customerCount), tone: "purple" },
  ];

  return (
    <AppShell>
      <div className="space-y-6">
        {/* Banner */}
        <Banner />

        {/* Header */}
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <h1 className="text-2xl font-bold text-slate-900">Dashboard</h1>
          <div className="text-right">
            <p className="font-mono text-xl font-semibold tabular-nums text-slate-900">{timeText(now)}</p>
            <p className="flex items-center justify-end gap-2 text-xs text-slate-500">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              {dateText(now)} · PKT
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            Dashboard load nahi ho saka: {error}
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpis.map((k) => (
            <KpiCard key={k.label} label={k.label} value={k.value} tone={k.tone} />
          ))}
        </div>

        {/* Quick Access + Reports */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center gap-2">
              <Icon name="bolt" className="h-5 w-5 text-amber-500" />
              <h2 className="font-semibold text-slate-900">Quick Access</h2>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {QUICK_ACCESS.map((q) => (
                <Link
                  key={q.label}
                  href={q.href}
                  className={`flex flex-col items-center gap-3 rounded-xl border p-6 text-center transition hover:-translate-y-0.5 hover:shadow-md ${q.tile}`}
                >
                  <div className={`flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm ${q.chip}`}>
                    <Icon name={q.icon} />
                  </div>
                  <span className="text-sm font-medium text-slate-800">{q.label}</span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Icon name="chart" className="h-5 w-5 text-emerald-600" />
                <h2 className="font-semibold text-slate-900">Reports</h2>
              </div>
              <Link href="/reports" className="text-sm font-medium text-violet-600 hover:underline">View All →</Link>
            </div>
            <ul className="divide-y divide-slate-100">
              {REPORTS.map((r) => (
                <li key={r.label}>
                  <Link href={r.href} className="flex items-center justify-between py-3.5 text-sm font-medium text-slate-700 hover:text-violet-600">
                    <span className="flex items-center gap-3">
                      <Icon name="book" className="h-4 w-4 text-slate-400" />
                      {r.label}
                    </span>
                    <Icon name="chevron" className="h-4 w-4 text-slate-400" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </AppShell>
  );
}