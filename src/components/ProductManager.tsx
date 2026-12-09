import React, { useState } from "react";
import { Product } from "../types";
import { formatCurrency } from "../utils";
import { Plus, Search, ShoppingBag, Tag } from "lucide-react";

interface ProductManagerProps {
  products: Product[];
  onAdd: (product: Omit<Product, "productId" | "userId">) => Promise<any>;
  currencySymbol: string;
  isRegisteredUser: boolean;
}

const inputStyle = {
  background: "var(--canvas)",
  borderColor: "var(--line)",
  color: "var(--ink)",
} as const;

export default function ProductManager({
  products,
  onAdd,
  currencySymbol,
  isRegisteredUser,
}: ProductManagerProps) {
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [sku, setSku] = useState("");
  const [loading, setLoading] = useState(false);

  const isGuest = !isRegisteredUser;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      await onAdd({ name, price: Number(price) || 0, sku });
      setName("");
      setPrice("");
      setSku("");
      setShowAddForm(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.sku && p.sku.toLowerCase().includes(search.toLowerCase()))
  );

  const inputClass = "tap-target w-full rounded-xl border px-4 text-[15px] outline-none";

  return (
    <div className="space-y-4 pb-2">
      {isGuest && (
        <div
          className="rounded-2xl border p-4 text-[12px] leading-relaxed"
          style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--muted)" }}
        >
          Your products and services are saved locally in your browser. Sign in to sync across devices.
        </div>
      )}

      {/* Search + add */}
      <div className="space-y-2.5">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2"
            style={{ color: "var(--muted)" }}
          />
          <input
            type="text"
            placeholder="Search product name or SKU"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="tap-target w-full rounded-xl border pl-11 pr-4 text-[15px] outline-none"
            style={inputStyle}
          />
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm(!showAddForm)}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl py-3.5 text-[14px] font-bold transition active:scale-[0.98]"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
        >
          <Plus className="h-4.5 w-4.5" /> Add product / service
        </button>
      </div>

      {/* Add form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border p-5"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <h4 className="text-[15px] font-extrabold" style={{ color: "var(--ink)" }}>New product</h4>
          <div>
            <label htmlFor="prod-name" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Product / service name *</label>
            <input id="prod-name" required type="text" placeholder="e.g. Consulting hours" value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-2`} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="prod-price" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Unit price ({currencySymbol}) *</label>
            <input id="prod-price" required type="text" inputMode="decimal" placeholder="0.00" value={price} onChange={(e) => setPrice(e.target.value)} className={`${inputClass} mt-2 font-mono`} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="prod-sku" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>SKU / code <span className="font-normal">(optional)</span></label>
            <input id="prod-sku" type="text" placeholder="e.g. CONSULT-01" value={sku} onChange={(e) => setSku(e.target.value)} className={`${inputClass} mt-2`} style={inputStyle} />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="tap-target flex-1 rounded-2xl border py-3 text-[13px] font-bold"
              style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--ink)" }}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="tap-target flex flex-1 items-center justify-center gap-1.5 rounded-2xl py-3 text-[13px] font-bold disabled:opacity-50"
              style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
            >
              <Plus className="h-4 w-4" /> {loading ? "Saving…" : "Save product"}
            </button>
          </div>
        </form>
      )}

      {/* Product list */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed px-5 py-10 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            <ShoppingBag className="h-6 w-6" />
          </div>
          <p className="mt-4 text-[14px] font-bold" style={{ color: "var(--ink)" }}>No products yet</p>
          <p className="mx-auto mt-1 max-w-[260px] text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Tap “Add product” to build your price list — items fill in automatically when you create receipts.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((prod) => (
            <article
              key={prod.productId}
              className="flex items-center gap-3 rounded-2xl border p-4"
              style={{ background: "var(--surface)", borderColor: "var(--line)" }}
            >
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ background: "var(--canvas)", color: "var(--muted)" }}
              >
                <ShoppingBag className="h-5 w-5" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="truncate text-[14px] font-bold" style={{ color: "var(--ink)" }} title={prod.name}>{prod.name}</h4>
                {prod.sku && (
                  <p className="flex items-center gap-1 text-[11px]" style={{ color: "var(--muted)" }}>
                    <Tag className="h-3 w-3 shrink-0" />
                    <span className="truncate">SKU: {prod.sku}</span>
                  </p>
                )}
              </div>
              <div className="shrink-0 text-right">
                <p className="whitespace-nowrap font-mono text-[14px] font-extrabold" style={{ color: "var(--ink)" }}>
                  {formatCurrency(prod.price, currencySymbol)}
                </p>
                <p className="text-[10px]" style={{ color: "var(--muted)" }}>unit price</p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
