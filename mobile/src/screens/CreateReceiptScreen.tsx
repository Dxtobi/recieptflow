import React, { useState, useEffect } from "react";
import { View, Text, ScrollView, Pressable, Platform, Alert } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useNavigation, useIsFocused, useRoute } from "@react-navigation/native";
import { Plus, Trash2, Save, Eye, RefreshCw, Camera, ChevronDown } from "lucide-react-native";
import { Screen, Btn, Field, SelectField, ChipSelector, Card, Divider } from "../components/ui";
import { useAppStore } from "../store";
import { generateReceiptNumber, todayStr } from "../utils";
import type { Receipt, ReceiptItem } from "../types";
import type { TabNavigationProp } from "../navigation";
import ScannerScreen from "./ScannerScreen";
import QuickReceiptForm from "./QuickReceiptForm";

const GUEST_MAX_RECEIPTS = 5;

export default function CreateReceiptScreen() {
  const store = useAppStore();
  const navigation = useNavigation<TabNavigationProp>();
  const route = useRoute();
  const requestedMode = (route.params as { mode?: "quick" | "detailed" } | undefined)?.mode;
  const isFocused = useIsFocused();

  const [receipt, setReceipt] = useState<Receipt>(store.activeReceipt);
  const [selectedCustomerId, setSelectedCustomerId] = useState(store.activeReceipt.customerId || "");
  const [showContactDetails, setShowContactDetails] = useState(
    !!(store.activeReceipt.customerPhone || store.activeReceipt.customerEmail || store.activeReceipt.customerAddress)
  );
  const [showNotes, setShowNotes] = useState(!!store.activeReceipt.notes);
  const [showIssuePicker, setShowIssuePicker] = useState(false);
  const [showDuePicker, setShowDuePicker] = useState(false);
  const [scanStatus, setScanStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [scannerOpen, setScannerOpen] = useState(false);
  const [mode, setMode] = useState<"quick" | "detailed">("quick");
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showAdjustments, setShowAdjustments] = useState(false);
  const [showProducts, setShowProducts] = useState(false);

  const isRegisteredUser = store.user !== null;
  const currency = store.businessProfile.currency || "$";

  useEffect(() => {
    if (isFocused) {
      const active = store.activeReceipt;
      const simple =
        active.items.length === 1 &&
        !active.customerPhone &&
        !active.customerEmail &&
        !active.customerAddress &&
        !active.tax &&
        !active.discount &&
        !active.shipping;
      setMode(requestedMode || (simple ? "quick" : "detailed"));
      setReceipt(active);
      setSelectedCustomerId(active.customerId || "");
      setShowContactDetails(
        !!(store.activeReceipt.customerPhone || store.activeReceipt.customerEmail || store.activeReceipt.customerAddress)
      );
      setShowNotes(!!store.activeReceipt.notes);
    }
  }, [isFocused]);

  const calculateTotals = (itemsList: ReceiptItem[], discountVal: number, taxRate: number, shippingVal: number) => {
    const sub = itemsList.reduce((acc, curr) => acc + (Number(curr.quantity) * Number(curr.price) || 0), 0);
    const taxAmt = (sub * Number(taxRate)) / 100;
    const finalTotal = Math.max(0, sub + taxAmt + Number(shippingVal) - Number(discountVal));
    return { subtotal: sub, total: finalTotal };
  };

  const handleFieldChange = (field: keyof Receipt, value: any) => {
    setReceipt((prev) => {
      const updated = { ...prev, [field]: value };
      if (field === "discount" || field === "tax" || field === "shipping") {
        const { subtotal, total } = calculateTotals(
          updated.items,
          field === "discount" ? Number(value) : Number(updated.discount),
          field === "tax" ? Number(value) : Number(updated.tax),
          field === "shipping" ? Number(value) : Number(updated.shipping)
        );
        updated.subtotal = subtotal;
        updated.total = total;
      }
      return updated;
    });
  };

  const handleItemChange = (index: number, field: keyof ReceiptItem, value: any) => {
    setReceipt((prev) => {
      const updatedItems = [...prev.items];
      const item = { ...updatedItems[index], [field]: value };
      if (field === "quantity" || field === "price") {
        item.total = (Number(item.quantity) || 0) * (Number(item.price) || 0);
      }
      updatedItems[index] = item;
      const { subtotal, total } = calculateTotals(updatedItems, Number(prev.discount), Number(prev.tax), Number(prev.shipping));
      return { ...prev, items: updatedItems, subtotal, total };
    });
  };

  const handleProductSelect = (index: number, productId: string) => {
    const prod = store.products.find((p) => p.productId === productId);
    if (prod) {
      handleItemChange(index, "name", prod.name);
      handleItemChange(index, "price", prod.price);
    }
  };

  const handleCustomerSelect = (custId: string) => {
    setSelectedCustomerId(custId);
    if (custId === "new") {
      setReceipt((prev) => ({ ...prev, customerId: "", customerName: "", customerPhone: "", customerEmail: "", customerAddress: "" }));
      return;
    }
    const selected = store.customers.find((c) => c.customerId === custId);
    if (selected) {
      setReceipt((prev) => ({
        ...prev,
        customerId: selected.customerId,
        customerName: selected.name,
        customerPhone: selected.phone,
        customerEmail: selected.email,
        customerAddress: selected.address,
      }));
    }
  };

  const addItemRow = () => {
    setReceipt((prev) => {
      const updatedItems = [...prev.items, { name: "", quantity: 1, price: 0, total: 0 }];
      const { subtotal, total } = calculateTotals(updatedItems, Number(prev.discount), Number(prev.tax), Number(prev.shipping));
      return { ...prev, items: updatedItems, subtotal, total };
    });
  };

  const removeItemRow = (index: number) => {
    if (receipt.items.length <= 1) return;
    setReceipt((prev) => {
      const updatedItems = prev.items.filter((_, i) => i !== index);
      const { subtotal, total } = calculateTotals(updatedItems, Number(prev.discount), Number(prev.tax), Number(prev.shipping));
      return { ...prev, items: updatedItems, subtotal, total };
    });
  };

  const saveReceipt = async (toSave: Receipt) => {
    if (toSave.receiptId) {
      const success = await store.updateReceipt(toSave.receiptId, toSave);
      if (success) {
        store.resetActiveReceipt();
        navigation.navigate("Preview", { receipt: toSave });
      }
    } else {
      if (!isRegisteredUser && store.receipts.length >= GUEST_MAX_RECEIPTS) {
        Alert.alert(
          "Guest limit reached",
          `Guest limit reached (${GUEST_MAX_RECEIPTS} receipts). Sign in to create unlimited receipts.`
        );
        return;
      }
      const created = await store.addReceipt(toSave);
      if (created) {
        store.resetActiveReceipt();
        navigation.navigate("Preview", { receipt: created });
      }
    }
  };

  const handleSave = async () => {
    if (!receipt.customerName.trim()) {
      Alert.alert("Missing Info", "Please provide a Customer Name");
      return;
    }
    await saveReceipt(receipt);
  };

  const openScanner = () => {
    setScanStatus(null);
    setScannerOpen(true);
  };

  const renderDatePicker = (
    value: string,
    show: boolean,
    setShow: (v: boolean) => void,
    field: "issueDate" | "dueDate"
  ) => {
    if (!show) return null;
    return (
      <DateTimePicker
        value={value ? new Date(value) : new Date()}
        mode="date"
        display={Platform.OS === "ios" ? "spinner" : "default"}
        onChange={(event, date) => {
          setShow(Platform.OS === "ios");
          if (event.type === "set" && date) {
            const str = date.toISOString().split("T")[0];
            handleFieldChange(field, str);
          }
        }}
      />
    );
  };

  return (
    <Screen>
      <View className="flex-1">
      <ScrollView className="p-4" contentContainerClassName="pb-10" keyboardShouldPersistTaps="handled">
        {scanStatus ? (
          <View className="p-3 mb-3 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40 rounded-xl">
            <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{scanStatus.message}</Text>
          </View>
        ) : null}

        <View className="flex-row gap-2 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1.5">
          <Pressable
            onPress={() => setMode("quick")}
            className={`flex-1 h-14 items-center justify-center rounded-xl ${mode === "quick" ? "bg-indigo-600" : ""}`}
          >
            <Text className={`text-[13px] font-bold ${mode === "quick" ? "text-white" : "text-zinc-500"}`}>Quick receipt</Text>
            <Text className={`text-[10px] mt-0.5 ${mode === "quick" ? "text-indigo-100" : "text-zinc-400"}`}>Just the amount</Text>
          </Pressable>
          <Pressable
            onPress={() => setMode("detailed")}
            className={`flex-1 h-14 items-center justify-center rounded-xl ${mode === "detailed" ? "bg-indigo-600" : ""}`}
          >
            <Text className={`text-[13px] font-bold ${mode === "detailed" ? "text-white" : "text-zinc-500"}`}>Itemized</Text>
            <Text className={`text-[10px] mt-0.5 ${mode === "detailed" ? "text-indigo-100" : "text-zinc-400"}`}>Items and tax</Text>
          </Pressable>
        </View>

        <View className="h-4" />

        {mode === "detailed" ? (
        <Card className="p-4 space-y-4">
          {/* Header */}
          <View className="flex-row items-center justify-between gap-3 pb-4">
            <View className="flex-1">
              <Text className="text-base font-bold text-zinc-900 dark:text-white">Itemized receipt</Text>
              <Text className="text-[11px] text-zinc-500">Customer, items, total. The rest is optional.</Text>
            </View>
            <Pressable onPress={() => setShowAdvanced(!showAdvanced)} className="flex-row items-center gap-1 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2">
              <Text className="text-[11px] font-bold text-zinc-600 dark:text-zinc-300">More options</Text>
              <View style={{ transform: [{ rotate: showAdvanced ? "180deg" : "0deg" }] }}>
                <ChevronDown size={14} color="#71717a" />
              </View>
            </Pressable>
          </View>
          <Divider />

          {showAdvanced ? (
            <View className="space-y-3 rounded-2xl bg-zinc-50/70 dark:bg-zinc-900/40 p-4 border border-zinc-200 dark:border-zinc-800">
              <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Receipt style</Text>
              <ChipSelector
                options={["classic", "modern", "minimal", "thermal"]}
                value={receipt.templateStyle || "classic"}
                onChange={(s) => handleFieldChange("templateStyle", s)}
              />
            </View>
          ) : null}

          {/* Meta fields — optional */}
          {showAdvanced ? (
            <View>
              <View className="flex-row gap-3">
                <View className="flex-1">
                  <Field label="Receipt Number" value={receipt.receiptNumber} onChangeText={(v) => handleFieldChange("receiptNumber", v)} />
                </View>
                <Pressable onPress={() => handleFieldChange("receiptNumber", generateReceiptNumber("RF"))} className="self-end p-2.5 mb-0.5 bg-zinc-100 dark:bg-zinc-800 rounded-xl">
                  <RefreshCw size={15} color="#a1a1aa" />
                </Pressable>
              </View>
              <View className="flex-row gap-3 mt-3">
                <Pressable className="flex-1" onPress={() => setShowIssuePicker(true)}>
                  <View pointerEvents="none">
                    <Field label="Issue Date" value={receipt.issueDate} editable={false} />
                  </View>
                </Pressable>
                <Pressable className="flex-1" onPress={() => setShowDuePicker(true)}>
                  <View pointerEvents="none">
                    <Field label="Due Date (Optional)" value={receipt.dueDate || ""} editable={false} placeholder="—" />
                  </View>
                </Pressable>
              </View>
              {renderDatePicker(receipt.issueDate, showIssuePicker, setShowIssuePicker, "issueDate")}
              {renderDatePicker(receipt.dueDate || todayStr(), showDuePicker, setShowDuePicker, "dueDate")}
            </View>
          ) : null}

          {/* Customer section */}
          <Divider className="mb-1" />
          <View className="space-y-3">
            <View className="flex-row items-center justify-between">
              <Text className="text-[11px] uppercase tracking-wider font-extrabold text-zinc-400">Customer</Text>
              <View className="flex-row items-center gap-2">
                <Btn
                  variant="secondary"
                  className="px-2.5 py-1.5"
                  onPress={() => setShowContactDetails(!showContactDetails)}
                >
                  <Text className="text-[10px] font-bold text-zinc-500">{showContactDetails ? "Hide" : "Contact +"}</Text>
                </Btn>
                <Btn variant="secondary" className="px-2.5 py-1.5" onPress={openScanner}>
                  <Camera size={13} color="#6366f1" />
                  <Text className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 ml-1">Scan</Text>
                </Btn>
              </View>
            </View>

            {store.customers.length > 0 ? (
              <SelectField
                value={selectedCustomerId}
                onChange={handleCustomerSelect}
                options={[
                  { label: "-- Choose --", value: "" },
                  ...store.customers.map((c) => ({ label: c.name, value: c.customerId })),
                  { label: "+ New", value: "new" },
                ]}
              />
            ) : null}

            <Field
              placeholder="Customer name *"
              value={receipt.customerName}
              onChangeText={(v) => handleFieldChange("customerName", v)}
            />

            {showContactDetails ? (
              <View className="space-y-3">
                <Field
                  placeholder="Phone"
                  value={receipt.customerPhone || ""}
                  onChangeText={(v) => handleFieldChange("customerPhone", v)}
                  keyboardType="phone-pad"
                />
                <Field
                  placeholder="Email"
                  value={receipt.customerEmail || ""}
                  onChangeText={(v) => handleFieldChange("customerEmail", v)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Field
                  placeholder="Address"
                  value={receipt.customerAddress || ""}
                  onChangeText={(v) => handleFieldChange("customerAddress", v)}
                />
              </View>
            ) : null}
          </View>

          {/* Items */}
          <Divider className="mb-1" />
          <View className="space-y-3">
            <View className="flex-row items-center justify-between gap-2">
              <Text className="text-[11px] uppercase tracking-wider font-extrabold text-zinc-400">Items</Text>
              {store.products.length > 0 ? (
                <Pressable onPress={() => setShowProducts(!showProducts)}>
                  <Text className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                    {showProducts ? "Hide saved products" : "Use a saved product"}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {receipt.items.map((item, idx) => (
              <View key={idx} className="p-3 bg-zinc-50/70 dark:bg-zinc-900/40 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2">
                {store.products.length > 0 && showProducts ? (
                  <SelectField
                    label="Saved product"
                    value=""
                    onChange={(v) => handleProductSelect(idx, v)}
                    options={[
                      { label: "-- Choose --", value: "" },
                      ...store.products.map((p) => ({
                        label: `${p.name} (${currency}${p.price})`,
                        value: p.productId,
                      })),
                    ]}
                  />
                ) : null}
                <Field
                  label="Description *"
                  placeholder="UI Design Retainer, Consulting hours, etc."
                  value={item.name}
                  onChangeText={(v) => handleItemChange(idx, "name", v)}
                />
                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <Field
                      label="Qty"
                      value={String(item.quantity)}
                      onChangeText={(v) => handleItemChange(idx, "quantity", Number(v))}
                      keyboardType="numeric"
                    />
                  </View>
                  <View className="flex-[1.5]">
                    <Field
                      label={`Price (${currency})`}
                      value={String(item.price)}
                      onChangeText={(v) => handleItemChange(idx, "price", Number(v))}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View className="flex-1 items-end justify-end pb-2.5">
                    <Text className="text-[10px] uppercase font-bold text-zinc-400">Total</Text>
                    <Text className="text-sm font-bold text-zinc-700 dark:text-zinc-300">
                      {currency}{(item.quantity * item.price || 0).toFixed(2)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => removeItemRow(idx)}
                    disabled={receipt.items.length <= 1}
                    className="self-end p-2 mb-1 opacity-70 disabled:opacity-30"
                  >
                    <Trash2 size={15} color="#f43f5e" />
                  </Pressable>
                </View>
              </View>
            ))}

            <Btn variant="secondary" onPress={addItemRow}>
              <Plus size={15} color="#52525b" />
              <Text className="text-xs font-bold text-zinc-700 dark:text-zinc-200 ml-1">Add Item Line</Text>
            </Btn>
          </View>

          {/* Payment */}
          <Divider className="mb-1" />
          <View className="space-y-3">
            <Text className="text-[11px] uppercase tracking-wider font-extrabold text-zinc-400">Payment</Text>
            <View className="flex-row gap-3">
              <View className="flex-1">
                <SelectField
                  label="Method"
                  value={receipt.paymentMethod}
                  onChange={(v) => handleFieldChange("paymentMethod", v)}
                  options={[
                    { label: "Cash", value: "Cash" },
                    { label: "Credit Card", value: "Credit Card" },
                    { label: "Bank Transfer", value: "Bank Transfer" },
                    { label: "PayPal", value: "PayPal" },
                    { label: "Mobile Money", value: "Mobile Money" },
                  ]}
                />
              </View>
              <View className="flex-1">
                <SelectField
                  label="Status"
                  value={receipt.paymentStatus}
                  onChange={(v) => handleFieldChange("paymentStatus", v)}
                  options={[
                    { label: "Paid", value: "paid" },
                    { label: "Pending", value: "pending" },
                    { label: "Overdue", value: "overdue" },
                  ]}
                />
              </View>
            </View>

            <Btn variant="ghost" className="justify-start px-0" onPress={() => setShowNotes(!showNotes)}>
              <Text className="text-xs font-bold text-zinc-500">
                {showNotes ? "− Hide Notes" : "+ Add Notes"}
              </Text>
            </Btn>
            {showNotes ? (
              <Field
                placeholder="e.g. Terms: Net 15. Thank you for your business!"
                value={receipt.notes}
                onChangeText={(v) => handleFieldChange("notes", v)}
                multiline
                numberOfLines={3}
                className="h-20"
              />
            ) : null}
          </View>

          {/* Financial summary */}
          <View className="bg-zinc-50/70 dark:bg-zinc-900/40 p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 space-y-3">
            <Text className="text-[11px] uppercase tracking-wider font-extrabold text-zinc-400">Financial Summary</Text>

            <View className="flex-row justify-between">
              <Text className="text-sm text-zinc-500 font-medium">Subtotal</Text>
              <Text className="text-sm font-bold text-zinc-800 dark:text-zinc-200">
                {currency}{receipt.subtotal.toFixed(2)}
              </Text>
            </View>

            <Pressable onPress={() => setShowAdjustments(!showAdjustments)} className="flex-row items-center gap-1">
              <View style={{ transform: [{ rotate: showAdjustments ? "180deg" : "0deg" }] }}>
                <ChevronDown size={14} color="#4f46e5" />
              </View>
              <Text className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                Discount, tax or shipping
              </Text>
            </Pressable>
            {showAdjustments ? (
              <View className="flex-row gap-2">
                <View className="flex-1">
                  <Field label={`Discount (${currency})`} value={String(receipt.discount)} onChangeText={(v) => handleFieldChange("discount", Number(v))} keyboardType="decimal-pad" />
                </View>
                <View className="flex-1">
                  <Field label="Tax Rate (%)" value={String(receipt.tax)} onChangeText={(v) => handleFieldChange("tax", Number(v))} keyboardType="decimal-pad" />
                </View>
                <View className="flex-1">
                  <Field label={`Shipping (${currency})`} value={String(receipt.shipping)} onChangeText={(v) => handleFieldChange("shipping", Number(v))} keyboardType="decimal-pad" />
                </View>
              </View>
            ) : null}

            <Divider className="my-1" />
            <View className="flex-row justify-between items-center">
              <Text className="text-sm font-bold text-zinc-700 dark:text-zinc-300">Grand Total</Text>
              <Text className="font-extrabold text-lg text-zinc-950 dark:text-white">
                {currency}{receipt.total.toFixed(2)}
              </Text>
            </View>
          </View>

        </Card>
        ) : (
          <QuickReceiptForm
            initialReceipt={store.activeReceipt}
            currencySymbol={currency}
            businessName={store.businessProfile.name}
            isRegisteredUser={isRegisteredUser}
            guestCount={store.receipts.length}
            guestMax={GUEST_MAX_RECEIPTS}
            onSave={saveReceipt}
            onPreview={(r) => navigation.navigate("Preview", { receipt: r })}
            onSetupBusiness={() => navigation.navigate("Settings")}
          />
        )}

        {/* QR Scanner Modal */}
        <ScannerScreen
          visible={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanned={(result) => {
            setReceipt(result.receipt);
            setScannerOpen(false);
            setScanStatus({ success: true, message: result.message });
            setTimeout(() => setScanStatus(null), 2500);
          }}
        />
      </ScrollView>

      {mode === "detailed" ? (
        <View className="flex-row items-center gap-2 bg-white dark:bg-zinc-950 px-4 py-3">
          <View className="flex-1">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">Total</Text>
            <Text className="font-mono text-lg font-extrabold text-zinc-900 dark:text-white">
              {currency}{receipt.total.toFixed(2)}
            </Text>
          </View>
          <Btn variant="secondary" onPress={() => navigation.navigate("Preview", { receipt })} className="h-11">
            <Eye size={16} color="#52525b" />
            <Text className="text-[12px] font-bold text-zinc-700 dark:text-zinc-300 ml-1">Preview</Text>
          </Btn>
          <Btn onPress={handleSave} className="h-11">
            <Save size={16} color="#ffffff" />
            <Text className="text-[12px] font-bold text-white ml-1">Save</Text>
          </Btn>
        </View>
      ) : null}
      </View>
    </Screen>
  );
}
