import React, { useState } from "react";
import {
  ArrowRight,
  Check,
  CircleHelp,
  FileText,
  LockKeyhole,
  Moon,
  ScanLine,
  Send,
  Sparkles,
  Sun,
  WalletCards,
  X as CloseIcon,
} from "lucide-react";
import { useTheme } from "./ThemeContext";

export const ONBOARD_KEY = "receiptflow-onboarding:v1";

export function hasSeenOnboarding(): boolean {
  try {
    return localStorage.getItem(ONBOARD_KEY) === "done";
  } catch {
    return false;
  }
}

export function markOnboardingDone(): void {
  try {
    localStorage.setItem(ONBOARD_KEY, "done");
  } catch {
    /* storage may be unavailable in private mode */
  }
}

type Step = {
  title: string;
  body: string;
  icon: React.ComponentType<{ className?: string }>;
  tint: string;
};

const steps: Step[] = [
  {
    title: "Create a receipt in a minute",
    body: "Add a customer and a few items. Discounts, tax and totals calculate themselves.",
    icon: FileText,
    tint: "var(--accent-soft)",
  },
  {
    title: "Send it straight away",
    body: "Save a clean PDF or image, or share the receipt on WhatsApp in one tap.",
    icon: Send,
    tint: "var(--mint-soft)",
  },
  {
    title: "Keep every sale together",
    body: "Your receipts, customers and products stay organized and easy to find.",
    icon: WalletCards,
    tint: "var(--amber-soft)",
  },
];

function StepArt({ index }: { index: number }) {
  const Icon = steps[index].icon;
  return (
    <div className="relative mx-auto flex h-56 w-full max-w-[280px] items-center justify-center" aria-hidden="true">
      <div className="absolute h-48 w-48 rounded-full opacity-70 blur-2xl" style={{ background: steps[index].tint }} />
      <div className="absolute h-40 w-40 rounded-full border border-dashed opacity-40" style={{ borderColor: "var(--accent-line)" }} />
      <div className="absolute -left-1 top-8 flex h-12 w-12 rotate-[-14deg] items-center justify-center rounded-2xl border shadow-lg" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <Icon className="h-6 w-6" style={{ color: "var(--accent)" }} />
      </div>
      <div className="absolute right-0 top-6 flex h-11 w-11 rotate-[12deg] items-center justify-center rounded-2xl border shadow-md" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <Sparkles className="h-5 w-5" style={{ color: "var(--success)" }} />
      </div>

      <div className="relative z-10 w-52 rotate-[-3deg] rounded-2xl border bg-[var(--surface)] p-5 shadow-[0_18px_40px_-16px_rgba(24,24,48,0.35)]" style={{ borderColor: "var(--line)" }}>
        <div className="flex items-center justify-between pb-3" style={{ borderBottom: "1px dashed var(--line)" }}>
          <div className="h-2.5 w-16 rounded-full" style={{ background: "var(--ink)", opacity: 0.85 }} />
          <div className="h-2 w-8 rounded-full" style={{ background: "var(--line)" }} />
        </div>
        <div className="space-y-2.5 py-4">
          <div className="flex justify-between gap-3">
            <div className="h-2 w-20 rounded-full" style={{ background: "var(--line)" }} />
            <div className="h-2 w-8 rounded-full" style={{ background: "var(--line)" }} />
          </div>
          <div className="flex justify-between gap-3">
            <div className="h-2 w-24 rounded-full" style={{ background: "var(--line)" }} />
            <div className="h-2 w-10 rounded-full" style={{ background: "var(--line)" }} />
          </div>
          <div className="flex justify-between gap-3">
            <div className="h-2 w-14 rounded-full" style={{ background: "var(--line)" }} />
            <div className="h-2 w-7 rounded-full" style={{ background: "var(--line)" }} />
          </div>
        </div>
        <div className="flex items-center justify-between pt-3" style={{ borderTop: "1px dashed var(--line)" }}>
          <div className="h-2 w-10 rounded-full" style={{ background: "var(--ink)", opacity: 0.7 }} />
          <div className="h-3 w-16 rounded-full" style={{ background: "var(--accent)" }} />
        </div>
      </div>

      <div className="absolute -bottom-1 right-7 flex h-10 w-10 items-center justify-center rounded-full border-4 shadow-lg" style={{ background: "var(--success)", borderColor: "var(--canvas)" }}>
        <Check className="h-5 w-5 text-white" strokeWidth={3} />
      </div>
    </div>
  );
}

/**
 * Brand mark with no background tile: the black-B mark on light surfaces,
 * the white-B mark on dark surfaces. Transparent PNGs, so it sits directly
 * on whatever background the theme provides.
 */
export function LogoMark({ className = "h-12 w-12" }: { className?: string }) {
  return (
    <>
      <img src="/logo-black.png" alt="" aria-hidden="true" className={`${className} object-contain dark:hidden`} />
      <img src="/logo-white.png" alt="" aria-hidden="true" className={`${className} hidden object-contain dark:block`} />
    </>
  );
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const { theme, toggleTheme } = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
      className={`flex items-center justify-center rounded-2xl border transition active:scale-95 ${compact ? "h-11 w-11" : "h-12 w-12"}`}
      style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--muted)" }}
    >
      {theme === "dark" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </button>
  );
}

export function WelcomeScreen({
  onStart,
  onGuide,
  onSignIn,
}: {
  onStart: () => void;
  onGuide: () => void;
  onSignIn: () => void;
}) {
  return (
    <div className="flex h-full flex-col px-7 pb-8 pt-10">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <LogoMark className="h-12 w-12 shrink-0" />
          <div>
            <p className="text-[17px] font-extrabold leading-tight tracking-[-0.03em]" style={{ color: "var(--ink)" }}>BillFlow</p>
            <p className="text-[11px] font-medium" style={{ color: "var(--muted)" }}>Receipts, made simple</p>
          </div>
        </div>
        <ThemeToggle compact />
      </div>

      <div className="flex flex-1 flex-col justify-center py-4">
        <div className="relative mx-auto mb-8 flex h-52 w-full max-w-[270px] items-center justify-center">
          <div className="absolute h-40 w-40 rounded-full opacity-70 blur-3xl" style={{ background: "var(--accent-soft)" }} />
          <div className="relative w-48 rotate-[-4deg] rounded-3xl border bg-[var(--surface)] p-5 shadow-[0_24px_50px_-20px_rgba(24,24,48,0.35)]" style={{ borderColor: "var(--line)" }}>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                <FileText className="h-4 w-4" />
              </div>
              <div className="h-2 w-12 rounded-full" style={{ background: "var(--line)" }} />
            </div>
            <div className="space-y-2.5">
              <div className="flex justify-between"><div className="h-2 w-20 rounded-full" style={{ background: "var(--line)" }} /><div className="h-2 w-9 rounded-full" style={{ background: "var(--line)" }} /></div>
              <div className="flex justify-between"><div className="h-2 w-24 rounded-full" style={{ background: "var(--line)" }} /><div className="h-2 w-11 rounded-full" style={{ background: "var(--line)" }} /></div>
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-dashed pt-3" style={{ borderColor: "var(--line)" }}>
              <span className="text-[10px] font-bold" style={{ color: "var(--muted)" }}>TOTAL</span>
              <span className="font-mono text-base font-bold" style={{ color: "var(--ink)" }}>248.00</span>
            </div>
          </div>
          <div className="absolute -bottom-1 right-7 flex h-12 w-12 items-center justify-center rounded-2xl border-4 shadow-xl" style={{ background: "var(--success)", borderColor: "var(--canvas)", color: "#fff" }}>
            <Check className="h-6 w-6" strokeWidth={3} />
          </div>
        </div>

        <h1 className="text-[32px] font-extrabold leading-[1.1] tracking-[-0.045em]" style={{ color: "var(--ink)" }}>
          Every receipt,<br />done in seconds.
        </h1>
        <p className="mt-4 max-w-[330px] text-[15px] leading-relaxed" style={{ color: "var(--muted)" }}>
          Create professional receipts, send them to customers, and keep all your sales in one place.
        </p>

        <div className="mt-7 flex flex-wrap gap-x-5 gap-y-3 text-[12px] font-semibold" style={{ color: "var(--muted)" }}>
          <span className="flex items-center gap-1.5"><Check className="h-4 w-4" style={{ color: "var(--success)" }} /> Free to start</span>
          <span className="flex items-center gap-1.5"><Check className="h-4 w-4" style={{ color: "var(--success)" }} /> No sign-up needed</span>
        </div>
      </div>

      <div className="space-y-3">
        <button type="button" onClick={onStart} className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-[15px] font-bold shadow-[0_12px_24px_-12px_rgba(79,70,229,0.9)] transition active:scale-[0.98]" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
          Get started <ArrowRight className="h-5 w-5" />
        </button>
        <div className="flex items-center justify-center gap-6 pt-1 text-[13px] font-semibold">
          <button type="button" onClick={onGuide} className="tap-target flex items-center gap-1.5" style={{ color: "var(--muted)" }}>
            <CircleHelp className="h-4 w-4" /> How it works
          </button>
          <span className="h-1 w-1 rounded-full" style={{ background: "var(--line)" }} />
          <button type="button" onClick={onSignIn} className="tap-target" style={{ color: "var(--accent)" }}>
            Sign in
          </button>
        </div>
      </div>
    </div>
  );
}

export function OnboardingFlow({
  onFinish,
  onSkip,
  onSignIn,
}: {
  onFinish: () => void;
  onSkip: () => void;
  onSignIn: () => void;
}) {
  const [step, setStep] = useState(0);
  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <div className="flex h-full flex-col px-7 pb-8 pt-10">
      <div className="flex items-center justify-between">
        <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${steps.length}`}>
          {steps.map((_, i) => (
            <span key={i} className="h-1.5 rounded-full transition-all duration-300" style={{ width: i === step ? 28 : 12, background: i <= step ? "var(--accent)" : "var(--line)" }} />
          ))}
        </div>
        <button type="button" onClick={onSkip} className="tap-target rounded-full px-2 text-[13px] font-semibold" style={{ color: "var(--muted)" }}>
          Skip
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-center">
        <StepArt index={step} />
        <div key={step} className="animate-[rise_.35s_ease-out]">
          <h2 className="mt-6 text-[27px] font-extrabold leading-tight tracking-[-0.04em]" style={{ color: "var(--ink)" }}>{current.title}</h2>
          <p className="mt-3 text-[15px] leading-relaxed" style={{ color: "var(--muted)" }}>{current.body}</p>
        </div>
      </div>

      <div className="space-y-3">
        {last ? (
          <>
            <button type="button" onClick={onFinish} className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-[15px] font-bold shadow-[0_12px_24px_-12px_rgba(79,70,229,0.9)] transition active:scale-[0.98]" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
              Create my first receipt <ArrowRight className="h-5 w-5" />
            </button>
            <button type="button" onClick={onSignIn} className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border px-6 py-3.5 text-[14px] font-bold transition active:scale-[0.98]" style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--ink)" }}>
              <LockKeyhole className="h-4 w-4" /> Sign in to save everything
            </button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => setStep((s) => s + 1)} className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl px-6 py-4 text-[15px] font-bold shadow-[0_12px_24px_-12px_rgba(79,70,229,0.9)] transition active:scale-[0.98]" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
              Next <ArrowRight className="h-5 w-5" />
            </button>
            <button type="button" onClick={() => setStep((s) => s + 1)} className="tap-target w-full py-2 text-[13px] font-semibold" style={{ color: "var(--muted)" }}>
              Show me step {step + 2}
            </button>
          </>
        )}
      </div>
    </div>
  );
}

const guideSteps = [
  { title: "Add the details", body: "Enter your customer, the items, and any discount or tax. The total updates as you type.", icon: ScanLine },
  { title: "Preview and share", body: "Check the receipt on screen, then download a PDF or image, or send it on WhatsApp.", icon: Send },
  { title: "Find it again later", body: "Every receipt is listed under Receipts. Customers and products live under More.", icon: WalletCards },
];

export function GuideSheet({ onClose }: { onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-[70] flex items-end" role="dialog" aria-modal="true" aria-label="How BillFlow works">
      <button type="button" aria-label="Close guide" onClick={onClose} className="absolute inset-0 bg-[#0a0a12]/60 backdrop-blur-[2px]" />
      <div className="relative w-full animate-[sheet_.3s_cubic-bezier(.2,.8,.2,1)] rounded-t-[28px] border-t p-6 pb-8 shadow-[0_-20px_50px_-20px_rgba(0,0,0,0.35)]" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <div className="mx-auto mb-5 h-1 w-10 rounded-full" style={{ background: "var(--line)" }} />
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-extrabold tracking-[-0.035em]" style={{ color: "var(--ink)" }}>How it works</h2>
            <p className="mt-1 text-[13px]" style={{ color: "var(--muted)" }}>Three steps from sale to shared receipt.</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="tap-target flex h-10 w-10 shrink-0 items-center justify-center rounded-full" style={{ background: "var(--canvas)", color: "var(--muted)" }}>
            <CloseIcon className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-6 space-y-5">
          {guideSteps.map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={s.title} className="flex gap-4">
                <div className="flex shrink-0 flex-col items-center">
                  <div className="flex h-11 w-11 items-center justify-center rounded-2xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                    <Icon className="h-5 w-5" />
                  </div>
                  {i < guideSteps.length - 1 && <div className="mt-2 w-px flex-1" style={{ background: "var(--line)" }} />}
                </div>
                <div className="pb-1">
                  <p className="text-[14px] font-bold" style={{ color: "var(--ink)" }}>{s.title}</p>
                  <p className="mt-1 text-[13px] leading-relaxed" style={{ color: "var(--muted)" }}>{s.body}</p>
                </div>
              </div>
            );
          })}
        </div>

        <button type="button" onClick={onClose} className="tap-target mt-7 w-full rounded-2xl py-4 text-[15px] font-bold" style={{ background: "var(--ink)", color: "var(--canvas)" }}>
          Got it
        </button>
      </div>
    </div>
  );
}
