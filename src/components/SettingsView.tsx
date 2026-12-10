import React, { useState } from "react";
import { BusinessProfile } from "../types";
import { Check, ChevronDown, FileText, Save, ShieldAlert, Sparkles } from "lucide-react";
import { useTheme } from "./ThemeContext";
import Divider from "./Divider";

interface SettingsViewProps {
  initialProfile: BusinessProfile;
  onSaveProfile: (profile: BusinessProfile) => Promise<boolean | void>;
  isRegisteredUser: boolean;
  onPromptAuth: () => void;
}

/** Downscale a chosen logo to max 512px so it stays light in local
 *  storage and renders crisply on receipts. */
async function downscaleLogo(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const max = 512;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas unavailable");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  } finally {
    URL.revokeObjectURL(url);
  }
}

const inputClass =
  "tap-target w-full rounded-xl border px-4 text-[15px] outline-none";

export default function SettingsView({
  initialProfile,
  onSaveProfile,
  isRegisteredUser,
  onPromptAuth,
}: SettingsViewProps) {
  const [profile, setProfile] = useState<BusinessProfile>(initialProfile);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showMore, setShowMore] = useState(false);
  const { theme, toggleTheme } = useTheme();

  const field = (key: keyof BusinessProfile, value: string) =>
    setProfile((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    const result = await onSaveProfile(profile);
    if (result === false) {
      setSaveError("Couldn't save — check your connection and try again.");
      return;
    }
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const surface = "var(--surface)";
  const line = "var(--line)";
  const ink = "var(--ink)";
  const muted = "var(--muted)";

  return (
    <form onSubmit={handleSubmit} className="space-y-4 pb-4">
      <div>
        <h2 className="text-[25px] font-extrabold leading-tight tracking-[-0.04em]" style={{ color: ink }}>
          Business settings
        </h2>
        <p className="mt-1 text-[13px]" style={{ color: muted }}>
          Only a name is required. The rest is optional.
        </p>
      </div>

      <section className="space-y-4 rounded-2xl border p-5" style={{ background: surface, borderColor: line }}>
        <div className="flex items-center gap-3">
          {profile.logo ? (
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border" style={{ borderColor: line }}>
              <img src={profile.logo} alt="Business logo" className="h-full w-full object-contain" />
              <button
                type="button"
                aria-label="Remove logo"
                onClick={() => field("logo", "")}
                className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-rose-500 text-[13px] font-bold text-white"
              >
                ×
              </button>
            </div>
          ) : (
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
              <FileText className="h-7 w-7" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <label className="text-[12px] font-bold" style={{ color: muted }}>Logo (optional)</label>
            <label className="tap-target mt-1 flex cursor-pointer items-center justify-center rounded-xl border px-3 text-[12px] font-bold" style={{ borderColor: line, background: "var(--canvas)", color: ink }}>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    field("logo", await downscaleLogo(file));
                  } catch {
                    const reader = new FileReader();
                    reader.onload = (ev) => field("logo", ev.target?.result as string);
                    reader.readAsDataURL(file);
                  }
                }}
              />
              {profile.logo ? "Change logo" : "Upload logo"}
            </label>
          </div>
        </div>

        <div>
          <label htmlFor="biz-name" className="text-[12px] font-bold" style={{ color: muted }}>Business name</label>
          <input
            id="biz-name"
            required
            type="text"
            placeholder="e.g. Ada's Store"
            value={profile.name}
            onChange={(e) => field("name", e.target.value)}
            className={`${inputClass} mt-2`}
            style={{ background: "var(--canvas)", borderColor: line, color: ink }}
          />
          <p className="mt-1.5 text-[11px]" style={{ color: muted }}>Printed at the top of every receipt.</p>
        </div>

        <div>
          <label htmlFor="biz-currency" className="text-[12px] font-bold" style={{ color: muted }}>Currency</label>
          <select
            id="biz-currency"
            value={profile.currency}
            onChange={(e) => field("currency", e.target.value)}
            className={`${inputClass} mt-2`}
            style={{ background: "var(--canvas)", borderColor: line, color: ink }}
          >
            <option value="₦">NGN (₦)</option>
            <option value="$">USD ($)</option>
            <option value="€">EUR (€)</option>
            <option value="£">GBP (£)</option>
            <option value="₹">INR (₹)</option>
            <option value="¥">JPY/CNY (¥)</option>
          </select>
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border p-5" style={{ background: surface, borderColor: line }}>
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4" style={{ color: "var(--accent)" }} />
          <h3 className="text-[14px] font-extrabold" style={{ color: ink }}>Contact details</h3>
          <span className="text-[11px]" style={{ color: muted }}>optional</span>
        </div>
        {[
          { key: "email" as const, label: "Email", placeholder: "you@business.com", type: "email" },
          { key: "phone" as const, label: "Phone", placeholder: "+1 (555) 000-0000", type: "tel" },
          { key: "address" as const, label: "Address", placeholder: "Street, city", type: "text" },
          { key: "website" as const, label: "Website", placeholder: "www.mybrand.com", type: "text" },
        ].map((item) => (
          <div key={item.key}>
            <label htmlFor={`biz-${item.key}`} className="text-[12px] font-bold" style={{ color: muted }}>{item.label}</label>
            <input
              id={`biz-${item.key}`}
              type={item.type}
              placeholder={item.placeholder}
              value={profile[item.key]}
              onChange={(e) => field(item.key, e.target.value)}
              className={`${inputClass} mt-2`}
              style={{ background: "var(--canvas)", borderColor: line, color: ink }}
            />
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border" style={{ background: surface, borderColor: line }}>
        <button
          type="button"
          onClick={() => setShowMore((v) => !v)}
          className="tap-target flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        >
          <span>
            <span className="block text-[14px] font-extrabold" style={{ color: ink }}>More receipt details</span>
            <span className="text-[11px]" style={{ color: muted }}>Bank info, signature and stamp</span>
          </span>
          <ChevronDown className="h-5 w-5 transition-transform" style={{ color: muted, transform: showMore ? "rotate(180deg)" : "none" }} />
        </button>
        {showMore && (
          <div className="space-y-4 px-5 pt-1 pb-5">
            <Divider className="mb-4" />
            <div>
              <label htmlFor="biz-bank" className="text-[12px] font-bold" style={{ color: muted }}>Bank details</label>
              <textarea
                id="biz-bank"
                rows={3}
                placeholder="Bank, account number, routing"
                value={profile.bankDetails}
                onChange={(e) => field("bankDetails", e.target.value)}
                className="mt-2 w-full rounded-xl border px-4 py-3 text-[15px] outline-none"
                style={{ background: "var(--canvas)", borderColor: line, color: ink }}
              />
            </div>
            <div>
              <label htmlFor="biz-signature" className="text-[12px] font-bold" style={{ color: muted }}>Signature name</label>
              <input
                id="biz-signature"
                type="text"
                placeholder="e.g. Alex River"
                value={profile.signature}
                onChange={(e) => field("signature", e.target.value)}
                className={`${inputClass} mt-2 font-serif italic`}
                style={{ background: "var(--canvas)", borderColor: line, color: ink }}
              />
            </div>
            <div>
              <label htmlFor="biz-stamp" className="text-[12px] font-bold" style={{ color: muted }}>Stamp</label>
              <select
                id="biz-stamp"
                value={profile.stamp ? "active" : ""}
                onChange={(e) => field("stamp", e.target.value ? "active" : "")}
                className={`${inputClass} mt-2`}
                style={{ background: "var(--canvas)", borderColor: line, color: ink }}
              >
                <option value="">No stamp</option>
                <option value="active">Official APPROVED stamp</option>
              </select>
            </div>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border p-5" style={{ background: surface, borderColor: line }}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-bold" style={{ color: ink }}>Dark mode</p>
            <p className="text-[11px]" style={{ color: muted }}>Easier on the eyes at night</p>
          </div>
          <button
            type="button"
            onClick={toggleTheme}
            className="tap-target min-w-0 rounded-xl border px-4 text-[12px] font-bold"
            style={{ background: "var(--canvas)", borderColor: line, color: ink }}
          >
            {theme === "dark" ? "Light" : "Dark"}
          </button>
        </div>
        {!isRegisteredUser && (
          <div className="rounded-xl border p-4" style={{ background: "var(--accent-soft)", borderColor: "var(--accent-line)" }}>
            <ShieldAlert className="h-5 w-5" style={{ color: "var(--accent)" }} />
            <p className="mt-2 text-[13px] font-bold" style={{ color: ink }}>Keep your receipts safe</p>
            <p className="mt-1 text-[12px] leading-relaxed" style={{ color: muted }}>
              Guest data stays on this device. Create a free account to back it up.
            </p>
            <button type="button" onClick={onPromptAuth} className="tap-target mt-3 w-full rounded-xl py-2.5 text-[13px] font-bold" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
              Create free account
            </button>
          </div>
        )}
      </section>

      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 px-4 py-3" style={{ background: surface }}>
        <span className="flex-1 text-[12px] font-semibold" style={{ color: saveError ? "#e11d48" : saveSuccess ? "#0d9488" : muted }}>
          {saveError
            ? saveError
            : saveSuccess
              ? <span className="flex items-center gap-1"><Check className="h-4 w-4" /> Saved</span>
              : "Tap save when you're done"}
        </span>
        <button type="submit" className="tap-target flex items-center gap-2 rounded-xl px-5 py-3 text-[13px] font-bold" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
          <Save className="h-4 w-4" /> Save changes
        </button>
      </div>
    </form>
  );
}
