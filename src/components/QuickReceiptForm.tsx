import React, { useEffect, useState } from "react";
import { ArrowRight, Check, Eye, ReceiptText, Save, Sparkles } from "lucide-react";
import { Receipt } from "../types";
import { formatCurrency, generateReceiptNumber } from "../utils";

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

const suggestions = ["Sale", "Service", "Food", "Airtime"];

const currencies = [
  { symbol: "₦", label: "₦ NGN" },
  { symbol: "$", label: "$ USD" },
  { symbol: "€", label: "€ EUR" },
  { symbol: "£", label: "£ GBP" },
  { symbol: "₹", label: "₹ INR" },
  { symbol: "¥", label: "¥ JPY" },
];

const styles: { value: NonNullable<Receipt["templateStyle"]> }[] = [
  { value: "classic" },
  { value: "modern" },
  { value: "minimal" },
  { value: "thermal" },
];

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
  const [currency, setCurrency] = useState(initialReceipt.currency || currencySymbol);
  const [style, setStyle] = useState(initialReceipt.templateStyle || "classic");

  useEffect(() => {
    setAmount(initialReceipt.total ? String(initialReceipt.total) : "");
    setDescription(
      initialReceipt.items[0]?.name && initialReceipt.items.length === 1 ? initialReceipt.items[0].name : ""
    );
    setCustomer(initialReceipt.customerName || "");
    setStatus(initialReceipt.receiptId && initialReceipt.paymentStatus === "pending" ? "pending" : "paid");
    setCurrency(initialReceipt.currency || currencySymbol);
    setStyle(initialReceipt.templateStyle || "classic");
  }, [initialReceipt, currencySymbol]);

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
    currency,
    templateStyle: style,
    notes: initialReceipt.notes || "Thank you for your business!",
    receiptNumber: initialReceipt.receiptNumber || generateReceiptNumber("RF"),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-3 rounded-2xl border px-4 py-3.5" style={{ background: "var(--accent-soft)", borderColor: "var(--accent-line)" }}>
        <Sparkles className="mt-0.5 h-5 w-5 shrink-0" style={{ color: "var(--accent)" }} />
        <div>
          <p className="text-[13px] font-bold" style={{ color: "var(--ink)" }}>Just one payment?</p>
          <p className="mt-0.5 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Enter the amount. Everything else is optional.
          </p>
        </div>
      </div>

      <section className="rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <label htmlFor="quick-amount" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Amount paid</label>
        <div className="mt-2 flex items-center gap-2 rounded-2xl border px-4" style={{ background: "var(--canvas)", borderColor: "var(--line)" }}>
          <span className="font-mono text-[26px] font-bold" style={{ color: "var(--muted)" }}>{currency}</span>
          <input
            id="quick-amount"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="quick-input w-full bg-transparent py-4 font-mono text-[32px] font-bold tracking-tight outline-none"
            style={{ color: "var(--ink)" }}
          />
        </div>
        <p className="mt-2 text-[11px]" style={{ color: "var(--muted)" }}>The total that appears on the receipt.</p>
      </section>

      <section className="space-y-4 rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <div>
          <p className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Currency for this receipt</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {currencies.map((c) => {
              const active = currency === c.symbol;
              return (
                <button
                  key={c.symbol}
                  type="button"
                  onClick={() => setCurrency(c.symbol)}
                  className="rounded-full border px-3 py-1.5 text-[12px] font-bold transition active:scale-95"
                  style={{
                    background: active ? "var(--accent)" : "var(--canvas)",
                    borderColor: active ? "var(--accent)" : "var(--line)",
                    color: active ? "var(--accent-ink)" : "var(--muted)",
                  }}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>
        <div>
          <p className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Receipt style</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {styles.map((s) => {
              const active = style === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  onClick={() => setStyle(s.value)}
                  className="rounded-full border px-3 py-1.5 text-[12px] font-bold capitalize transition active:scale-95"
                  style={{
                    background: active ? "var(--accent)" : "var(--canvas)",
                    borderColor: active ? "var(--accent)" : "var(--line)",
                    color: active ? "var(--accent-ink)" : "var(--muted)",
                  }}
                >
                  {s.value}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <div>
          <label htmlFor="quick-description" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>What was it for? <span className="font-normal">(optional)</span></label>
          <input
            id="quick-description"
            type="text"
            placeholder="e.g. Hair cut, lunch, airtime"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="quick-input tap-target mt-2 w-full rounded-xl border px-4 text-[15px] outline-none"
            style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--ink)" }}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {suggestions.map((s) => {
            const active = description.trim().toLowerCase() === s.toLowerCase();
            return (
              <button
                key={s}
                type="button"
                onClick={() => setDescription(active ? "" : s)}
                className="flex items-center gap-1 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition active:scale-95"
                style={{
                  background: active ? "var(--accent-soft)" : "var(--canvas)",
                  borderColor: active ? "var(--accent-line)" : "var(--line)",
                  color: active ? "var(--accent)" : "var(--muted)",
                }}
              >
                {active ? <Check className="h-3.5 w-3.5" /> : null}{s}
              </button>
            );
          })}
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <div>
          <label htmlFor="quick-customer" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Customer name <span className="font-normal">(optional)</span></label>
          <input
            id="quick-customer"
            type="text"
            placeholder="Leave blank for a walk-in sale"
            value={customer}
            onChange={(e) => setCustomer(e.target.value)}
            className="quick-input tap-target mt-2 w-full rounded-xl border px-4 text-[15px] outline-none"
            style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--ink)" }}
          />
        </div>
        <div>
          <p className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Payment status</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(["paid", "pending"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatus(s)}
                className="tap-target rounded-xl border text-[13px] font-bold capitalize transition active:scale-95"
                style={{
                  background: status === s ? "var(--accent)" : "var(--canvas)",
                  borderColor: status === s ? "var(--accent)" : "var(--line)",
                  color: status === s ? "var(--accent-ink)" : "var(--muted)",
                }}
              >
                {s}
              </button>
            ))}
          </div>
        </div>
      </section>

      {!businessName && (
        <button type="button" onClick={onSetupBusiness} className="tap-target flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
          <ReceiptText className="h-5 w-5 shrink-0" style={{ color: "var(--accent)" }} />
          <span className="flex-1 text-[12px] font-semibold" style={{ color: "var(--ink)" }}>Add your business name so receipts show who issued them.</span>
          <ArrowRight className="h-4 w-4" style={{ color: "var(--muted)" }} />
        </button>
      )}

      <section className="rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>Live preview</p>
        <div className="mt-3 rounded-xl border border-dashed px-4 py-4 text-center" style={{ borderColor: "var(--line)" }}>
          <p className="text-[13px] font-extrabold tracking-tight" style={{ color: "var(--ink)" }}>{businessName || "My Business"}</p>
          <p className="mt-1 text-[11px]" style={{ color: "var(--muted)" }}>
            {description.trim() || "Purchase"}{customer.trim() ? ` · ${customer.trim()}` : ""}
          </p>
          <p className="mt-3 font-mono text-[28px] font-bold tracking-tight" style={{ color: "var(--ink)" }}>
            {formatCurrency(value, currency)}
          </p>
          <span className="mt-2 inline-block rounded-full px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider" style={{ background: status === "paid" ? "#d1fae5" : "var(--accent-soft)", color: status === "paid" ? "#065f46" : "var(--accent)" }}>
            {status}
          </span>
        </div>
      </section>

      <div className="space-y-2 pb-2">
        <button
          type="button"
          disabled={!valid}
          onClick={() => onSave(buildReceipt())}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[15px] font-bold shadow-[0_12px_24px_-12px_rgba(79,70,229,0.9)] transition active:scale-[0.98] disabled:opacity-40"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
        >
          <Save className="h-5 w-5" /> Save receipt
        </button>
        <button
          type="button"
          disabled={!valid}
          onClick={() => onPreview(buildReceipt())}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border py-3.5 text-[13px] font-bold transition active:scale-[0.98] disabled:opacity-40"
          style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--ink)" }}
        >
          <Eye className="h-4 w-4" /> Preview first
        </button>
        <p className="pt-1 text-center text-[11px]" style={{ color: "var(--muted)" }}>
          {isRegisteredUser
            ? "Saved to your account. Need tax or many items? Switch to Itemized."
            : `Guest mode · ${guestCount}/${guestMax} receipts on this device. Need tax or many items? Switch to Itemized.`}
        </p>
      </div>
    </div>
  );
}
