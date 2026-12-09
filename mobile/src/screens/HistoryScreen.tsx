import React, { useState } from "react";
import { View, Text, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Search, Copy, Trash2, Eye, Edit2, ShieldAlert, FileText } from "lucide-react-native";
import { Screen, Btn, EmptyState, Badge, Divider } from "../components/ui";
import { useAppStore } from "../store";
import { formatCurrency, formatDate, generateReceiptNumber } from "../utils";
import type { Receipt } from "../types";
import type { TabNavigationProp } from "../navigation";

const statusChips = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "overdue", label: "Overdue" },
];

export default function HistoryScreen() {
  const store = useAppStore();
  const navigation = useNavigation<TabNavigationProp>();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const isRegisteredUser = store.user !== null;
  const currency = store.businessProfile.currency || "$";

  const filtered = store.receipts.filter((r) => {
    const matchesSearch =
      r.customerName.toLowerCase().includes(search.toLowerCase()) ||
      r.receiptNumber.toLowerCase().includes(search.toLowerCase()) ||
      (r.customerEmail ? r.customerEmail.toLowerCase().includes(search.toLowerCase()) : false);
    const matchesStatus = statusFilter === "all" || r.paymentStatus === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleEdit = (receipt: Receipt) => {
    store.setActiveReceipt(receipt);
    navigation.navigate("Create", { mode: "detailed" });
  };

  const handleDuplicate = (receipt: Receipt) => {
    const duplicated: Receipt = {
      ...receipt,
      receiptId: undefined,
      receiptNumber: generateReceiptNumber("RF"),
      issueDate: new Date().toISOString().split("T")[0],
    };
    store.setActiveReceipt(duplicated);
    navigation.navigate("Create", { mode: "detailed" });
  };

  const handleDelete = (receiptId: string) => {
    Alert.alert("Delete Receipt", "Are you sure you want to delete this receipt?", [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: () => store.deleteReceipt(receiptId) },
    ]);
  };

  return (
    <Screen>
      <ScrollView className="p-4" contentContainerClassName="pb-10" keyboardShouldPersistTaps="handled">
        {/* Search + status chips */}
        <View className="bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-3.5 space-y-3">
          <View className="relative">
            <View className="absolute left-3.5 top-0 bottom-0 justify-center z-10">
              <Search size={16} color="#a1a1aa" />
            </View>
            <TextInput
              placeholder="Search customer or receipt #"
              placeholderTextColor="#a1a1aa"
              value={search}
              onChangeText={setSearch}
              className="w-full h-12 pl-11 pr-4 text-[15px] bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100"
            />
          </View>
          <View className="flex-row flex-wrap gap-1.5">
            {statusChips.map((chip) => {
              const active = statusFilter === chip.value;
              return (
                <Pressable
                  key={chip.value}
                  onPress={() => setStatusFilter(chip.value)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  className={`rounded-full border px-3.5 py-1.5 ${
                    active ? "bg-indigo-600 border-indigo-600" : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800"
                  }`}
                >
                  <Text className={`text-[12px] font-bold ${active ? "text-white" : "text-zinc-500"}`}>{chip.label}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Guest banner */}
        {!isRegisteredUser ? (
          <View className="flex-row items-center justify-between p-3.5 mt-3 bg-white dark:bg-zinc-900/60 rounded-2xl border border-zinc-200 dark:border-zinc-800 gap-3">
            <View className="flex-row items-center gap-2.5 flex-1">
              <ShieldAlert size={18} color="#a1a1aa" />
              <View className="flex-1">
                <Text className="text-[12px] font-bold text-zinc-900 dark:text-white">Guest Mode</Text>
                <Text className="text-[11px] text-zinc-500 leading-relaxed mt-0.5">
                  Receipts are saved on this device. Sign in to back them up to the cloud.
                </Text>
              </View>
            </View>
            <Btn
              variant="secondary"
              className="px-3 py-2.5 shrink-0"
              onPress={() => navigation.navigate("Auth", { mode: "login" })}
            >
              <Text className="text-[12px] font-bold text-zinc-700 dark:text-zinc-200">Backup</Text>
            </Btn>
          </View>
        ) : null}

        {/* Receipt list */}
        {filtered.length === 0 ? (
          <View className="mt-3">
            <EmptyState
              icon={<Search size={30} color="#a1a1aa" />}
              title="No Receipts Found"
              subtitle="Try a different search or status, or create your first receipt."
            />
          </View>
        ) : (
          filtered.map((receipt) => (
            <View
              key={receipt.receiptId || receipt.receiptNumber}
              className="mt-3 p-4 bg-white dark:bg-zinc-900/60 rounded-2xl border border-zinc-200 dark:border-zinc-800"
            >
              <View className="flex-row items-start gap-3">
                <View className="w-11 h-11 rounded-xl bg-zinc-100 dark:bg-zinc-800 items-center justify-center shrink-0">
                  <FileText size={20} color="#52525b" />
                </View>
                <View className="flex-1 min-w-0">
                  <View className="flex-row items-center gap-2">
                    <Text className="flex-1 text-sm font-bold text-zinc-900 dark:text-white" numberOfLines={1}>
                      {receipt.customerName || "Walk-in customer"}
                    </Text>
                    <Badge text={receipt.paymentStatus} color={statusBadgeColor(receipt.paymentStatus)} />
                  </View>
                  <Text className="text-[11px] text-zinc-500 font-mono mt-0.5" numberOfLines={1}>
                    {receipt.receiptNumber}
                  </Text>
                  <Text className="text-[11px] text-zinc-400 mt-0.5" numberOfLines={1}>
                    Issued {formatDate(receipt.issueDate)} • {receipt.paymentMethod}
                  </Text>
                </View>
              </View>

              <Divider className="my-3.5" />

              <View className="flex-row items-center justify-between gap-3">
                <View className="shrink-0">
                  <Text className="font-mono text-[15px] font-extrabold text-zinc-900 dark:text-white">
                    {formatCurrency(receipt.total, currency)}
                  </Text>
                  <Text className="text-[11px] text-zinc-500 mt-0.5">
                    {receipt.items.length} {receipt.items.length === 1 ? "item" : "items"}
                  </Text>
                </View>
                <View className="flex-row gap-1.5 shrink-0">
                  <ActionBtn label="Preview receipt" onPress={() => navigation.navigate("Preview", { receipt })}>
                    <Eye size={17} color="#71717a" />
                  </ActionBtn>
                  <ActionBtn label="Edit receipt" onPress={() => handleEdit(receipt)}>
                    <Edit2 size={17} color="#71717a" />
                  </ActionBtn>
                  <ActionBtn label="Duplicate receipt" onPress={() => handleDuplicate(receipt)}>
                    <Copy size={17} color="#71717a" />
                  </ActionBtn>
                  <ActionBtn label="Delete receipt" danger onPress={() => receipt.receiptId && handleDelete(receipt.receiptId)}>
                    <Trash2 size={17} color="#f43f5e" />
                  </ActionBtn>
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}

function statusBadgeColor(status: string): "green" | "amber" | "red" | "zinc" {
  if (status === "paid") return "green";
  if (status === "pending") return "amber";
  if (status === "overdue") return "red";
  return "zinc";
}

function ActionBtn({
  children,
  onPress,
  danger = false,
  label,
}: {
  children: React.ReactNode;
  onPress: () => void;
  danger?: boolean;
  label: string;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel={label}
      className={`w-10 h-10 items-center justify-center rounded-xl border ${
        danger
          ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900/50"
          : "bg-zinc-50 dark:bg-zinc-800/60 border-zinc-200 dark:border-zinc-800"
      }`}
    >
      {children}
    </Pressable>
  );
}
