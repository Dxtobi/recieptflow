import { useCallback, useEffect, useState } from "react";
import { Download, FileText, Share, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISSED_KEY = "billflow:pwa-dismissed-at";
const INSTALLED_KEY = "billflow:pwa-installed";
const SNOOZE_MS = 14 * 24 * 60 * 60 * 1000; // re-ask after two weeks

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    window.matchMedia("(display-mode: fullscreen)").matches ||
    nav.standalone === true
  );
}

function detectIOS(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  if (nav.standalone === true) return false;
  return /iphone|ipad|ipod/i.test(nav.userAgent);
}

function readDismissedAt(): number {
  try {
    return Number(localStorage.getItem(DISMISSED_KEY) || 0);
  } catch {
    return 0;
  }
}

export interface PWAInstall {
  /** True when a real install prompt is available (Chrome/Android) or iOS manual flow applies. */
  canInstall: boolean;
  /** Install is possible at all (ignores the dismiss snooze) — for the More-menu entry. */
  available: boolean;
  isIOS: boolean;
  triggerInstall: () => Promise<void>;
  dismiss: () => void;
}

export function usePWAInstall(): PWAInstall {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState<boolean>(() => isStandalone());
  const [snoozed, setSnoozed] = useState<boolean>(() => {
    const at = readDismissedAt();
    return at > 0 && Date.now() - at < SNOOZE_MS;
  });
  const ios = detectIOS();

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    const onInstalled = () => {
      setInstalled(true);
      setDeferred(null);
      try {
        localStorage.setItem(INSTALLED_KEY, "true");
      } catch {
        /* private mode */
      }
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const dismiss = useCallback(() => {
    setSnoozed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, String(Date.now()));
    } catch {
      /* private mode */
    }
  }, []);

  const triggerInstall = useCallback(async () => {
    if (deferred) {
      try {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        if (choice.outcome === "accepted") {
          setInstalled(true);
          try {
            localStorage.setItem(INSTALLED_KEY, "true");
          } catch {
            /* private mode */
          }
        } else {
          dismiss();
        }
      } catch {
        dismiss();
      } finally {
        setDeferred(null);
      }
    } else {
      // iOS / manual flow: the banner itself carries the instructions.
      dismiss();
    }
  }, [deferred, dismiss]);

  const available = !installed && (deferred !== null || ios);
  const canInstall = available && !snoozed;

  return { canInstall, available, isIOS: ios, triggerInstall, dismiss };
}

/**
 * Dismissible install card. Appears shortly after entering the workspace,
 * never on the welcome/onboarding screens, and never while the preview
 * sheet is open (parent controls mounting).
 */
export default function InstallBanner({ pwa }: { pwa: PWAInstall }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!pwa.canInstall) {
      setVisible(false);
      return;
    }
    const timer = setTimeout(() => setVisible(true), 1500);
    return () => clearTimeout(timer);
  }, [pwa.canInstall]);

  if (!visible) return null;

  return (
    <div
      className="animate-[rise_.35s_ease-out] rounded-[22px] border p-4 shadow-[0_18px_40px_-18px_rgba(10,10,25,0.45)]"
      style={{ background: "var(--surface)", borderColor: "var(--line)" }}
      role="complementary"
      aria-label="Install BillFlow"
    >
      <div className="flex items-start gap-3">
        <div
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl"
          style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
        >
          <FileText className="h-5.5 w-5.5" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-extrabold" style={{ color: "var(--ink)" }}>
            Install BillFlow
          </p>
          {pwa.isIOS ? (
            <p className="mt-0.5 flex flex-wrap items-center gap-1 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
              Tap <Share className="inline h-3.5 w-3.5" /> Share, then <span className="font-bold" style={{ color: "var(--ink)" }}>“Add to Home Screen”</span> to use it like an app.
            </p>
          ) : (
            <p className="mt-0.5 text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>
              Add it to your home screen — opens instantly, full-screen, even offline.
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={pwa.dismiss}
          aria-label="Dismiss install prompt"
          className="tap-target -mr-1 -mt-1 flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
          style={{ color: "var(--muted)" }}
        >
          <X className="h-4.5 w-4.5" />
        </button>
      </div>
      <button
        type="button"
        onClick={() => void pwa.triggerInstall()}
        className="tap-target mt-3 flex w-full items-center justify-center gap-2 rounded-2xl py-3 text-[14px] font-bold transition active:scale-[0.98]"
        style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
      >
        <Download className="h-4.5 w-4.5" />
        {pwa.isIOS ? "Got it" : "Install app"}
      </button>
    </div>
  );
}
