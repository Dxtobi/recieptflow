import React, { useEffect, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { ArrowRight, Check, Eye, ReceiptText, Save, Sparkles } from "lucide-react-native";
import { Btn, Card, Field } from "../components/ui";
import type { Receipt } from "../types";
import { formatCurrency, generateReceiptNumber } from "../utils";

const suggestions = ["Sale", "Service", "Food", "Airtime"];

interface QuickReceiptFormProps {
  initialReceipt: Receipt;
  currencySymbol: string;
  businessName: string;
  isRegisteredUser: boolean;
  guestCount: number;
  guestMax: number;
  onSave: (receipt: Receipt) => void;
  onPreview: (receipt: Receipt) => void;
  onSetupBusiness: () => void;
}

export default function QuickReceiptForm({
  initialReceipt,
  currencySymbol,
  businessName,
  isRegisteredUser,
  guestCount,
  guestMax,
  onSave,
  onPreview,
  onSetupBusiness,
}: QuickReceiptFormProps) {
  const [amount, setAmount] = useState(initialReceipt.total ? String(initialReceipt.total) : "");
  const [description, setDescription] = useState(
    initialReceipt.items[0]?.name && initialReceipt.items.length === 1 ? initialReceipt.items[0].name : ""
  );
  const [customer, setCustomer] = useState(initialReceipt.customerName || "");
  const [status, setStatus] = useState<"paid" | "pending">(
    initialReceipt.receiptId && initialReceipt.paymentStatus === "pending" ? "pending" : "paid"
  );

  useEffect(() => {
    setAmount(initialReceipt.total ? String(initialReceipt.total) : "");
    setDescription(
      initialReceipt.items[0]?.name && initialReceipt.items.length === 1 ? initialReceipt.items[0].name : ""
    );
    setCustomer(initialReceipt.customerName || "");
    setStatus(initialReceipt.receiptId && initialReceipt.paymentStatus === "pending" ? "pending" : "paid");
  }, [initialReceipt]);

  const value = Math.max(0, Number(amount) || 0);
  const valid = value > 0;

  const buildReceipt = (): Receipt => ({
    ...initialReceipt,
    customerName: customer.trim(),
    items: [{ name: description.trim() || "Purchase", quantity: 1, price: value, total: value }],
    subtotal: value,
    total: value,
    discount: 0,
    tax: 0,
    shipping: 0,
    paymentMethod: "Cash",
    paymentStatus: status,
    notes: initialReceipt.notes || "Thank you for your business!",
    receiptNumber: initialReceipt.receiptNumber || generateReceiptNumber("RF"),
  });

  return (
    <View className="space-y-4">
      <View className="flex-row items-start gap-3 rounded-2xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 p-4">
        <Sparkles size={20} color="#4f46e5" />
        <View className="flex-1">
          <Text className="text-[13px] font-bold text-zinc-900 dark:text-white">Just one payment?</Text>
          <Text className="mt-0.5 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
            Enter the amount. Everything else is optional.
          </Text>
        </View>
      </View>

      <Card className="p-5 space-y-2">
        <Text className="text-[12px] font-bold text-zinc-500">Amount paid</Text>
        <View className="flex-row items-center rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/50 px-4">
          <Text className="font-mono text-[26px] font-bold text-zinc-500">{currencySymbol}</Text>
          <TextInput
            value={amount}
            onChangeText={setAmount}
            placeholder="0.00"
            keyboardType="decimal-pad"
            className="flex-1 py-4 font-mono text-[32px] font-bold text-zinc-900 dark:text-white"
            placeholderTextColor="#a1a1aa"
          />
        </View>
        <Text className="text-[11px] text-zinc-500">The total that appears on the receipt.</Text>
      </Card>

      <Card className="p-5 space-y-3">
        <Field
          label="What was it for? (optional)"
          placeholder="e.g. Hair cut, lunch, airtime"
          value={description}
          onChangeText={setDescription}
        />
        <View className="flex-row flex-wrap gap-2">
          {suggestions.map((s) => {
            const active = description.trim().toLowerCase() === s.toLowerCase();
            return (
              <Pressable
                key={s}
                onPress={() => setDescription(active ? "" : s)}
                className={`flex-row items-center gap-1 rounded-full border px-3 py-1.5 ${
                  active ? "bg-indigo-50 dark:bg-indigo-950 border-indigo-300 dark:border-indigo-800" : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800"
                }`}
              >
                {active ? <Check size={14} color="#4f46e5" /> : null}
                <Text className={`text-[12px] font-semibold ${active ? "text-indigo-600 dark:text-indigo-400" : "text-zinc-500"}`}>{s}</Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      <Card className="p-5 space-y-3">
        <Field
          label="Customer name (optional)"
          placeholder="Leave blank for a walk-in sale"
          value={customer}
          onChangeText={setCustomer}
        />
        <View>
          <Text className="text-[12px] font-bold text-zinc-500">Payment status</Text>
          <View className="flex-row gap-2 mt-2">
            {(["paid", "pending"] as const).map((s) => (
              <Pressable
                key={s}
                onPress={() => setStatus(s)}
                className={`flex-1 h-12 items-center justify-center rounded-xl border ${
                  status === s ? "bg-indigo-600 border-indigo-600" : "bg-zinc-50 dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800"
                }`}
              >
                <Text className={`text-[13px] font-bold capitalize ${status === s ? "text-white" : "text-zinc-500"}`}>{s}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </Card>

      {!businessName ? (
        <Pressable onPress={onSetupBusiness} className="flex-row items-center gap-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4">
          <ReceiptText size={20} color="#4f46e5" />
          <Text className="flex-1 text-[12px] font-semibold text-zinc-900 dark:text-white">
            Add your business name so receipts show who issued them.
          </Text>
          <ArrowRight size={16} color="#a1a1aa" />
        </Pressable>
      ) : null}

      <Card className="p-5">
        <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Live preview</Text>
        <View className="mt-3 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-700 px-4 py-5 items-center">
          <Text className="text-[13px] font-extrabold text-zinc-900 dark:text-white">{businessName || "My Business"}</Text>
          <Text className="mt-1 text-[11px] text-zinc-500">
            {description.trim() || "Purchase"}{customer.trim() ? ` · ${customer.trim()}` : ""}
          </Text>
          <Text className="mt-3 font-mono text-[28px] font-bold text-zinc-900 dark:text-white">
            {formatCurrency(value, currencySymbol)}
          </Text>
          <View className="mt-2 rounded-full px-3 py-1" style={{ backgroundColor: status === "paid" ? "#d1fae5" : "#eef0ff" }}>
            <Text className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: status === "paid" ? "#065f46" : "#4f46e5" }}>
              {status}
            </Text>
          </View>
        </View>
      </Card>

      <View className="space-y-2 pb-2">
        <Btn onPress={() => onSave(buildReceipt())} disabled={!valid} className="h-14">
          <Save size={18} color="#ffffff" />
          <Text className="text-[15px] font-bold text-white ml-1">Save receipt</Text>
        </Btn>
        <Btn variant="secondary" onPress={() => onPreview(buildReceipt())} disabled={!valid} className="h-12">
          <Eye size={17} color="#52525b" />
          <Text className="text-[13px] font-bold text-zinc-700 dark:text-zinc-200 ml-1">Preview first</Text>
        </Btn>
        <Text className="text-center text-[11px] leading-relaxed text-zinc-500 pt-1">
          {isRegisteredUser
            ? "Saved to your account. Need tax or many items? Choose Itemized above."
            : `Guest mode · ${guestCount}/${guestMax} receipts on this device. Need tax or many items? Choose Itemized above.`}
        </Text>
      </View>
    </View>
  );
}
