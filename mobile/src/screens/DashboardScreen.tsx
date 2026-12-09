import { View, Text, ScrollView, Pressable } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { TrendingUp, DollarSign, FileText, Users, ChevronRight, ShieldAlert } from "lucide-react-native";
import { Card, SectionTitle, EmptyState, Screen } from "../components/ui";
import { useAppStore } from "../store";
import { formatCurrency } from "../utils";
import type { TabNavigationProp } from "../navigation";

export default function DashboardScreen() {
  const store = useAppStore();
  const navigation = useNavigation<TabNavigationProp>();
  const stats = store.dashboardStats;
  const receipts = store.receipts;
  const currency = store.businessProfile.currency || "$";

  if (!stats) {
    return (
      <Screen>
        <ScrollView className="p-4">
          <EmptyState
            icon={<ShieldAlert size={44} color="#a1a1aa" />}
            title="No Analytics Available"
            subtitle="Save some receipts or add items to build your real-time analytics panel."
          />
        </ScrollView>
      </Screen>
    );
  }

  const totalCount = receipts.length || 1;
  const paidCount = receipts.filter((r) => r.paymentStatus === "paid").length;
  const pendingCount = receipts.filter((r) => r.paymentStatus === "pending").length;
  const overdueCount = receipts.filter((r) => r.paymentStatus === "overdue").length;
  const paidPct = Math.round((paidCount / totalCount) * 100);
  const pendingPct = Math.round((pendingCount / totalCount) * 100);
  const overduePct = Math.round((overdueCount / totalCount) * 100);
  const recentReceipts = receipts.slice(0, 3);

  return (
    <Screen>
      <ScrollView className="p-4" contentContainerClassName="pb-10">
        {/* Overview cards */}
        <View className="flex-row flex-wrap gap-3">
          <StatCard
            label="Total Revenue"
            value={formatCurrency(stats.revenue, currency)}
            icon={<DollarSign size={20} color="#18181b" />}
          />
          <StatCard
            label="Monthly Sales"
            value={formatCurrency(stats.monthlySales, currency)}
            icon={<TrendingUp size={20} color="#18181b" />}
          />
          <StatCard
            label="Today's Sales"
            value={formatCurrency(stats.todaySales, currency)}
            icon={<DollarSign size={20} color="#18181b" />}
          />
          <StatCard
            label="Invoices Count"
            value={String(stats.receiptCount)}
            icon={<FileText size={20} color="#18181b" />}
          />
        </View>

        {/* Status analysis */}
        <Card className="p-4 mt-4 space-y-4">
          <View>
            <Text className="font-bold text-zinc-900 dark:text-white">Receipt Status Analysis</Text>
            <Text className="text-xs text-zinc-500 mt-0.5">Distribution of payments across all generated receipts</Text>
          </View>

          <View className="h-4 flex-row rounded-full overflow-hidden bg-zinc-100 dark:bg-zinc-800">
            <View style={{ width: `${paidPct}%` }} className="h-full bg-zinc-900 dark:bg-zinc-100" />
            <View style={{ width: `${pendingPct}%` }} className="h-full bg-zinc-400" />
            <View style={{ width: `${overduePct}%` }} className="h-full bg-zinc-200 dark:bg-zinc-600" />
          </View>

          <View className="flex-row justify-between text-xs text-zinc-600 dark:text-zinc-400">
            <LegendDot color="bg-zinc-900 dark:bg-zinc-100" label={`Paid (${paidPct || 0}%)`} />
            <LegendDot color="bg-zinc-400" label={`Pending (${pendingPct || 0}%)`} />
            <LegendDot color="bg-zinc-200 dark:bg-zinc-600" label={`Overdue (${overduePct || 0}%)`} />
          </View>

          <View className="border-t border-zinc-200 dark:border-zinc-800 pt-4 space-y-2">
            <View className="flex-row items-center justify-between">
              <SectionTitle>Recent Receipts</SectionTitle>
              <Pressable onPress={() => navigation.navigate("History")}>
                <Text className="text-xs text-zinc-900 dark:text-zinc-100 font-bold">View All</Text>
              </Pressable>
            </View>

            {recentReceipts.length === 0 ? (
              <Text className="text-xs text-zinc-400 italic py-4 text-center">No receipts issued yet. Start creating!</Text>
            ) : (
              recentReceipts.map((receipt) => (
                <Pressable
                  key={receipt.receiptId}
                  onPress={() => navigation.navigate("Preview", { receipt })}
                  className="flex-row items-center justify-between p-3 rounded-xl bg-zinc-50/50 dark:bg-zinc-800/40 border border-zinc-100 dark:border-zinc-800"
                >
                  <View className="flex-row items-center gap-3 flex-1">
                    <View className="p-2 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
                      <FileText size={16} color="#71717a" />
                    </View>
                    <View className="flex-1">
                      <Text className="text-xs font-bold text-zinc-800 dark:text-zinc-200" numberOfLines={1}>
                        {receipt.customerName}
                      </Text>
                      <Text className="text-[10px] text-zinc-500" numberOfLines={1}>
                        {receipt.receiptNumber} • {receipt.issueDate}
                      </Text>
                    </View>
                  </View>
                  <View className="items-end ml-2">
                    <Text className="text-xs font-bold text-zinc-900 dark:text-white">
                      {formatCurrency(receipt.total, currency)}
                    </Text>
                    <Text className="text-[9px] uppercase tracking-wider font-extrabold text-zinc-400">
                      {receipt.paymentStatus}
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
          </View>
        </Card>

        {/* Top customers */}
        <Card className="p-4 mt-4 space-y-3">
          <View>
            <Text className="font-bold text-zinc-900 dark:text-white">Top Customers</Text>
            <Text className="text-xs text-zinc-500 mt-0.5">Revenue Contribution</Text>
          </View>

          {stats.topCustomers.length === 0 ? (
            <View className="items-center py-8">
              <Users size={28} color="#a1a1aa" />
              <Text className="text-xs text-zinc-400 mt-2">No customer billing history yet.</Text>
            </View>
          ) : (
            stats.topCustomers.map((cust, idx) => (
              <View key={idx} className="space-y-1">
                <View className="flex-row justify-between items-center">
                  <Text className="text-xs font-bold text-zinc-800 dark:text-zinc-200 flex-1" numberOfLines={1}>
                    {cust.name}
                  </Text>
                  <Text className="text-xs font-bold text-zinc-800 dark:text-zinc-200 ml-2">
                    {formatCurrency(cust.total, currency)}
                  </Text>
                </View>
                <View className="h-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                  <View
                    className="bg-zinc-900 dark:bg-zinc-100 h-full"
                    style={{ width: `${Math.min(100, (cust.total / (stats.revenue || 1)) * 100)}%` }}
                  />
                </View>
              </View>
            ))
          )}

          <View className="bg-zinc-50 dark:bg-zinc-800/40 p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 items-center mt-2">
            <Text className="text-xs font-extrabold uppercase text-zinc-900 dark:text-zinc-100">BillFlow</Text>
            <Text className="text-[10px] text-zinc-600 dark:text-zinc-400 text-center leading-relaxed mt-1">
              Your data is stored locally and synced to the cloud when you save.
            </Text>
          </View>
        </Card>
      </ScrollView>
    </Screen>
  );
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return (
    <View className="flex-1 min-w-[45%] bg-white dark:bg-zinc-900/60 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 flex-row items-center justify-between">
      <View className="flex-1 mr-2">
        <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">{label}</Text>
        <Text className="text-lg font-extrabold text-zinc-900 dark:text-white mt-0.5" numberOfLines={1}>
          {value}
        </Text>
      </View>
      <View className="p-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800">{icon}</View>
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-1.5">
      <View className={`w-2.5 h-2.5 rounded-full ${color}`} />
      <Text className="text-xs text-zinc-600 dark:text-zinc-400">{label}</Text>
    </View>
  );
}
