import React, { useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Download, FileText, ReceiptText, ShoppingBag, TrendingUp, Users } from "lucide-react-native";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";
import { Card, Divider, Screen } from "../components/ui";
import { useAppStore } from "../store";
import { formatCurrency, formatDate } from "../utils";
import type { Receipt } from "../types";
import type { TabNavigationProp } from "../navigation";

type Period = "week" | "month" | "year" | "all";

const periods: { value: Period; label: string }[] = [
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
  { value: "year", label: "Year" },
  { value: "all", label: "All" },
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

export default function DashboardScreen() {
  const store = useAppStore();
  const navigation = useNavigation<TabNavigationProp>();
  const [period, setPeriod] = useState<Period>("month");

  const receipts: Receipt[] = store.receipts;
  const currency = store.businessProfile.currency || "₦";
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
        return {
          key: `${today.getFullYear()}-${m}`,
          label: d.toLocaleDateString("en-US", { month: "short" }),
          total: sums.get(`${today.getFullYear()}-${m}`) || 0,
        };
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
    return { collected, outstanding, sales, count: filtered.length, avg: filtered.length ? sales / filtered.length : 0 };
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
      [...filtered]
        .sort((a, b) => (parseDate(b.issueDate)?.getTime() || 0) - (parseDate(a.issueDate)?.getTime() || 0))
        .slice(0, 3),
    [filtered]
  );

  const maxBucket = Math.max(0, ...buckets.map((b) => b.total));

  const exportCsv = async () => {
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
    try {
      const file = new File(Paths.cache, `billflow-sales-${period}-${new Date().toISOString().slice(0, 10)}.csv`);
      await file.write(csv);
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, { mimeType: "text/csv", dialogTitle: "Sales report CSV" });
      }
    } catch (e) {
      console.error("CSV export failed", e);
    }
  };

  if (receipts.length === 0) {
    return (
      <Screen>
        <ScrollView className="p-4">
          <Card className="p-8 items-center">
            <View className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
              <TrendingUp size={24} color="#4f46e5" />
            </View>
            <Text className="mt-4 text-[16px] font-extrabold text-zinc-900 dark:text-white">No sales data yet</Text>
            <Text className="mt-1 text-[12px] leading-relaxed text-zinc-500 text-center max-w-[280px]">
              Once you issue receipts, your sales report builds itself here — trends, top customers, and what’s still owed.
            </Text>
          </Card>
        </ScrollView>
      </Screen>
    );
  }

  const kpiCard = (label: string, value: string, sub: string) => (
    <View className="flex-1 rounded-2xl bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 p-4">
      <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{label}</Text>
      <Text className="mt-1.5 font-mono text-[19px] font-extrabold text-zinc-900 dark:text-white" numberOfLines={1}>
        {value}
      </Text>
      <Text className="mt-0.5 text-[11px] text-zinc-500">{sub}</Text>
    </View>
  );

  const emptyNote = <Text className="py-6 text-center text-[12px] text-zinc-500">No sales in this period yet.</Text>;

  return (
    <Screen>
      <ScrollView className="p-4" contentContainerClassName="pb-10">
        {/* Header + period switch */}
        <View>
          <View className="flex-row items-start justify-between gap-3">
            <View className="flex-1">
              <Text className="text-[24px] leading-tight font-extrabold tracking-tight text-zinc-900 dark:text-white">Sales report</Text>
              <Text className="text-[12px] text-zinc-500 mt-0.5">{rangeLabel}</Text>
            </View>
            <Pressable
              onPress={exportCsv}
              disabled={filtered.length === 0}
              className="flex-row items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-2.5"
              style={{ opacity: filtered.length === 0 ? 0.4 : 1 }}
            >
              <Download size={16} color="#18181b" />
              <Text className="text-[12px] font-bold text-zinc-900 dark:text-white">CSV</Text>
            </Pressable>
          </View>
          <View className="mt-3 flex-row gap-1.5 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5">
            {periods.map((p) => {
              const active = period === p.value;
              return (
                <Pressable
                  key={p.value}
                  onPress={() => setPeriod(p.value)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`flex-1 h-11 items-center justify-center rounded-xl ${active ? "bg-indigo-600" : ""}`}
                >
                  <Text className={`text-[12px] font-bold ${active ? "text-white" : "text-zinc-500"}`}>{p.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* KPIs */}
        <View className="flex-row gap-3 mt-4">
          {kpiCard("Collected", formatCurrency(kpis.collected, currency), "Paid receipts")}
          {kpiCard("Outstanding", formatCurrency(kpis.outstanding, currency), "Pending + overdue")}
        </View>
        <View className="flex-row gap-3 mt-3">
          {kpiCard("Receipts", String(kpis.count), "Issued in period")}
          {kpiCard("Avg. receipt", formatCurrency(kpis.avg, currency), "Per receipt")}
        </View>

        {/* Trend */}
        <Card className="p-5 mt-4">
          <View className="flex-row items-baseline justify-between">
            <Text className="text-[15px] font-extrabold text-zinc-900 dark:text-white">
              {period === "week" || period === "month" ? "Sales by day" : "Sales by month"}
            </Text>
            <Text className="font-mono text-[13px] font-bold text-zinc-500">Peak {formatCurrency(maxBucket, currency)}</Text>
          </View>
          {buckets.length === 0 || kpis.sales === 0 ? (
            emptyNote
          ) : (
            <>
              <View className="flex-row items-end gap-1 mt-4" style={{ height: 144 }}>
                {buckets.map((b) => (
                  <View key={b.key} className="flex-1 items-center justify-end" style={{ height: "100%" }}>
                    <View
                      className="rounded-t-md"
                      style={{
                        width: "100%",
                        maxWidth: 24,
                        height: b.total > 0 ? Math.max(4, Math.round((b.total / (maxBucket || 1)) * 144)) : 3,
                        backgroundColor: b.total > 0 ? "#4f46e5" : "#e4e4e7",
                        opacity: b.total > 0 ? (b.total === maxBucket ? 1 : 0.55) : 1,
                      }}
                    />
                  </View>
                ))}
              </View>
              <View className="flex-row gap-1 mt-1.5">
                {buckets.map((b) => (
                  <Text key={b.key} className="flex-1 text-center text-[9px] text-zinc-400">
                    {b.label}
                  </Text>
                ))}
              </View>
            </>
          )}
        </Card>

        {/* Payment status */}
        <Card className="p-5 mt-4">
          <Text className="text-[15px] font-extrabold text-zinc-900 dark:text-white">Payment status</Text>
          <Text className="text-[12px] text-zinc-500 mt-0.5">
            {filtered.length ? `${statusRows[0].pct}% of receipts are paid` : "Nothing issued in this period"}
          </Text>
          <View className="flex-row h-3 rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800 mt-4">
            {statusRows.map((s, i) => (
              <View
                key={s.key}
                style={{ width: `${s.pct}%`, backgroundColor: i === 0 ? "#4f46e5" : i === 1 ? "#c3c7d1" : "#e4e7ee" }}
              />
            ))}
          </View>
          <View className="gap-2.5 mt-4">
            {statusRows.map((s) => (
              <View key={s.key} className="flex-row items-center justify-between">
                <Text className="text-[13px] font-semibold text-zinc-900 dark:text-white">
                  {s.label} <Text className="text-zinc-400">· {s.count}</Text>
                </Text>
                <Text className="font-mono text-[13px] font-bold text-zinc-900 dark:text-white">{formatCurrency(s.amount, currency)}</Text>
              </View>
            ))}
          </View>
        </Card>

        {/* Payment methods */}
        <Card className="p-5 mt-4">
          <Text className="text-[15px] font-extrabold text-zinc-900 dark:text-white">How customers pay</Text>
          {methodRows.length === 0 ? (
            emptyNote
          ) : (
            <View className="gap-3.5 mt-4">
              {methodRows.map((m) => (
                <View key={m.name}>
                  <View className="flex-row items-baseline justify-between gap-3">
                    <Text className="flex-1 text-[13px] font-semibold text-zinc-900 dark:text-white" numberOfLines={1}>
                      {m.name} <Text className="text-zinc-400">· {m.count}</Text>
                    </Text>
                    <Text className="font-mono text-[13px] font-bold text-zinc-900 dark:text-white">{formatCurrency(m.amount, currency)}</Text>
                  </View>
                  <View className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden mt-1.5">
                    <View
                      className="h-full rounded-full bg-indigo-600 dark:bg-indigo-400"
                      style={{ width: `${methodRows[0].amount ? Math.round((m.amount / methodRows[0].amount) * 100) : 0}%` }}
                    />
                  </View>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Divider className="my-4" />

        {/* Top customers */}
        <Card className="p-5">
          <View className="flex-row items-center gap-2">
            <Users size={16} color="#4f46e5" />
            <Text className="text-[15px] font-extrabold text-zinc-900 dark:text-white">Top customers</Text>
          </View>
          {topCustomers.length === 0 ? (
            emptyNote
          ) : (
            <View className="gap-3 mt-4">
              {topCustomers.map((c, i) => (
                <View key={c.name} className="flex-row items-center gap-3">
                  <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
                    <Text className="text-[11px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">{c.name.slice(0, 2)}</Text>
                  </View>
                  <Text className="flex-1 text-[13px] font-bold text-zinc-900 dark:text-white" numberOfLines={1}>
                    <Text className="text-zinc-400">{i + 1}. </Text>
                    {c.name}
                  </Text>
                  <Text className="font-mono text-[13px] font-bold text-zinc-900 dark:text-white">{formatCurrency(c.total, currency)}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Top items */}
        <Card className="p-5 mt-4">
          <View className="flex-row items-center gap-2">
            <ShoppingBag size={16} color="#4f46e5" />
            <Text className="text-[15px] font-extrabold text-zinc-900 dark:text-white">Top items</Text>
          </View>
          {topProducts.length === 0 ? (
            emptyNote
          ) : (
            <View className="gap-3 mt-4">
              {topProducts.map((p, i) => (
                <View key={p.name} className="flex-row items-center justify-between gap-3">
                  <Text className="flex-1 text-[13px] font-bold text-zinc-900 dark:text-white" numberOfLines={1}>
                    <Text className="text-zinc-400">{i + 1}. </Text>
                    {p.name}
                    <Text className="font-medium text-zinc-400"> · sold {p.qty}</Text>
                  </Text>
                  <Text className="font-mono text-[13px] font-bold text-zinc-900 dark:text-white">{formatCurrency(p.revenue, currency)}</Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        {/* Recent */}
        <Card className="p-5 mt-4">
          <Text className="text-[15px] font-extrabold text-zinc-900 dark:text-white">Recent in period</Text>
          {recent.length === 0 ? (
            emptyNote
          ) : (
            <View className="gap-1 mt-3">
              {recent.map((r) => (
                <Pressable
                  key={r.receiptId || r.receiptNumber}
                  onPress={() => navigation.navigate("Preview", { receipt: r })}
                  className="flex-row items-center gap-3 rounded-xl px-2 py-2"
                >
                  <View className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 items-center justify-center">
                    <ReceiptText size={18} color="#71717a" />
                  </View>
                  <View className="flex-1 min-w-0">
                    <Text className="text-[13px] font-bold text-zinc-900 dark:text-white" numberOfLines={1}>
                      {r.customerName || "Walk-in customer"}
                    </Text>
                    <Text className="text-[11px] text-zinc-500">
                      {formatDate(r.issueDate)} • {r.receiptNumber}
                    </Text>
                  </View>
                  <Text className="font-mono text-[13px] font-bold text-zinc-900 dark:text-white">{formatCurrency(r.total, currency)}</Text>
                </Pressable>
              ))}
            </View>
          )}
          <View className="flex-row items-center gap-1.5 pt-3">
            <FileText size={14} color="#a1a1aa" />
            <Text className="text-[11px] text-zinc-400">Tap a receipt to preview, print, or share it.</Text>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}
