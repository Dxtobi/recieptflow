import React, { useState } from "react";
import { Customer } from "../types";
import { Plus, Search, UserPlus, Phone, Mail, MapPin } from "lucide-react";
import Divider from "./Divider";

interface CustomerManagerProps {
  customers: Customer[];
  onAdd: (customer: Omit<Customer, "customerId" | "userId">) => Promise<any>;
  isRegisteredUser: boolean;
}

const inputStyle = {
  background: "var(--canvas)",
  borderColor: "var(--line)",
  color: "var(--ink)",
} as const;

export default function CustomerManager({
  customers,
  onAdd,
  isRegisteredUser,
}: CustomerManagerProps) {
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);

  const isGuest = !isRegisteredUser;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    try {
      await onAdd({ name, phone, email, address });
      setName("");
      setPhone("");
      setEmail("");
      setAddress("");
      setShowAddForm(false);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const filtered = customers.filter(c =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.email.toLowerCase().includes(search.toLowerCase()) ||
    (c.phone && c.phone.includes(search))
  );

  const inputClass = "tap-target w-full rounded-xl border px-4 text-[15px] outline-none";

  return (
    <div className="space-y-4 pb-2">
      {isGuest && (
        <div
          className="rounded-2xl border p-4 text-[12px] leading-relaxed"
          style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--muted)" }}
        >
          Your customer list is saved locally in your browser. Sign in to sync across devices.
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
            placeholder="Search customer name, email or phone"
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
          <UserPlus className="h-4.5 w-4.5" /> Add customer
        </button>
      </div>

      {/* Add form */}
      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border p-5"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <h4 className="text-[15px] font-extrabold" style={{ color: "var(--ink)" }}>New customer</h4>
          <div>
            <label htmlFor="cust-name" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Customer / company name *</label>
            <input id="cust-name" required type="text" placeholder="e.g. Acme Corporation" value={name} onChange={(e) => setName(e.target.value)} className={`${inputClass} mt-2`} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="cust-phone" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Phone <span className="font-normal">(optional)</span></label>
            <input id="cust-phone" type="tel" placeholder="+1 (555) 000-0000" value={phone} onChange={(e) => setPhone(e.target.value)} className={`${inputClass} mt-2`} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="cust-email" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Email <span className="font-normal">(optional)</span></label>
            <input id="cust-email" type="email" placeholder="finance@acme.com" value={email} onChange={(e) => setEmail(e.target.value)} className={`${inputClass} mt-2`} style={inputStyle} />
          </div>
          <div>
            <label htmlFor="cust-address" className="text-[12px] font-bold" style={{ color: "var(--muted)" }}>Address <span className="font-normal">(optional)</span></label>
            <input id="cust-address" type="text" placeholder="Street, city" value={address} onChange={(e) => setAddress(e.target.value)} className={`${inputClass} mt-2`} style={inputStyle} />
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
              <Plus className="h-4 w-4" /> {loading ? "Adding…" : "Save customer"}
            </button>
          </div>
        </form>
      )}

      {/* Customer list */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed px-5 py-10 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            <UserPlus className="h-6 w-6" />
          </div>
          <p className="mt-4 text-[14px] font-bold" style={{ color: "var(--ink)" }}>No customers yet</p>
          <p className="mx-auto mt-1 max-w-[260px] text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Tap “Add customer” to save someone you bill often — receipts fill in their details automatically.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((cust) => (
            <article
              key={cust.customerId}
              className="rounded-2xl border p-4"
              style={{ background: "var(--surface)", borderColor: "var(--line)" }}
            >
              <div className="flex items-center gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[13px] font-extrabold uppercase"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                >
                  {cust.name.slice(0, 2)}
                </div>
                <div className="min-w-0 flex-1">
                  <h4 className="truncate text-[14px] font-bold" style={{ color: "var(--ink)" }}>{cust.name}</h4>
                  <p className="truncate text-[11px]" style={{ color: "var(--muted)" }}>ID: {cust.customerId}</p>
                </div>
              </div>

              {(cust.phone || cust.email || cust.address) && (
                <>
                  <Divider className="my-3" />
                  <div className="space-y-1.5 text-[12px]" style={{ color: "var(--muted)" }}>
                    {cust.phone && (
                      <p className="flex items-center gap-2">
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 truncate">{cust.phone}</span>
                      </p>
                    )}
                    {cust.email && (
                      <p className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 truncate">{cust.email}</span>
                      </p>
                    )}
                    {cust.address && (
                      <p className="flex items-center gap-2">
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span className="min-w-0 truncate">{cust.address}</span>
                      </p>
                    )}
                  </div>
                </>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
