import React, { useMemo, useState } from "react";
import { DashboardStats, Receipt } from "../types";
import { formatCurrency, formatDate } from "../utils";
import { Download, FileText, ReceiptText, ShoppingBag, TrendingUp, Users } from "lucide-react";
import Divider from "./Divider";

interface DashboardProps {
  stats: DashboardStats | null;
  receipts: Receipt[];
  currencySymbol: string;
  onSelectReceipt: (receipt: Receipt) => void;
  onNavigateToReceipts: () => void;
}

type Period = "week" | "month" | "year" | "all";

const periods: { value: Period; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
  { value: "all", label: "All time" },
];

function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

function parseDate(s?: string): Date | null {
  if (!s) return null;
  const d = new Date(`${s}T00:00:00`);
  return isNaN(d.getTime()) ? null : d;
}

function fmtShort(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

interface Bucket {
  key: string;
  label: string;
  total: number;
}

export default function Dashboard({ receipts, currencySymbol, onSelectReceipt, onNavigateToReceipts }: DashboardProps) {
  const [period, setPeriod] = useState<Period>("month");

  const today = useMemo(() => startOfDay(new Date()), []);

  const { filtered, buckets, rangeLabel } = useMemo(() => {
    const inRange = (r: Receipt) => {
      const d = parseDate(r.issueDate);
      if (!d) return period === "all";
      if (period === "week") return d.getTime() >= today.getTime() - 6 * 864e5 && d.getTime() <= today.getTime();
      if (period === "month") return d.getTime() >= today.getTime() - 29 * 864e5 && d.getTime() <= today.getTime();
      if (period === "year") return d >= new Date(today.getFullYear(), 0, 1) && d <= today;
      return true;
    };

    const list = receipts.filter(inRange);

    const sumBy = (keyOf: (d: Date) => string) => {
      const map = new Map<string, number>();
      list.forEach((r) => {
        const d = parseDate(r.issueDate);
        if (!d) return;
        const k = keyOf(d);
        map.set(k, (map.get(k) || 0) + (Number(r.total) || 0));
      });
      return map;
    };

    let buckets: Bucket[] = [];
    let rangeLabel = "";
    if (period === "week") {
      const days = Array.from({ length: 7 }, (_, i) => new Date(today.getTime() - (6 - i) * 864e5));
      const sums = sumBy((d) => d.toISOString().slice(0, 10));
      buckets = days.map((d) => ({
        key: d.toISOString().slice(0, 10),
        label: d.toLocaleDateString("en-US", { weekday: "short" }).slice(0, 3),
        total: sums.get(d.toISOString().slice(0, 10)) || 0,
      }));
      rangeLabel = `${fmtShort(days[0])} – ${fmtShort(today)}`;
    } else if (period === "month") {
      const days = Array.from({ length: 30 }, (_, i) => new Date(today.getTime() - (29 - i) * 864e5));
      const sums = sumBy((d) => d.toISOString().slice(0, 10));
      buckets = days.map((d, i) => ({
        key: d.toISOString().slice(0, 10),
        label: i === 0 || i === 14 || i === days.length - 1 ? String(d.getDate()) : "",
        total: sums.get(d.toISOString().slice(0, 10)) || 0,
      }));
      rangeLabel = `${fmtShort(days[0])} – ${fmtShort(today)}`;
    } else if (period === "year") {
      const sums = sumBy((d) => `${d.getFullYear()}-${d.getMonth()}`);
      buckets = Array.from({ length: today.getMonth() + 1 }, (_, m) => {
        const d = new Date(today.getFullYear(), m, 1);
        return { key: `${today.getFullYear()}-${m}`, label: d.toLocaleDateString("en-US", { month: "short" }), total: sums.get(`${today.getFullYear()}-${m}`) || 0 };
      });
      rangeLabel = `Jan – ${today.toLocaleDateString("en-US", { month: "short" })} ${today.getFullYear()}`;
    } else {
      const sums = sumBy((d) => `${d.getFullYear()}-${d.getMonth()}`);
      const keys = Array.from(sums.keys()).sort();
      buckets = keys.slice(-12).map((k) => {
        const [y, m] = k.split("-").map(Number);
        const d = new Date(y, m, 1);
        return { key: k, label: d.toLocaleDateString("en-US", { month: "short" }), total: sums.get(k) || 0 };
      });
      rangeLabel = buckets.length ? `${buckets[0].label} ${new Date().getFullYear()} – present` : "All time";
    }

    return { filtered: list, buckets, rangeLabel };
  }, [receipts, period, today]);

  const kpis = useMemo(() => {
    let collected = 0;
    let outstanding = 0;
    let sales = 0;
    filtered.forEach((r) => {
      const amt = Number(r.total) || 0;
      sales += amt;
      if (r.paymentStatus === "paid") collected += amt;
      else outstanding += amt;
    });
    return {
      collected,
      outstanding,
      sales,
      count: filtered.length,
      avg: filtered.length ? sales / filtered.length : 0,
    };
  }, [filtered]);

  const statusRows = useMemo(() => {
    const defs = [
      { key: "paid", label: "Paid" },
      { key: "pending", label: "Pending" },
      { key: "overdue", label: "Overdue" },
    ] as const;
    return defs.map((def) => {
      const rows = filtered.filter((r) => r.paymentStatus === def.key);
      return {
        ...def,
        count: rows.length,
        amount: rows.reduce((s, r) => s + (Number(r.total) || 0), 0),
        pct: filtered.length ? Math.round((rows.length / filtered.length) * 100) : 0,
      };
    });
  }, [filtered]);

  const methodRows = useMemo(() => {
    const map = new Map<string, { amount: number; count: number }>();
    filtered.forEach((r) => {
      const m = r.paymentMethod || "Cash";
      const cur = map.get(m) || { amount: 0, count: 0 };
      cur.amount += Number(r.total) || 0;
      cur.count += 1;
      map.set(m, cur);
    });
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.amount - a.amount);
  }, [filtered]);

  const topCustomers = useMemo(() => {
    const map = new Map<string, number>();
    filtered.forEach((r) => {
      const name = r.customerName?.trim() || "Walk-in customer";
      map.set(name, (map.get(name) || 0) + (Number(r.total) || 0));
    });
    return Array.from(map.entries())
      .map(([name, total]) => ({ name, total }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 5);
  }, [filtered]);

  const topProducts = useMemo(() => {
    const map = new Map<string, { revenue: number; qty: number }>();
    filtered.forEach((r) =>
      (r.items || []).forEach((item) => {
        const name = item.name?.trim() || "Item";
        const cur = map.get(name) || { revenue: 0, qty: 0 };
        cur.revenue += Number(item.total) || (Number(item.quantity) || 0) * (Number(item.price) || 0);
        cur.qty += Number(item.quantity) || 0;
        map.set(name, cur);
      })
    );
    return Array.from(map.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [filtered]);

  const recent = useMemo(
    () =>
      [...filtered].sort((a, b) => (parseDate(b.issueDate)?.getTime() || 0) - (parseDate(a.issueDate)?.getTime() || 0)).slice(0, 3),
    [filtered]
  );

  const maxBucket = Math.max(0, ...buckets.map((b) => b.total));

  const exportCsv = () => {
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = [
      ["Receipt #", "Date", "Customer", "Items", "Payment method", "Status", "Total"],
      ...filtered.map((r) => [
        r.receiptNumber,
        r.issueDate,
        r.customerName || "Walk-in customer",
        (r.items || []).length,
        r.paymentMethod || "Cash",
        r.paymentStatus,
        (Number(r.total) || 0).toFixed(2),
      ]),
    ];
    const csv = rows.map((row) => row.map(esc).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `billflow-sales-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };

  const cardStyle = { background: "var(--surface)", borderColor: "var(--line)" } as const;
  const ink = "var(--ink)";
  const muted = "var(--muted)";

  if (receipts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed px-5 py-12 text-center" style={cardStyle}>
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
          <TrendingUp className="h-6 w-6" />
        </div>
        <h3 className="mt-4 text-[16px] font-extrabold" style={{ color: ink }}>No sales data yet</h3>
        <p className="mx-auto mt-1 max-w-[280px] text-[12px] leading-relaxed" style={{ color: muted }}>
          Once you issue receipts, your sales report builds itself here — trends, top customers, and what’s still owed.
        </p>
        <button
          type="button"
          onClick={onNavigateToReceipts}
          className="tap-target mt-5 rounded-full px-5 py-2.5 text-[13px] font-bold"
          style={{ background: "var(--ink)", color: "var(--canvas)" }}
        >
          View receipts
        </button>
      </div>
    );
  }

  const kpiCard = (label: string, value: string, sub: string) => (
    <div className="rounded-2xl border p-4" style={cardStyle}>
      <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: muted }}>{label}</p>
      <p className="mt-1.5 truncate font-mono text-[19px] font-extrabold tracking-tight" style={{ color: ink }}>{value}</p>
      <p className="mt-0.5 text-[11px]" style={{ color: muted }}>{sub}</p>
    </div>
  );

  const emptyNote = (
    <p className="py-6 text-center text-[12px]" style={{ color: muted }}>No sales in this period yet.</p>
  );

  return (
    <div className="space-y-4 pb-2">
      {/* Header + period switch */}
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-[24px] font-extrabold leading-tight tracking-[-0.04em]" style={{ color: ink }}>Sales report</h2>
            <p className="mt-0.5 text-[12px]" style={{ color: muted }}>{rangeLabel}</p>
          </div>
          <button
            type="button"
            onClick={exportCsv}
            disabled={filtered.length === 0}
            className="flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-2.5 text-[12px] font-bold transition active:scale-95 disabled:opacity-40"
            style={{ background: "var(--surface)", borderColor: "var(--line)", color: ink }}
          >
            <Download className="h-4 w-4" /> CSV
          </button>
        </div>
        <div className="mt-3 grid grid-cols-4 gap-1.5 rounded-2xl border p-1.5" style={cardStyle} role="tablist" aria-label="Report period">
          {periods.map((p) => {
            const active = period === p.value;
            return (
              <button
                key={p.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setPeriod(p.value)}
                className="tap-target rounded-xl text-[12px] font-bold transition active:scale-95"
                style={{
                  background: active ? "var(--accent)" : "transparent",
                  color: active ? "var(--accent-ink)" : muted,
                }}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 gap-3">
        {kpiCard("Collected", formatCurrency(kpis.collected, currencySymbol), "Paid receipts")}
        {kpiCard("Outstanding", formatCurrency(kpis.outstanding, currencySymbol), "Pending + overdue")}
        {kpiCard("Receipts", String(kpis.count), "Issued in period")}
        {kpiCard("Avg. receipt", formatCurrency(kpis.avg, currencySymbol), "Per receipt")}
      </div>

      {/* Sales trend */}
      <section className="rounded-2xl border p-5" style={cardStyle}>
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-[15px] font-extrabold" style={{ color: ink }}>
            {period === "week" || period === "month" ? "Sales by day" : "Sales by month"}
          </h3>
          <p className="shrink-0 font-mono text-[13px] font-bold" style={{ color: muted }}>
            Peak {formatCurrency(maxBucket, currencySymbol)}
          </p>
        </div>
        {buckets.length === 0 || kpis.sales === 0 ? (
          emptyNote
        ) : (
          <>
            <div className="mt-4 flex h-36 items-end gap-1">
              {buckets.map((b) => (
                <div key={b.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end" title={`${b.label}: ${formatCurrency(b.total, currencySymbol)}`}>
                  <div
                    className="w-full max-w-6 rounded-t-md transition-all"
                    style={{
                      height: `${b.total > 0 ? Math.max(4, Math.round((b.total / (maxBucket || 1)) * 144)) : 3}px`,
                      background: b.total > 0 ? "var(--accent)" : "var(--line)",
                      opacity: b.total > 0 ? (b.total === maxBucket ? 1 : 0.55) : 1,
                    }}
                  />
                </div>
              ))}
            </div>
            <div className="mt-1.5 flex gap-1">
              {buckets.map((b) => (
                <div key={b.key} className="min-w-0 flex-1 text-center text-[9px]" style={{ color: muted }}>
                  {b.label}
                </div>
              ))}
            </div>
          </>
        )}
      </section>

      {/* Payment status */}
      <section className="rounded-2xl border p-5" style={cardStyle}>
        <h3 className="text-[15px] font-extrabold" style={{ color: ink }}>Payment status</h3>
        <p className="mt-0.5 text-[12px]" style={{ color: muted }}>
          {filtered.length
            ? `${statusRows[0].pct}% of receipts are paid`
            : "Nothing issued in this period"}
        </p>
        <div className="mt-4 flex h-3 w-full overflow-hidden rounded-full" style={{ background: "var(--canvas)" }}>
          {statusRows.map((s, i) => (
            <div
              key={s.key}
              style={{ width: `${s.pct}%`, background: i === 0 ? "var(--accent)" : i === 1 ? "#c3c7d1" : "#e4e7ee" }}
              title={`${s.label}: ${s.pct}%`}
            />
          ))}
        </div>
        <div className="mt-4 space-y-2.5">
          {statusRows.map((s) => (
            <div key={s.key} className="flex items-center justify-between gap-3 text-[13px]">
              <span className="font-semibold capitalize" style={{ color: ink }}>
                {s.label} <span style={{ color: muted }}>· {s.count}</span>
              </span>
              <span className="font-mono font-bold" style={{ color: ink }}>{formatCurrency(s.amount, currencySymbol)}</span>
            </div>
          ))}
        </div>
      </section>

      {/* Payment methods */}
      <section className="rounded-2xl border p-5" style={cardStyle}>
        <h3 className="text-[15px] font-extrabold" style={{ color: ink }}>How customers pay</h3>
        {methodRows.length === 0 ? (
          emptyNote
        ) : (
          <div className="mt-4 space-y-3.5">
            {methodRows.map((m) => (
              <div key={m.name}>
                <div className="flex items-baseline justify-between gap-3 text-[13px]">
                  <span className="min-w-0 truncate font-semibold" style={{ color: ink }}>
                    {m.name} <span style={{ color: muted }}>· {m.count}</span>
                  </span>
                  <span className="shrink-0 font-mono font-bold" style={{ color: ink }}>{formatCurrency(m.amount, currencySymbol)}</span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--canvas)" }}>
                  <div
                    className="h-full rounded-full"
                    style={{ width: `${methodRows[0].amount ? Math.round((m.amount / methodRows[0].amount) * 100) : 0}%`, background: "var(--accent)" }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Divider />

      {/* Top customers */}
      <section className="rounded-2xl border p-5" style={cardStyle}>
        <div className="flex items-center gap-2">
          <Users className="h-4 w-4" style={{ color: "var(--accent)" }} />
          <h3 className="text-[15px] font-extrabold" style={{ color: ink }}>Top customers</h3>
        </div>
        {topCustomers.length === 0 ? (
          emptyNote
        ) : (
          <div className="mt-4 space-y-3">
            {topCustomers.map((c, i) => (
              <div key={c.name} className="flex items-center gap-3">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[11px] font-extrabold uppercase" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                  {c.name.slice(0, 2)}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] font-bold" style={{ color: ink }} title={c.name}>
                  <span style={{ color: muted }}>{i + 1}. </span>{c.name}
                </span>
                <span className="shrink-0 font-mono text-[13px] font-bold" style={{ color: ink }}>{formatCurrency(c.total, currencySymbol)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Top products */}
      <section className="rounded-2xl border p-5" style={cardStyle}>
        <div className="flex items-center gap-2">
          <ShoppingBag className="h-4 w-4" style={{ color: "var(--accent)" }} />
          <h3 className="text-[15px] font-extrabold" style={{ color: ink }}>Top items</h3>
        </div>
        {topProducts.length === 0 ? (
          emptyNote
        ) : (
          <div className="mt-4 space-y-3">
            {topProducts.map((p, i) => (
              <div key={p.name} className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate text-[13px] font-bold" style={{ color: ink }} title={p.name}>
                  <span style={{ color: muted }}>{i + 1}. </span>{p.name}
                  <span className="font-medium" style={{ color: muted }}> · sold {p.qty}</span>
                </span>
                <span className="shrink-0 font-mono text-[13px] font-bold" style={{ color: ink }}>{formatCurrency(p.revenue, currencySymbol)}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Recent in period */}
      <section className="rounded-2xl border p-5" style={cardStyle}>
        <div className="flex items-center justify-between">
          <h3 className="text-[15px] font-extrabold" style={{ color: ink }}>Recent in period</h3>
          <button type="button" onClick={onNavigateToReceipts} className="text-[12px] font-bold" style={{ color: "var(--accent)" }}>
            View all
          </button>
        </div>
        {recent.length === 0 ? (
          emptyNote
        ) : (
          <div className="mt-3 space-y-1">
            {recent.map((r) => (
              <button
                key={r.receiptId || r.receiptNumber}
                type="button"
                onClick={() => onSelectReceipt(r)}
                className="tap-target flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition active:bg-[var(--canvas)]"
              >
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--canvas)", color: muted }}>
                  <ReceiptText className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-bold" style={{ color: ink }}>{r.customerName || "Walk-in customer"}</span>
                  <span className="block text-[11px]" style={{ color: muted }}>{formatDate(r.issueDate)} · {r.receiptNumber}</span>
                </span>
                <span className="shrink-0 font-mono text-[13px] font-bold" style={{ color: ink }}>{formatCurrency(r.total, r.currency || currencySymbol)}</span>
              </button>
            ))}
          </div>
        )}
        <p className="flex items-center gap-1.5 pt-3 text-[11px]" style={{ color: muted }}>
          <FileText className="h-3.5 w-3.5" /> Tap a receipt to preview, print, or share it.
        </p>
      </section>
    </div>
  );
}
