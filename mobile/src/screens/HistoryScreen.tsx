import React, { useState } from "react";
import { View, Text, ScrollView, Pressable, TextInput, Alert } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Search, Copy, Trash2, Eye, Edit2, ShieldAlert, FileText } from "lucide-react-native";
import { Screen, Btn, SelectField, EmptyState, Badge } from "../components/ui";
import { useAppStore } from "../store";
import { formatCurrency, formatDate, generateReceiptNumber } from "../utils";
import type { Receipt } from "../types";
import type { TabNavigationProp } from "../navigation";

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
    navigation.navigate("Create");
  };

  const handleDuplicate = (receipt: Receipt) => {
    const duplicated: Receipt = {
      ...receipt,
      receiptId: undefined,
      receiptNumber: generateReceiptNumber("RF"),
      issueDate: new Date().toISOString().split("T")[0],
    };
    store.setActiveReceipt(duplicated);
    navigation.navigate("Create");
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
        {/* Search & filter */}
        <View className="flex-row gap-2">
          <View className="flex-1 relative">
            <View className="absolute left-3 top-3 z-10">
              <Search size={15} color="#a1a1aa" />
            </View>
            <TextInput
              placeholder="Search by customer, receipt #..."
              placeholderTextColor="#a1a1aa"
              value={search}
              onChangeText={setSearch}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100"
            />
          </View>
          <SelectField
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { label: "All Statuses", value: "all" },
              { label: "Paid", value: "paid" },
              { label: "Pending", value: "pending" },
              { label: "Overdue", value: "overdue" },
            ]}
            containerClassName="w-32"
          />
        </View>

        {/* Guest banner */}
        {!isRegisteredUser ? (
          <View className="flex-row items-center justify-between p-3 mt-3 bg-zinc-50 dark:bg-zinc-900/50 rounded-xl border border-zinc-200 dark:border-zinc-800 gap-3">
            <View className="flex-row items-center gap-2 flex-1">
              <ShieldAlert size={18} color="#a1a1aa" />
              <View className="flex-1">
                <Text className="text-xs font-bold text-zinc-800 dark:text-zinc-200">Guest Mode</Text>
                <Text className="text-[10px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Receipts are saved locally on this device. Sign in to back them up to the cloud.
                </Text>
              </View>
            </View>
            <Btn className="px-3 py-1.5" onPress={() => navigation.navigate("Auth", { mode: "login" })}>
              <Text className="text-[10px] font-bold text-white dark:text-zinc-950">Backup in Cloud</Text>
            </Btn>
          </View>
        ) : null}

        {/* Receipt list */}
        {filtered.length === 0 ? (
          <View className="mt-4">
            <EmptyState
              icon={<Search size={30} color="#a1a1aa" />}
              title="No Receipts Found"
              subtitle="Try adjusting your filters, searching for someone else, or create your first receipt."
            />
          </View>
        ) : (
          filtered.map((receipt) => (
            <View
              key={receipt.receiptId}
              className="mt-3 p-3.5 bg-white dark:bg-zinc-900/60 rounded-2xl border border-zinc-200 dark:border-zinc-800"
            >
              <View className="flex-row items-start gap-3">
                <View className="p-2.5 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                  <FileText size={18} color="#52525b" />
                </View>
                <View className="flex-1">
                  <View className="flex-row items-center gap-2">
                    <Text className="text-sm font-bold text-zinc-900 dark:text-white flex-1" numberOfLines={1}>
                      {receipt.customerName}
                    </Text>
                    <Badge text={receipt.paymentStatus} color={statusBadgeColor(receipt.paymentStatus)} />
                  </View>
                  <Text className="text-xs text-zinc-500 font-mono mt-0.5">{receipt.receiptNumber}</Text>
                  <Text className="text-[10px] text-zinc-400 mt-0.5">
                    Issued: {formatDate(receipt.issueDate)} • {receipt.paymentMethod} • {receipt.items.length} items
                  </Text>
                </View>
                <Text className="text-sm font-extrabold text-zinc-900 dark:text-white">
                  {formatCurrency(receipt.total, currency)}
                </Text>
              </View>

              <View className="flex-row justify-end gap-1.5 mt-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/60">
                <ActionBtn onPress={() => navigation.navigate("Preview", { receipt })}>
                  <Eye size={15} color="#71717a" />
                </ActionBtn>
                <ActionBtn onPress={() => handleEdit(receipt)}>
                  <Edit2 size={15} color="#71717a" />
                </ActionBtn>
                <ActionBtn onPress={() => handleDuplicate(receipt)}>
                  <Copy size={15} color="#71717a" />
                </ActionBtn>
                <ActionBtn
                  onPress={() => receipt.receiptId && handleDelete(receipt.receiptId)}
                  danger
                >
                  <Trash2 size={15} color="#f43f5e" />
                </ActionBtn>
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

function ActionBtn({ children, onPress, danger = false }: { children: React.ReactNode; onPress: () => void; danger?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      className={`p-2 rounded-xl ${danger ? "bg-rose-50 dark:bg-rose-950/30" : "bg-zinc-50 dark:bg-zinc-800/60"}`}
    >
      {children}
    </Pressable>
  );
}
