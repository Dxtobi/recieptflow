import React, { useState } from "react";
import { Receipt } from "../types";
import { formatCurrency, formatDate } from "../utils";
import { Search, Copy, Trash2, Eye, Edit2, ShieldAlert, FileText } from "lucide-react";
import Divider from "./Divider";

interface HistoryListProps {
  receipts: Receipt[];
  currencySymbol: string;
  onSelect: (receipt: Receipt) => void;
  onEdit: (receipt: Receipt) => void;
  onDuplicate: (receipt: Receipt) => void;
  onDelete: (receiptId: string) => void;
  isRegisteredUser: boolean;
  onPromptAuth: () => void;
}

const statusChips = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "overdue", label: "Overdue" },
];

export default function HistoryList({
  receipts,
  currencySymbol,
  onSelect,
  onEdit,
  onDuplicate,
  onDelete,
  isRegisteredUser,
  onPromptAuth
}: HistoryListProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [pendingDelete, setPendingDelete] = useState<Receipt | null>(null);

  const filtered = receipts.filter((r) => {
    const matchesSearch =
      r.customerName.toLowerCase().includes(search.toLowerCase()) ||
      r.receiptNumber.toLowerCase().includes(search.toLowerCase()) ||
      (r.customerEmail && r.customerEmail.toLowerCase().includes(search.toLowerCase()));

    const matchesStatus = statusFilter === "all" || r.paymentStatus === statusFilter;

    return matchesSearch && matchesStatus;
  });

  // Status is information, not decoration: one gray treatment for every state.
  const statusStyle =
    "bg-zinc-200 text-zinc-600 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700";

  const actionBtn =
    "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition active:scale-95";

  return (
    <div className="space-y-4 pb-2">
      {/* Search + status chips */}
      <div
        className="space-y-3 rounded-2xl border p-3.5"
        style={{ background: "var(--surface)", borderColor: "var(--line)" }}
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4.5 w-4.5 -translate-y-1/2"
            style={{ color: "var(--muted)" }}
          />
          <input
            type="text"
            placeholder="Search customer or receipt #"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="tap-target w-full rounded-xl border pl-11 pr-4 text-[15px] outline-none"
            style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--ink)" }}
          />
        </div>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Filter by status">
          {statusChips.map((chip) => {
            const active = statusFilter === chip.value;
            return (
              <button
                key={chip.value}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusFilter(chip.value)}
                className="rounded-full border px-3.5 py-1.5 text-[12px] font-bold transition active:scale-95"
                style={{
                  background: active ? "var(--accent)" : "var(--canvas)",
                  borderColor: active ? "var(--accent)" : "var(--line)",
                  color: active ? "var(--accent-ink)" : "var(--muted)",
                }}
              >
                {chip.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Guest warning banner */}
      {!isRegisteredUser && (
        <div
          className="flex items-center justify-between gap-3 rounded-2xl border p-3.5"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 shrink-0" style={{ color: "var(--muted)" }} />
            <div className="min-w-0">
              <p className="text-[12px] font-bold" style={{ color: "var(--ink)" }}>Guest Mode</p>
              <p className="text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
                Receipts are saved on this device. Sign in to back them up to the cloud.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onPromptAuth}
            className="shrink-0 rounded-xl px-3 py-2.5 text-[12px] font-bold"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          >
            Backup
          </button>
        </div>
      )}

      {/* Receipts list */}
      {filtered.length === 0 ? (
        <div
          className="rounded-2xl border border-dashed px-5 py-10 text-center"
          style={{ background: "var(--surface)", borderColor: "var(--line)" }}
        >
          <div
            className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl"
            style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
          >
            <Search className="h-6 w-6" />
          </div>
          <p className="mt-4 text-[14px] font-bold" style={{ color: "var(--ink)" }}>No receipts found</p>
          <p className="mx-auto mt-1 max-w-[260px] text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
            Try a different search or status, or create your first receipt.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((receipt) => (
            <article
              key={receipt.receiptId || receipt.receiptNumber}
              className="rounded-2xl border p-4"
              style={{ background: "var(--surface)", borderColor: "var(--line)" }}
            >
              {/* Customer row */}
              <div className="flex items-start gap-3">
                <div
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                  style={{ background: "var(--canvas)", color: "var(--muted)" }}
                >
                  <FileText className="h-5 w-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="min-w-0 truncate text-[14px] font-bold" style={{ color: "var(--ink)" }}>
                      {receipt.customerName || "Walk-in customer"}
                    </h4>
                    <span
                      className={`shrink-0 rounded-full border px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${statusStyle}`}
                    >
                      {receipt.paymentStatus}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate font-mono text-[11px]" style={{ color: "var(--muted)" }}>
                    {receipt.receiptNumber}
                  </p>
                  <p className="mt-0.5 truncate text-[11px]" style={{ color: "var(--muted)" }}>
                    Issued {formatDate(receipt.issueDate)} • {receipt.paymentMethod}
                  </p>
                </div>
              </div>

              <Divider className="my-3.5" />

              {/* Amount + actions */}
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0 shrink-0">
                  <p className="whitespace-nowrap font-mono text-[15px] font-extrabold" style={{ color: "var(--ink)" }}>
                    {formatCurrency(receipt.total, receipt.currency || currencySymbol)}
                  </p>
                  <p className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>
                    {receipt.items.length} {receipt.items.length === 1 ? "item" : "items"}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSelect(receipt)}
                    aria-label={`Preview receipt for ${receipt.customerName}`}
                    title="Preview"
                    className={actionBtn}
                    style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--muted)" }}
                  >
                    <Eye className="h-4.5 w-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEdit(receipt)}
                    aria-label={`Edit receipt for ${receipt.customerName}`}
                    title="Edit"
                    className={actionBtn}
                    style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--muted)" }}
                  >
                    <Edit2 className="h-4.5 w-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicate(receipt)}
                    aria-label={`Duplicate receipt for ${receipt.customerName}`}
                    title="Duplicate"
                    className={actionBtn}
                    style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--muted)" }}
                  >
                    <Copy className="h-4.5 w-4.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(receipt)}
                    aria-label={`Delete receipt for ${receipt.customerName}`}
                    title="Delete"
                    className={actionBtn}
                    style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--muted)" }}
                  >
                    <Trash2 className="h-4.5 w-4.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Delete confirmation sheet */}
      {pendingDelete && (
        <div className="absolute inset-0 z-[70] flex items-end" role="dialog" aria-modal="true" aria-label="Confirm delete receipt">
          <button
            type="button"
            aria-label="Cancel delete"
            onClick={() => setPendingDelete(null)}
            className="absolute inset-0 bg-[#0a0a12]/60 backdrop-blur-[2px]"
          />
          <div
            className="relative w-full animate-[sheet_.3s_cubic-bezier(.2,.8,.2,1)] rounded-t-[28px] border-t p-6 pb-8 shadow-[0_-20px_50px_-20px_rgba(0,0,0,0.35)]"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <div className="mx-auto mb-5 h-1 w-10 rounded-full" style={{ background: "var(--line)" }} />
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
              <Trash2 className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-[20px] font-extrabold tracking-[-0.035em]" style={{ color: "var(--ink)" }}>
              Delete this receipt?
            </h3>
            <p className="mt-1.5 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>
              <span className="font-bold" style={{ color: "var(--ink)" }}>{pendingDelete.customerName || "Walk-in customer"}</span>
              {" "}· {formatCurrency(pendingDelete.total, currencySymbol)} · {pendingDelete.receiptNumber}
            </p>
            <p className="mt-1 text-[12px]" style={{ color: "var(--muted)" }}>
              This can't be undone.
            </p>
            <div className="mt-6 flex gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="tap-target flex-1 rounded-2xl border py-3.5 text-[14px] font-bold"
                style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--ink)" }}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = pendingDelete.receiptId;
                  setPendingDelete(null);
                  if (id) onDelete(id);
                }}
                className="tap-target flex flex-1 items-center justify-center gap-2 rounded-2xl bg-rose-600 py-3.5 text-[14px] font-bold text-white active:bg-rose-700"
              >
                <Trash2 className="h-4.5 w-4.5" /> Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
