import React, { useState, useEffect, useRef } from "react";
import { useAppStore } from "./store";
import { ThemeProvider } from "./components/ThemeContext";
import { BusinessProfile, Receipt } from "./types";
import { formatCurrency, formatDate, generateReceiptNumber } from "./utils";
import ReceiptForm from "./components/ReceiptForm";
import QuickReceiptForm from "./components/QuickReceiptForm";
import Divider from "./components/Divider";
import InstallBanner, { usePWAInstall } from "./components/InstallPrompt";
import { LogoMark } from "./components/Onboarding";
import ReceiptPreview from "./components/ReceiptPreview";
import Dashboard from "./components/Dashboard";
import HistoryList from "./components/HistoryList";
import SettingsView from "./components/SettingsView";
import CustomerManager from "./components/CustomerManager";
import ProductManager from "./components/ProductManager";
import {
  hasSeenOnboarding,
  markOnboardingDone,
  OnboardingFlow,
  GuideSheet,
  ThemeToggle,
  WelcomeScreen,
} from "./components/Onboarding";
// html2canvas-pro: fork with oklch() support (Tailwind v4 colors), which
// the original html2canvas cannot parse — it broke PNG export entirely.
import html2canvas from "html2canvas-pro";
import QRCodeLib from "qrcode";
// jspdf + html-to-image are lazy-loaded inside the export functions so
// they stay out of the initial bundle (and the deploy build stays light).

import {
  ArrowLeft,
  ArrowRight,
  CircleHelp,
  Download,
  FileText,
  ImageDown,
  Home,
  History,
  LayoutDashboard,
  Loader,
  Lock,
  LogOut,
  PlusCircle,
  Printer,
  ReceiptText,
  Settings,
  Share2,
  Users,
  ShoppingBag,
  X,
  AlertCircle,
} from "lucide-react";

type Tab = "home" | "create" | "history" | "more" | "dashboard" | "customers" | "products" | "settings";
type AppState = "welcome" | "onboarding" | "auth" | "workspace";

const GUEST_MAX_RECEIPTS = 5;

const navItems: { id: Tab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: "home", label: "Home", icon: Home },
  { id: "create", label: "Create", icon: PlusCircle },
  { id: "history", label: "Receipts", icon: History },
  { id: "more", label: "More", icon: LayoutDashboard },
];

const titles: Record<Tab, string> = {
  home: "Home",
  create: "New Receipt",
  history: "Receipts",
  more: "More",
  dashboard: "Dashboard",
  customers: "Customers",
  products: "Products",
  settings: "Settings",
};

function PhoneShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell-outer flex w-full justify-center bg-[var(--outer)]">
      <div className="app-shell relative flex w-full max-w-[440px] flex-col overflow-hidden bg-[var(--canvas)] shadow-[0_0_70px_-25px_rgba(18,18,40,0.35)]">
        {children}
      </div>
    </div>
  );
}

let pdfFontsPromise: Promise<[ArrayBuffer, ArrayBuffer]> | null = null;

/** Fetch (once) and cache the subsetted Noto fonts used by the PDF builder. */
function loadPdfFonts(): Promise<[ArrayBuffer, ArrayBuffer]> {
  if (!pdfFontsPromise) {
    pdfFontsPromise = Promise.all([
      fetch("/fonts/noto-sans-regular.ttf").then((r) => { if (!r.ok) throw new Error("font fetch"); return r.arrayBuffer(); }),
      fetch("/fonts/noto-sans-bold.ttf").then((r) => { if (!r.ok) throw new Error("font fetch"); return r.arrayBuffer(); }),
    ]);
  }
  return pdfFontsPromise;
}

/** Crop a captured receipt canvas to its content (with a small margin),
 *  so shared images/PDFs are proportional to the receipt instead of
 *  having large empty borders that shrink everything. */
function trimCanvasWhitespace(src: HTMLCanvasElement): HTMLCanvasElement {
  const ctx = src.getContext("2d");
  if (!ctx) return src;
  const { width: w, height: h } = src;
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const i = (y * w + x) * 4;
      if (data[i] < 248 || data[i + 1] < 248 || data[i + 2] < 248) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return src;
  const pad = 28;
  const sx = Math.max(0, minX - pad);
  const sy = Math.max(0, minY - pad);
  const ex = Math.min(w, maxX + pad + 2);
  const ey = Math.min(h, maxY + pad + 2);
  const out = document.createElement("canvas");
  out.width = ex - sx;
  out.height = ey - sy;
  const octx = out.getContext("2d");
  if (!octx) return src;
  octx.fillStyle = "#ffffff";
  octx.fillRect(0, 0, out.width, out.height);
  octx.drawImage(src, sx, sy, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

function arrayBufferToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** Downscale an embedded raster (business logo) for the PDF so file
 *  sizes stay sane when sharing via WhatsApp. */
async function shrinkImageForPdf(src: string): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const i = new Image();
    i.onload = () => resolve(i);
    i.onerror = reject;
    i.src = src;
  });
  const max = 256;
  const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) return src;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.85);
}

async function imageDims(src: string): Promise<{ w: number; h: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ w: img.naturalWidth, h: img.naturalHeight });
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Build a real text-based A4 PDF of the receipt (selectable text, crisp
 * at any zoom) instead of embedding a raster screenshot of the preview.
 */
async function buildReceiptPdf(receipt: Receipt, profile: BusinessProfile): Promise<Blob> {
  const { jsPDF } = await import("jspdf");
  const sym = receipt.currency || profile.currency || "₦";
  const code =
    ({ "₦": "NGN", $: "USD", "€": "EUR", "£": "GBP", "₹": "INR", "¥": "JPY" } as Record<string, string>)[sym] || sym;
  const qrData = `BILLFLOW ${receipt.receiptNumber} TOTAL ${code}${(Number(receipt.total) || 0).toFixed(2)} DATE ${receipt.issueDate} STATUS ${receipt.paymentStatus.toUpperCase()}`;
  const qrUrl = await QRCodeLib.toDataURL(qrData, { width: 240, margin: 4, errorCorrectionLevel: "M" }).catch(() => "");

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 48;
  const CW = W - M * 2;
  const thermal = receipt.templateStyle === "thermal";
  let fontName = thermal ? "courier" : "helvetica";
  try {
    // jsPDF's built-in fonts cannot encode ₦/₹; embed subsetted Noto Sans
    // (Latin + ₦/₹/€) so amounts render correctly at any zoom.
    const [regBuf, boldBuf] = await loadPdfFonts();
    doc.addFileToVFS("NotoSans-Regular.ttf", arrayBufferToBase64(regBuf));
    doc.addFileToVFS("NotoSans-Bold.ttf", arrayBufferToBase64(boldBuf));
    doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
    doc.addFont("NotoSans-Bold.ttf", "NotoSans", "bold");
    fontName = "NotoSans";
  } catch {
    /* fall back to built-in fonts (currency symbols may be limited) */
  }
  const INK: [number, number, number] = [17, 24, 39];
  const GRAY: [number, number, number] = [107, 114, 128];
  const money = (n: number) => formatCurrency(n, sym);

  const accent: [number, number, number] | null =
    receipt.templateStyle === "classic"
      ? [217, 119, 6]
      : receipt.templateStyle === "modern"
        ? [79, 70, 229]
        : null;
  if (accent && receipt.templateStyle === "classic") {
    doc.setFillColor(...accent);
    doc.rect(0, 0, W, 6, "F");
  }
  if (accent && receipt.templateStyle === "modern") {
    doc.setFillColor(...accent);
    doc.rect(0, 0, 8, H, "F");
  }

  let y = 56;
  // Business logo + name
  let nameX = M;
  if (profile.logo) {
    try {
      const dims = await imageDims(profile.logo);
      const lh = 44;
      const lw = Math.min(160, (lh * dims.w) / Math.max(1, dims.h));
      const logoSrc = await shrinkImageForPdf(profile.logo).catch(() => profile.logo);
      doc.addImage(logoSrc, "JPEG", M, y - 30, lw, lh);
      nameX = M + lw + 12;
    } catch {
      /* logo unreadable: continue without it */
    }
  }
  doc.setFont(fontName, "bold");
  doc.setTextColor(...INK);
  doc.setFontSize(20);
  doc.text((profile.name || "BILLFLOW GUEST").toUpperCase(), nameX, y + 8, { maxWidth: CW - (nameX - M) - 170 });
  doc.setFont(fontName, "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRAY);
  const contactLines = [
    profile.phone ? `Tel: ${profile.phone}` : "",
    profile.email ? `Email: ${profile.email}` : "",
    profile.website ? `Web: ${profile.website}` : "",
  ].filter(Boolean);
  let cy = y + 26;
  contactLines.forEach((line) => {
    doc.text(line, nameX, cy, { maxWidth: 260 });
    cy += 14;
  });
  if (profile.address) {
    doc.splitTextToSize(profile.address, 260).forEach((line: string) => {
      doc.text(line, nameX, cy, { maxWidth: 260 });
      cy += 14;
    });
  }

  // Header right block
  doc.setFont(fontName, "bold");
  doc.setFontSize(11);
  doc.setTextColor(...INK);
  doc.text("RECEIPT", W - M, y - 6, { align: "right" });
  doc.setFont(fontName, "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRAY);
  doc.text(`No: ${receipt.receiptNumber}`, W - M, y + 10, { align: "right" });
  doc.text(`Date: ${formatDate(receipt.issueDate)}`, W - M, y + 24, { align: "right" });
  if (receipt.dueDate) {
    doc.setTextColor(225, 29, 72);
    doc.text(`Due: ${formatDate(receipt.dueDate)}`, W - M, y + 38, { align: "right" });
    doc.setTextColor(...GRAY);
  }

  y = Math.max(cy, y + 44) + 16;
  doc.setDrawColor(226, 232, 240);
  doc.line(M, y, W - M, y);
  y += 26;

  // Billed To (left) / Payment Details (right, even alignment)
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  doc.text("BILLED TO", M, y);
  doc.text("PAYMENT DETAILS", W - M, y, { align: "right" });
  y += 16;
  doc.setFontSize(12);
  doc.setTextColor(...INK);
  doc.setFont(fontName, "bold");
  doc.text(receipt.customerName || "Walk-in Customer", M, y, { maxWidth: CW * 0.48 });
  doc.setFont(fontName, "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRAY);
  doc.text(`Method: ${receipt.paymentMethod}`, W - M, y, { align: "right" });
  y += 15;
  const leftLines = [
    receipt.customerPhone ? `Phone: ${receipt.customerPhone}` : "",
    receipt.customerEmail ? `Email: ${receipt.customerEmail}` : "",
    receipt.customerAddress || "",
  ].filter(Boolean);
  leftLines.forEach((line) => {
    doc.splitTextToSize(line, CW * 0.48).forEach((l: string) => {
      doc.text(l, M, y, { maxWidth: CW * 0.48 });
      y += 14;
    });
  });
  let rightY = y - 15 * leftLines.length;
  if (profile.bankDetails) {
    doc.setFontSize(9);
    doc.setTextColor(...GRAY);
    doc.splitTextToSize(profile.bankDetails, CW * 0.45).forEach((l: string) => {
      doc.text(l, W - M, rightY, { align: "right", maxWidth: CW * 0.45 });
      rightY += 13;
    });
  }
  const statusStyle = {
    paid: { fill: [236, 253, 245], text: [4, 120, 87] },
    pending: { fill: [255, 251, 235], text: [180, 83, 9] },
    overdue: { fill: [255, 241, 242], text: [190, 18, 60] },
  }[receipt.paymentStatus] || { fill: [243, 244, 246], text: [75, 85, 99] };
  const statusLabel = receipt.paymentStatus.toUpperCase();
  doc.setFont(fontName, "bold");
  doc.setFontSize(10);
  const sw = doc.getTextWidth(statusLabel) + 20;
  doc.setFillColor(...(statusStyle.fill as [number, number, number]));
  doc.roundedRect(W - M - sw, rightY + 2, sw, 20, 6, 6, "F");
  doc.setTextColor(...(statusStyle.text as [number, number, number]));
  doc.text(statusLabel, W - M - sw / 2, rightY + 16, { align: "center" });
  doc.setTextColor(...GRAY);
  doc.setFont(fontName, "normal");

  y = Math.max(y, rightY + 30) + 18;

  // Items table
  const colDescW = CW * 0.5;
  const colQtyX = M + CW * 0.58;
  const colUnitR = M + CW * 0.8;
  const colTotalR = W - M;
  doc.setFillColor(241, 245, 249);
  doc.rect(M, y - 14, CW, 22, "F");
  doc.setFont(fontName, "bold");
  doc.setFontSize(9);
  doc.setTextColor(...GRAY);
  doc.text("DESCRIPTION", M + 8, y + 1);
  doc.text("QTY", colQtyX, y + 1, { align: "center" });
  doc.text("UNIT PRICE", colUnitR, y + 1, { align: "right" });
  doc.text("TOTAL", colTotalR - 2, y + 1, { align: "right" });
  y += 24;
  doc.setFont(fontName, "normal");
  doc.setFontSize(11);
  receipt.items.forEach((item, idx) => {
    if (y > H - 90) {
      doc.addPage();
      y = 56;
    }
    const descLines = doc.splitTextToSize(item.name || `Item ${idx + 1}`, colDescW - 16) as string[];
    doc.setTextColor(...INK);
    descLines.forEach((l: string, li: number) => doc.text(l, M + 8, y + li * 14));
    doc.setTextColor(...GRAY);
    doc.text(String(item.quantity), colQtyX, y, { align: "center" });
    doc.text(money(Number(item.price) || 0), colUnitR, y, { align: "right" });
    doc.setTextColor(...INK);
    doc.setFont(fontName, "bold");
    doc.text(money(Number(item.total) || 0), colTotalR - 2, y, { align: "right" });
    doc.setFont(fontName, "normal");
    y += Math.max(1, descLines.length) * 14 + 8;
    doc.setDrawColor(226, 232, 240);
    doc.line(M, y - 4, W - M, y - 4);
    y += 10;
  });

  // Notes
  if (receipt.notes) {
    if (y > H - 160) { doc.addPage(); y = 56; }
    const noteLines = doc.splitTextToSize(receipt.notes, CW - 28) as string[];
    const boxH = noteLines.length * 14 + 30;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(M, y - 14, CW, boxH, 6, 6, "FD");
    doc.setFont(fontName, "bold");
    doc.setFontSize(9);
    doc.setTextColor(...GRAY);
    doc.text("RECEIPT NOTES", M + 14, y + 4);
    doc.setFont(fontName, "normal");
    doc.setFontSize(11);
    doc.setTextColor(...INK);
    noteLines.forEach((l: string, i: number) => doc.text(l, M + 14, y + 20 + i * 14));
    y += boxH + 16;
  }

  // QR + totals row
  if (y > H - 170) { doc.addPage(); y = 56; }
  const qrTop = y;
  if (qrUrl) {
    doc.addImage(qrUrl, "PNG", M, qrTop, 72, 72);
    doc.setFont(fontName, "bold");
    doc.setFontSize(10);
    doc.setTextColor(...INK);
    doc.text("SCAN TO VERIFY", M + 84, qrTop + 16);
    doc.setFont(fontName, "normal");
    doc.setFontSize(9);
    doc.setTextColor(...GRAY);
    doc.text("Receipt details are encoded in this code.", M + 84, qrTop + 30);
    doc.setFontSize(8);
    doc.text(`ID: ${receipt.receiptNumber.replace(/[^a-zA-Z0-9]/g, "")}`, M + 84, qrTop + 44);
  }

  const totalsX = W - M - 200;
  let ty = qrTop + 16;
  const totalRow = (label: string, value: string, bold = false, red = false) => {
    doc.setFont(fontName, bold ? "bold" : "normal");
    doc.setFontSize(11);
    doc.setTextColor(...(red ? ([190, 18, 60] as [number, number, number]) : INK));
    doc.text(label, totalsX, ty);
    doc.text(value, W - M, ty, { align: "right" });
    ty += 18;
  };
  totalRow("Subtotal:", money(Number(receipt.subtotal) || 0));
  if (Number(receipt.discount) > 0) totalRow("Discount:", `-${money(Number(receipt.discount) || 0)}`, false, true);
  if (Number(receipt.tax) > 0) totalRow(`Tax (${receipt.tax}%):`, money(((Number(receipt.subtotal) || 0) * (Number(receipt.tax) || 0)) / 100));
  if (Number(receipt.shipping) > 0) totalRow("Shipping:", money(Number(receipt.shipping) || 0));
  doc.setDrawColor(203, 213, 225);
  doc.line(totalsX, ty - 6, W - M, ty - 6);
  ty += 4;
  doc.setFont(fontName, "bold");
  doc.setFontSize(13);
  doc.setTextColor(...INK);
  doc.text("Grand Total:", totalsX, ty + 6);
  doc.text(money(Number(receipt.total) || 0), W - M, ty + 6, { align: "right" });

  // Footer
  const footerY = H - 48;
  doc.setFont(fontName, "normal");
  doc.setFontSize(10);
  doc.setTextColor(...GRAY);
  doc.text("Thank you for your business!", W / 2, footerY, { align: "center" });
  doc.setFontSize(8);
  doc.text("BILLFLOW", W / 2, footerY + 14, { align: "center" });

  return doc.output("blob");
}

function AuthScreen({
  authMode,
  setAuthMode,
  email,
  setEmail,
  password,
  setPassword,
  formError,
  isLoading,
  onSubmit,
  onAutofillDemo,
  onBack,
  onGuest,
}: {
  authMode: "login" | "register";
  setAuthMode: (m: "login" | "register") => void;
  email: string;
  setEmail: (v: string) => void;
  password: string;
  setPassword: (v: string) => void;
  formError: string | null;
  isLoading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onAutofillDemo: () => void;
  onBack: () => void;
  onGuest: () => void;
}) {
  const isLogin = authMode === "login";
  return (
    <div className="app-scroll flex h-full flex-col overflow-y-auto px-7 pb-10 pt-8">
      <button type="button" onClick={onBack} className="tap-target -ml-2 flex w-fit items-center gap-2 rounded-full px-2 text-[13px] font-semibold" style={{ color: "var(--muted)" }}>
        <ArrowLeft className="h-4 w-4" /> Back
      </button>

      <div className="mx-auto mt-6 w-fit">
        <LogoMark className="h-16 w-16" />
      </div>
      <h1 className="mt-6 text-center text-[28px] font-extrabold tracking-[-0.045em]" style={{ color: "var(--ink)" }}>
        {isLogin ? "Welcome back" : "Create your account"}
      </h1>
      <p className="mt-2 text-center text-[14px] leading-relaxed" style={{ color: "var(--muted)" }}>
        {isLogin ? "Sign in to see your saved receipts and customers." : "Keep every receipt safely in one place. Free forever."}
      </p>

      <form onSubmit={onSubmit} className="mt-8 space-y-4">
        {formError && (
          <div className="flex items-start gap-2 rounded-2xl border px-4 py-3 text-[13px] font-semibold" style={{ background: "var(--surface)", borderColor: "#fecdd3", color: "#e11d48" }}>
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> {formError}
          </div>
        )}
        <div>
          <label className="mb-2 block text-[12px] font-bold" style={{ color: "var(--muted)" }}>Email address</label>
          <input
            type="email"
            required
            autoComplete="email"
            placeholder="you@business.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="tap-target w-full rounded-2xl border px-4 text-[15px] outline-none"
            style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--ink)" }}
          />
        </div>
        <div>
          <label className="mb-2 block text-[12px] font-bold" style={{ color: "var(--muted)" }}>Password</label>
          <input
            type="password"
            required
            autoComplete={isLogin ? "current-password" : "new-password"}
            placeholder="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="tap-target w-full rounded-2xl border px-4 text-[15px] outline-none"
            style={{ background: "var(--surface)", borderColor: "var(--line)", color: "var(--ink)" }}
          />
        </div>
        <button
          type="submit"
          disabled={isLoading}
          className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-[15px] font-bold transition active:scale-[0.98] disabled:opacity-60"
          style={{ background: "var(--accent)", color: "var(--accent-ink)" }}
        >
          {isLoading ? <Loader className="h-5 w-5 animate-spin" /> : null}
          {isLogin ? "Sign in" : "Create account"}
        </button>
      </form>

      <div className="mt-auto pt-8 text-center text-[13px]" style={{ color: "var(--muted)" }}>
        <p>
          {isLogin ? "New here?" : "Already have an account?"}{" "}
          <button type="button" onClick={() => setAuthMode(isLogin ? "register" : "login")} className="font-bold" style={{ color: "var(--accent)" }}>
            {isLogin ? "Create an account" : "Sign in"}
          </button>
        </p>
        <button type="button" onClick={onGuest} className="tap-target mt-2 font-semibold">Continue as guest instead</button>
        <button type="button" onClick={onAutofillDemo} className="mt-4 text-[11px] underline underline-offset-2">Use demo account</button>
      </div>
    </div>
  );
}

function HomeView({
  receipts,
  currencySymbol,
  businessName,
  isRegisteredUser,
  pendingSync = 0,
  onCreate,
  onOpenReceipt,
  onGo,
  onGuide,
}: {
  receipts: Receipt[];
  currencySymbol: string;
  businessName: string;
  isRegisteredUser: boolean;
  pendingSync?: number;
  onCreate: () => void;
  onOpenReceipt: (r: Receipt) => void;
  onGo: (tab: Tab) => void;
  onGuide: () => void;
}) {
  const recent = receipts.slice(0, 3);
  return (
    <div className="space-y-6 pb-6">
      <div>
        <h2 className="text-[25px] font-extrabold leading-tight tracking-[-0.04em]" style={{ color: "var(--ink)" }}>
          {isRegisteredUser ? "Good to see you" : "Let's make a receipt"}
        </h2>
        <p className="mt-1 text-[13px]" style={{ color: "var(--muted)" }}>{businessName || "Your business, one tap away"}</p>
        {pendingSync > 0 && (
          <p className="mt-2 w-fit rounded-full px-3 py-1 text-[11px] font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            {pendingSync} {pendingSync === 1 ? "change" : "changes"} waiting to sync
          </p>
        )}
      </div>

      <button type="button" onClick={onCreate} className="relative block w-full overflow-hidden rounded-[26px] p-6 text-left shadow-[0_18px_36px_-20px_rgba(79,70,229,0.9)] transition active:scale-[0.99]" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
        <div className="absolute -right-8 -top-10 h-36 w-36 rounded-full bg-white/10" />
        <div className="absolute -bottom-14 right-10 h-32 w-32 rounded-full bg-white/5" />
        <div className="relative">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
            <ReceiptText className="h-6 w-6" />
          </div>
          <h3 className="mt-5 text-[22px] font-extrabold tracking-[-0.035em]">New receipt</h3>
          <p className="mt-1 max-w-[240px] text-[13px] leading-relaxed opacity-85">Add a customer, list your items, and share in seconds.</p>
          <span className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-[13px] font-bold" style={{ color: "var(--accent)" }}>
            Start here <ArrowRight className="h-4 w-4" />
          </span>
        </div>
      </button>

      <div className="grid grid-cols-2 gap-3">
        <button type="button" onClick={() => onGo("customers")} className="tap-target flex items-center gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.98]" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}><Users className="h-5 w-5" /></span>
          <span><span className="block text-[13px] font-bold" style={{ color: "var(--ink)" }}>Customers</span><span className="text-[11px]" style={{ color: "var(--muted)" }}>Saved contacts</span></span>
        </button>
        <button type="button" onClick={() => onGo("products")} className="tap-target flex items-center gap-3 rounded-2xl border p-3.5 text-left transition active:scale-[0.98]" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}><ShoppingBag className="h-5 w-5" /></span>
          <span><span className="block text-[13px] font-bold" style={{ color: "var(--ink)" }}>Products</span><span className="text-[11px]" style={{ color: "var(--muted)" }}>Your price list</span></span>
        </button>
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[16px] font-extrabold tracking-[-0.03em]" style={{ color: "var(--ink)" }}>Recent receipts</h3>
          <button type="button" onClick={() => onGo("history")} className="text-[12px] font-bold" style={{ color: "var(--accent)" }}>See all</button>
        </div>
        {recent.length === 0 ? (
          <div className="rounded-2xl border border-dashed px-5 py-8 text-center" style={{ borderColor: "var(--line)", background: "var(--surface)" }}>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}><FileText className="h-6 w-6" /></div>
            <p className="mt-4 text-[14px] font-bold" style={{ color: "var(--ink)" }}>Nothing here yet</p>
            <p className="mx-auto mt-1 max-w-[240px] text-[12px] leading-relaxed" style={{ color: "var(--muted)" }}>Your first receipt will show up here. It only takes a minute.</p>
            <button type="button" onClick={onCreate} className="tap-target mt-4 rounded-full px-5 py-2.5 text-[13px] font-bold" style={{ background: "var(--ink)", color: "var(--canvas)" }}>Create a receipt</button>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            {recent.map((r, i) => (
              <React.Fragment key={r.receiptId || r.receiptNumber}>
                {i > 0 && <Divider />}
                <button type="button" onClick={() => onOpenReceipt(r)} className="tap-target flex w-full items-center gap-3 px-4 py-3 text-left transition active:bg-[var(--canvas)]">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--canvas)", color: "var(--muted)" }}><ReceiptText className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold" style={{ color: "var(--ink)" }}>{r.customerName || "Unnamed customer"}</span>
                    <span className="block text-[11px]" style={{ color: "var(--muted)" }}>{formatDate(r.issueDate)} · {r.receiptNumber}</span>
                  </span>
                  <span className="shrink-0 font-mono text-[13px] font-bold" style={{ color: "var(--ink)" }}>{formatCurrency(r.total, r.currency || currencySymbol)}</span>
                </button>
              </React.Fragment>
            ))}
          </div>
        )}
      </section>

      <button type="button" onClick={onGuide} className="tap-target flex w-full items-center gap-3 rounded-2xl border px-4 py-3.5 text-left" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <span className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}><CircleHelp className="h-5 w-5" /></span>
        <span className="flex-1"><span className="block text-[13px] font-bold" style={{ color: "var(--ink)" }}>How it works</span><span className="text-[11px]" style={{ color: "var(--muted)" }}>A quick 3-step guide</span></span>
        <ArrowRight className="h-4 w-4" style={{ color: "var(--muted)" }} />
      </button>

      {!isRegisteredUser && (
        <p className="text-center text-[11px] leading-relaxed" style={{ color: "var(--muted)" }}>
          Guest mode · {receipts.length}/{GUEST_MAX_RECEIPTS} receipts saved on this device
        </p>
      )}
    </div>
  );
}

function MoreView({
  isRegisteredUser,
  email,
  onGo,
  onCreateQuick,
  onCreateDetailed,
  onGuide,
  onAuth,
  onLogout,
  onReplay,
  canInstallApp,
  onInstallApp,
}: {
  isRegisteredUser: boolean;
  email: string;
  onGo: (tab: Tab) => void;
  onCreateQuick: () => void;
  onCreateDetailed: () => void;
  onGuide: () => void;
  onAuth: () => void;
  onLogout: () => void;
  onReplay: () => void;
  canInstallApp?: boolean;
  onInstallApp?: () => void;
}) {
  type Row = { label: string; hint: string; icon: React.ComponentType<{ className?: string }>; tab?: Tab; action?: () => void };
  const manageRows: Row[] = [
    ...(isRegisteredUser ? [{ label: "Dashboard", hint: "Your sales at a glance", icon: LayoutDashboard, tab: "dashboard" as Tab }] : []),
    { label: "Customers", hint: "People you bill", icon: Users, tab: "customers" },
    { label: "Products & services", hint: "Your price list", icon: ShoppingBag, tab: "products" },
    { label: "Business settings", hint: "Name, logo and currency", icon: Settings, tab: "settings" },
  ];
  const helpRows: Row[] = [
    { label: "How it works", hint: "Replay the quick guide", icon: CircleHelp, action: onGuide },
    { label: "Replay welcome", hint: "See the introduction again", icon: ReceiptText, action: onReplay },
    ...(canInstallApp ? [{ label: "Install app", hint: "Add BillFlow to your home screen", icon: Download, action: onInstallApp }] : []),
  ];

  const renderRow = (r: Row, i: number) => {
    const Icon = r.icon;
    return (
      <React.Fragment key={r.label}>
        {i > 0 && <Divider />}
        <button type="button" onClick={() => (r.tab ? onGo(r.tab) : r.action?.())} className="tap-target flex w-full items-center gap-3 px-4 py-3.5 text-left transition active:bg-[var(--canvas)]">
          <Icon className="h-5 w-5 shrink-0" style={{ color: "var(--accent)" }} />
          <span className="flex-1"><span className="block text-[13px] font-bold" style={{ color: "var(--ink)" }}>{r.label}</span><span className="text-[11px]" style={{ color: "var(--muted)" }}>{r.hint}</span></span>
          <ArrowRight className="h-4 w-4" style={{ color: "var(--muted)" }} />
        </button>
      </React.Fragment>
    );
  };

  return (
    <div className="space-y-5 pb-6">
      <div className="rounded-2xl border p-5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl text-[14px] font-extrabold uppercase" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            {isRegisteredUser && email ? email.slice(0, 2) : "G"}
          </div>
          <div className="min-w-0">
            <p className="truncate text-[14px] font-extrabold" style={{ color: "var(--ink)" }}>{isRegisteredUser ? email : "Guest mode"}</p>
            <p className="text-[12px]" style={{ color: "var(--muted)" }}>{isRegisteredUser ? "Your data is backed up online" : "Saved on this device only"}</p>
          </div>
        </div>
        {!isRegisteredUser && (
          <button type="button" onClick={onAuth} className="tap-target mt-4 w-full rounded-xl py-3 text-[13px] font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            Sign in to save everything
          </button>
        )}
      </div>

      <section>
        <h2 className="mb-2 px-1 text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>Create a receipt</h2>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onCreateQuick} className="tap-target flex flex-col items-start rounded-2xl border p-4 text-left transition active:scale-[0.98]" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}><ReceiptText className="h-5 w-5" /></span>
            <span className="mt-3 text-[13px] font-bold" style={{ color: "var(--ink)" }}>Quick</span>
            <span className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>Just the amount</span>
          </button>
          <button type="button" onClick={onCreateDetailed} className="tap-target flex flex-col items-start rounded-2xl border p-4 text-left transition active:scale-[0.98]" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}><ShoppingBag className="h-5 w-5" /></span>
            <span className="mt-3 text-[13px] font-bold" style={{ color: "var(--ink)" }}>Itemized</span>
            <span className="mt-0.5 text-[11px]" style={{ color: "var(--muted)" }}>Items and tax</span>
          </button>
        </div>
      </section>

      <section>
        <h2 className="mb-2 px-1 text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>Manage</h2>
        <div className="overflow-hidden rounded-2xl border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
          {manageRows.map(renderRow)}
        </div>
      </section>

      <section>
        <h2 className="mb-2 px-1 text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>Help</h2>
        <div className="overflow-hidden rounded-2xl border" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
          {helpRows.map(renderRow)}
        </div>
      </section>

      {isRegisteredUser && (
        <button type="button" onClick={onLogout} className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border py-3.5 text-[13px] font-bold" style={{ background: "var(--surface)", borderColor: "var(--line)", color: "#e11d48" }}>
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      )}
    </div>
  );
}

function AppContent() {
  const store = useAppStore();
  const pwa = usePWAInstall();

  const [appState, setAppState] = useState<AppState>("welcome");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [activeTab, setActiveTab] = useState<Tab>("home");
  const [createMode, setCreateMode] = useState<"quick" | "detailed">("quick");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const [previewReceipt, setPreviewReceipt] = useState<Receipt | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showShareMenu, setShowShareMenu] = useState(false);
  const [shareNotice, setShareNotice] = useState<string | null>(null);

  useEffect(() => {
    setShareNotice(null);
  }, [previewReceipt]);
  const [showGuide, setShowGuide] = useState(false);
  // Branded loading splash: covers the first paint so there is no
  // unstyled flash while the app boots and the session restores.
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 1500);
    return () => clearTimeout(t);
  }, []);

  // Back-button navigation: mirror each screen (welcome/auth/tabs/preview/
  // guide) into history so Android gesture-back and browser back stay
  // inside the app instead of exiting the installed PWA.
  const navSuppress = useRef(false);
  const navInitialized = useRef(false);
  const screenKey = previewReceipt
    ? "preview"
    : showGuide
      ? "guide"
      : appState === "workspace"
        ? `tab:${activeTab}`
        : appState;

  useEffect(() => {
    const state = { bf: screenKey, tab: activeTab, receipt: previewReceipt ?? undefined };
    if (!navInitialized.current) {
      navInitialized.current = true;
      window.history.replaceState(state, "");
      return;
    }
    if (navSuppress.current) {
      navSuppress.current = false;
      return;
    }
    window.history.pushState(state, "");
  }, [screenKey, activeTab, previewReceipt]);

  useEffect(() => {
    const onPop = (e: PopStateEvent) => {
      const s = e.state as { bf?: string; tab?: Tab; receipt?: Receipt } | null;
      navSuppress.current = true;
      if (!s?.bf) {
        setPreviewReceipt(null);
        setShowGuide(false);
        return;
      }
      if (s.bf === "preview" && s.receipt) {
        setAppState("workspace");
        setActiveTab(s.tab ?? "home");
        setPreviewReceipt(s.receipt);
        setShowGuide(false);
      } else if (s.bf === "guide") {
        setAppState("workspace");
        setActiveTab(s.tab ?? "home");
        setPreviewReceipt(null);
        setShowGuide(true);
      } else if (s.bf.startsWith("tab:")) {
        setAppState("workspace");
        setActiveTab(s.bf.slice(4) as Tab);
        setPreviewReceipt(null);
        setShowGuide(false);
      } else {
        // History entries from before session restore (welcome/auth) must
        // not clobber a live session — land on Home instead.
        const st = useAppStore.getState();
        if ((s.bf === "welcome" || s.bf === "onboarding" || s.bf === "auth") && (st.user || st.isGuest)) {
          setAppState("workspace");
          setActiveTab("home");
        } else {
          setAppState(s.bf as AppState);
        }
        setPreviewReceipt(null);
        setShowGuide(false);
      }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    const checkSession = async () => {
      await store.init();
      const state = useAppStore.getState();
      if (state.user || state.isGuest) {
        setAppState("workspace");
        setActiveTab("home");
      }
    };
    checkSession();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    const authError = params.get("auth_error");
    if (token) {
      window.history.replaceState({}, "", window.location.pathname);
      const apiBase = import.meta.env.VITE_API_URL || "";
      fetch(`${apiBase}/api/auth/google/token`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      })
        .then((r) => r.json())
        .then((user) => {
          if (user.uid) {
            store.setUser(user);
            setAppState("workspace");
            setActiveTab("home");
          }
        })
        .catch(console.error);
    } else if (authError) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);

  const autofillDemo = () => {
    setEmail("demo@receiptflow.com");
    setPassword("password");
    setAuthMode("login");
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!email || !password) return;
    const success = await store.login(email, password);
    if (success) {
      setAppState("workspace");
      setActiveTab("home");
      setEmail("");
      setPassword("");
    } else {
      setFormError(store.error || "That email and password don't match. Try again.");
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!email || !password) return;
    if (password.length < 6) {
      setFormError("Use at least 6 characters for your password.");
      return;
    }
    const success = await store.register(email, password);
    if (success) {
      setAppState("workspace");
      setActiveTab("settings");
      setEmail("");
      setPassword("");
    } else {
      setFormError(store.error || "We couldn't create that account. Try a different email.");
    }
  };

  const startAsGuest = () => {
    store.setGuestMode(true);
    setAppState("workspace");
    setActiveTab("home");
  };

  const goOnboarding = () => {
    if (hasSeenOnboarding()) {
      startAsGuest();
    } else {
      setAppState("onboarding");
    }
  };

  const finishOnboarding = () => {
    markOnboardingDone();
    startAsGuest();
  };

  const signInFromOnboarding = () => {
    markOnboardingDone();
    setAuthMode("login");
    setAppState("auth");
  };

  const handleLogout = () => {
    store.logout();
    setActiveTab("home");
    setAppState("welcome");
  };

  const promptProAuth = () => {
    store.logout();
    setAuthMode("register");
    setAppState("auth");
  };

  const isRegisteredUser = store.user !== null;
  const currencySymbol = store.businessProfile.currency || "₦";

  const goTab = (tab: Tab) => {
    if (["dashboard", "customers", "products"].includes(tab) && !isRegisteredUser) {
      promptProAuth();
      return;
    }
    setActiveTab(tab);
  };

  const handleSaveReceipt = async (receipt: Receipt) => {
    if (receipt.receiptId) {
      const success = await store.updateReceipt(receipt.receiptId, receipt);
      if (success) {
        try { localStorage.setItem("billflow:template", receipt.templateStyle || "classic"); } catch { /* ignore */ }
        setPreviewReceipt(receipt);
        setActiveTab("history");
      }
    } else {
      if (!isRegisteredUser && store.receipts.length >= GUEST_MAX_RECEIPTS) {
        setFormErrorForGuest();
        return;
      }
      const created = await store.addReceipt(receipt);
      if (created) {
        try { localStorage.setItem("billflow:template", created.templateStyle || "classic"); } catch { /* ignore */ }
        setPreviewReceipt(created);
        store.resetActiveReceipt();
        setActiveTab("history");
      }
    }
  };

  const setFormErrorForGuest = () => {
    window.alert(`Guest limit reached (${GUEST_MAX_RECEIPTS} receipts). Sign in to create unlimited receipts.`);
  };

  const handleEditReceiptClick = (receipt: Receipt) => {
    store.setActiveReceipt(receipt);
    const simple =
      receipt.items.length === 1 &&
      !receipt.customerPhone &&
      !receipt.customerEmail &&
      !receipt.customerAddress &&
      receipt.tax === 0 &&
      receipt.discount === 0 &&
      receipt.shipping === 0;
    setCreateMode(simple ? "quick" : "detailed");
    setActiveTab("create");
  };

  const handleDuplicateReceiptClick = (receipt: Receipt) => {
    const duplicated: Receipt = {
      ...receipt,
      receiptId: undefined,
      receiptNumber: generateReceiptNumber("RF"),
      issueDate: new Date().toISOString().split("T")[0],
    };
    store.setActiveReceipt(duplicated);
    setActiveTab("create");
  };

  const handleDeleteReceiptClick = async (receiptId: string) => {
    await store.deleteReceipt(receiptId);
  };

  // Capture the exact preview on screen (style + currency included) as a
  // canvas. Waits for images/fonts and two animation frames so the clone
  // is fully laid out before measuring — prevents clipped bottoms.
  const captureReceiptCanvas = async (): Promise<HTMLCanvasElement | null> => {
    const target = document.getElementById("printable-receipt");
    if (!target) return null;
    await Promise.all(
      Array.from(target.querySelectorAll("img")).map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => { img.onload = resolve; img.onerror = resolve; })
      )
    );
    try { await document.fonts.ready; } catch { /* ignore */ }
    await new Promise((r) => setTimeout(r, 120));
    const clone = target.cloneNode(true) as HTMLElement;
    clone.removeAttribute("id");
    // Capture at the exact on-screen (mobile) width so the export keeps
    // the same proportions/layout as the preview — not a stretched
    // desktop/A4 layout. Scale 3x keeps it crisp for sharing/printing.
    const captureW = Math.round(target.getBoundingClientRect().width) || 400;
    // Offscreen wrapper + static clone: html-to-image copies the clone's
    // own positioning into its SVG, so a fixed left:-9999px clone would
    // render outside the image (blank export). The wrapper carries the
    // offscreen offset instead; the clone itself sits at 0,0.
    const wrap = document.createElement("div");
    wrap.style.cssText = `position:fixed;left:-9999px;top:0;width:${captureW}px;pointer-events:none;`;
    clone.style.position = "static";
    clone.style.left = "auto";
    clone.style.top = "auto";
    clone.style.width = `${captureW}px`;
    clone.style.maxWidth = "none";
    clone.style.overflow = "visible";
    clone.style.aspectRatio = "auto";
    wrap.appendChild(clone);
    document.body.appendChild(wrap);
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
    const h = clone.scrollHeight + 16;
    try {
      try {
        // Primary: browser-native SVG rendering — reproduces the exact
        // on-screen receipt (logo, watermark, QR) reliably.
        const { toPng } = await import("html-to-image");
        const dataUrl = await toPng(clone, {
          pixelRatio: 3,
          width: captureW,
          height: h,
          cacheBust: false,
        });
        const img = await new Promise<HTMLImageElement>((resolve, reject) => {
          const i = new Image();
          i.onload = () => resolve(i);
          i.onerror = reject;
          i.src = dataUrl;
        });
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("no 2d context");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
        return trimCanvasWhitespace(canvas);
      } catch (e1) {
        console.warn("html-to-image capture failed, falling back to html2canvas-pro", e1);
        const raw = await html2canvas(clone, {
          scale: 3,
          useCORS: true,
          backgroundColor: "#ffffff",
          width: captureW,
          height: h,
          windowWidth: captureW,
          windowHeight: h,
        });
        return trimCanvasWhitespace(raw);
      }
    } finally {
      wrap.remove();
    }
  };

  // Pre-capture the preview image in the background when it opens.
  // Native sharing (navigator.share) must happen inside the tap's
  // user-activation window (~seconds); capturing at tap time on slow
  // phones blew that window and silently fell back to download-only.
  // With the canvas already ready, sharing fires instantly on tap.
  const captureCacheRef = useRef<{ key: string; promise: Promise<HTMLCanvasElement | null> } | null>(null);
  // Fully-built share files (PNG Blob + PDF) prepared in the background.
  // navigator.share() must fire while the tap's user activation is still
  // alive; awaiting canvas.toBlob()/PDF assembly at tap time took seconds
  // on slower phones and Chrome rejected the share (NotAllowedError),
  // silently falling back to download. With files pre-built, the tap
  // handler only awaits an already-resolved promise (a microtask).
  const shareFileCacheRef = useRef<{ key: string; png: Promise<File | null>; pdf: Promise<File | null> } | null>(null);
  const captureKeyFor = (r: Receipt) =>
    [r.receiptNumber, r.templateStyle || "classic", r.currency || "", r.total, store.businessProfile.name || "", (store.businessProfile.logo || "").slice(0, 64)].join("|");

  useEffect(() => {
    if (!previewReceipt) return;
    void import("html-to-image").catch(() => {});
    void import("jspdf").catch(() => {});
    void loadPdfFonts().catch(() => {});
    const key = captureKeyFor(previewReceipt);
    if (captureCacheRef.current?.key !== key) {
      captureCacheRef.current = { key, promise: captureReceiptCanvas() };
    }
    if (shareFileCacheRef.current?.key !== key) {
      const receiptSnapshot = previewReceipt;
      const profileSnapshot = store.businessProfile;
      const capturePromise = captureCacheRef.current!.promise;
      shareFileCacheRef.current = {
        key,
        png: capturePromise
          .then(async (canvas) => {
            if (!canvas) return null;
            const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
            return blob ? new File([blob], `Receipt-${receiptSnapshot.receiptNumber}.png`, { type: "image/png" }) : null;
          })
          .catch(() => null),
        pdf: (async () => {
          try {
            const blob = await buildReceiptPdf(receiptSnapshot, profileSnapshot);
            return new File([blob], `Receipt-${receiptSnapshot.receiptNumber}.pdf`, { type: "application/pdf" });
          } catch {
            return null;
          }
        })(),
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewReceipt]);

  const getCapturedCanvas = async (): Promise<HTMLCanvasElement | null> => {
    const cached = captureCacheRef.current;
    if (cached && previewReceipt && cached.key === captureKeyFor(previewReceipt)) {
      return cached.promise;
    }
    return captureReceiptCanvas();
  };

  const exportAsImage = async (format: "png" | "jpg") => {
    const target = document.getElementById("printable-receipt");
    if (!target) return;
    setIsExporting(true);
    try {
      const canvas = await getCapturedCanvas();
      if (!canvas) throw new Error("capture failed");
      const image = canvas.toDataURL(`image/${format === "png" ? "png" : "jpeg"}, 0.95`);
      const link = document.createElement("a");
      link.download = `Receipt-${previewReceipt?.receiptNumber || "Flow"}.${format}`;
      link.href = image;
      link.click();
    } catch (err) {
      console.error("Export to image failed", err);
      try {
        const canvas = await html2canvas(target, { scale: 1, useCORS: true, backgroundColor: "#ffffff" });
        const image = canvas.toDataURL(`image/${format === "png" ? "png" : "jpeg"}`);
        const link = document.createElement("a");
        link.download = `Receipt-${previewReceipt?.receiptNumber || "Flow"}.${format}`;
        link.href = image;
        link.click();
      } catch (err2) {
        console.error("Fallback export also failed", err2);
        window.alert("Export failed. Try Print / PDF instead.");
      }
    } finally {
      setIsExporting(false);
    }
  };

  // Print a clean clone of the preview at body level. Printing the modal
  // DOM directly (visibility trick inside scroll containers) made Chrome
  // tile/overlap the receipt across pages and mix up instances/styles.
  const triggerPrint = () => {
    const src = document.getElementById("printable-receipt");
    if (!src) {
      window.print();
      return;
    }
    let root = document.getElementById("print-root");
    if (!root) {
      root = document.createElement("div");
      root.id = "print-root";
      document.body.appendChild(root);
    }
    root.innerHTML = "";
    const clone = src.cloneNode(true) as HTMLElement;
    clone.removeAttribute("id");
    clone.classList.add("print-clone");
    root.appendChild(clone);
    const cleanup = () => {
      root!.innerHTML = "";
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(() => window.print(), 60);
  };

  const shareWhatsAppImage = async (kind: "image" | "pdf" = "image") => {
    if (!previewReceipt) return;
    setIsExporting(true);
    try {
      // Fast path: use the File pre-built in the background when the
      // preview opened, so navigator.share() below fires within the
      // tap's user-activation window. Building at tap time (toBlob/PDF
      // assembly) made Chrome reject the share on slower phones.
      let file: File | null = null;
      const cachedShare = shareFileCacheRef.current;
      if (cachedShare && cachedShare.key === captureKeyFor(previewReceipt)) {
        file = await (kind === "pdf" ? cachedShare.pdf : cachedShare.png);
      }
      if (!file) {
        if (kind === "pdf") {
          // Real text-based PDF document (not a rasterized screenshot).
          const blob = await buildReceiptPdf(previewReceipt, store.businessProfile);
          file = new File([blob], `Receipt-${previewReceipt.receiptNumber}.pdf`, { type: "application/pdf" });
        } else {
          const canvas = await getCapturedCanvas();
          if (!canvas) throw new Error("capture failed");
          const imageBlob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
          if (!imageBlob) { setIsExporting(false); return; }
          file = new File([imageBlob], `Receipt-${previewReceipt.receiptNumber}.png`, { type: "image/png" });
        }
      }

      // Preferred path: native share sheet with the actual file (Android
      // Chrome, newer Safari). Browsers without file sharing (desktop
      // Chrome, iOS Safari) cannot attach files via a URL — wa.me only
      // supports prefilled text, which is NOT what users want here. So
      // fall back to downloading the file + clear instructions, and
      // never silently send receipt text to WhatsApp.
      let shared = false;
      if (navigator.share) {
        try {
          // Attempt whenever the Share API exists (canShare is unreliable
          // on some Android builds); unsupported payloads simply throw
          // and we fall through to the download path below.
          await navigator.share({ files: [file], title: `Receipt ${previewReceipt.receiptNumber}` });
          shared = true;
        } catch (e: any) {
          if (e?.name === "AbortError") return; // user dismissed the sheet
          console.warn("Native share unavailable, falling back to download", e);
        }
      }
      if (!shared) {
        const url = URL.createObjectURL(file);
        const link = document.createElement("a");
        link.download = file.name;
        link.href = url;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        setShareNotice(
          kind === "pdf"
            ? `PDF saved (${file.name}). Open WhatsApp, open the chat, then tap the attach button and choose the PDF.`
            : `Image saved (${file.name}). Open WhatsApp, open the chat, then tap the attach button and choose the image.`
        );
      }
    } catch (err) {
      console.error("Share failed", err);
      setShareNotice("Couldn't create the file. Try the Save PNG button instead.");
    } finally {
      setIsExporting(false);
    }
  };

  const isSubTab = ["dashboard", "customers", "products", "settings"].includes(activeTab);
  const activeNavTab: Tab = isSubTab ? "more" : activeTab;

  return (
    <PhoneShell>
      {booting && (
        <div
          className="absolute inset-0 z-[80] flex flex-col items-center justify-center gap-5"
          style={{ background: "var(--canvas)" }}
          aria-label="Loading BillFlow"
          role="status"
        >
          <div className="animate-[splashPulse_1.5s_ease-in-out]">
            <LogoMark className="h-24 w-24" />
          </div>
          <p className="text-[19px] font-extrabold tracking-[-0.03em]" style={{ color: "var(--ink)" }}>
            BillFlow
          </p>
          <div className="h-1 w-32 overflow-hidden rounded-full" style={{ background: "var(--line)" }}>
            <div
              className="h-full w-full origin-left animate-[splashBar_1.4s_ease-out_forwards]"
              style={{ background: "var(--accent)" }}
            />
          </div>
        </div>
      )}

      {appState === "welcome" && (
        <WelcomeScreen onStart={goOnboarding} onGuide={() => setShowGuide(true)} onSignIn={() => { setAuthMode("login"); setAppState("auth"); }} />
      )}

      {appState === "onboarding" && (
        <OnboardingFlow onFinish={finishOnboarding} onSkip={finishOnboarding} onSignIn={signInFromOnboarding} />
      )}

      {appState === "auth" && (
        <AuthScreen
          authMode={authMode}
          setAuthMode={setAuthMode}
          email={email}
          setEmail={setEmail}
          password={password}
          setPassword={setPassword}
          formError={formError}
          isLoading={store.isLoading}
          onSubmit={authMode === "login" ? handleLoginSubmit : handleRegisterSubmit}
          onAutofillDemo={autofillDemo}
          onBack={() => setAppState("welcome")}
          onGuest={finishOnboarding}
        />
      )}

      {appState === "workspace" && (
        <div className="flex h-full flex-col">
          <header className="flex shrink-0 items-center justify-between gap-3 border-b px-4 py-3" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            {activeTab === "home" ? (
              <div className="flex min-w-0 items-center gap-3">
                <LogoMark className="h-10 w-10 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>BillFlow</p>
                  <p className="truncate text-[14px] font-extrabold" style={{ color: "var(--ink)" }}>{store.businessProfile.name || "My Business"}</p>
                </div>
              </div>
            ) : (
              <div className="flex min-w-0 items-center gap-2">
                <button type="button" onClick={() => setActiveTab(activeTab === "settings" && !isRegisteredUser ? "home" : "home")} aria-label="Back to home" className="tap-target -ml-2 flex h-10 w-10 items-center justify-center rounded-xl" style={{ color: "var(--muted)" }}>
                  <ArrowLeft className="h-5 w-5" />
                </button>
                <h1 className="truncate text-[16px] font-extrabold tracking-[-0.03em]" style={{ color: "var(--ink)" }}>{titles[activeTab]}</h1>
              </div>
            )}
            <div className="flex shrink-0 items-center gap-1.5">
              <button type="button" onClick={() => setShowGuide(true)} aria-label="How it works" className="tap-target flex h-11 w-11 items-center justify-center rounded-2xl" style={{ color: "var(--muted)" }}>
                <CircleHelp className="h-5 w-5" />
              </button>
              <ThemeToggle compact />
            </div>
          </header>

          <main className="app-scroll flex-1 overflow-y-auto px-4 pt-5">
            {activeTab === "home" && (
              <HomeView
                receipts={store.receipts}
                currencySymbol={currencySymbol}
                businessName={store.businessProfile.name}
                isRegisteredUser={isRegisteredUser}
                pendingSync={store.pendingSync}
                onCreate={() => { setCreateMode("quick"); setActiveTab("create"); }}
                onOpenReceipt={(r) => setPreviewReceipt(r)}
                onGo={goTab}
                onGuide={() => setShowGuide(true)}
              />
            )}

            {activeTab === "create" && (
              <div className="pb-6">
                <div className="mb-4 grid grid-cols-2 gap-2 rounded-2xl border p-1.5" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
                  <button
                    type="button"
                    onClick={() => setCreateMode("quick")}
                    className="tap-target flex flex-col items-center justify-center rounded-xl px-2 py-2.5 text-center transition"
                    style={{ background: createMode === "quick" ? "var(--accent)" : "transparent", color: createMode === "quick" ? "var(--accent-ink)" : "var(--muted)" }}
                  >
                    <span className="text-[13px] font-bold">Quick receipt</span>
                    <span className="mt-0.5 text-[10px] opacity-80">Just the amount</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCreateMode("detailed")}
                    className="tap-target flex flex-col items-center justify-center rounded-xl px-2 py-2.5 text-center transition"
                    style={{ background: createMode === "detailed" ? "var(--accent)" : "transparent", color: createMode === "detailed" ? "var(--accent-ink)" : "var(--muted)" }}
                  >
                    <span className="text-[13px] font-bold">Itemized</span>
                    <span className="mt-0.5 text-[10px] opacity-80">Items, tax, discount</span>
                  </button>
                </div>

                {createMode === "quick" ? (
                  <QuickReceiptForm
                    initialReceipt={store.activeReceipt}
                    currencySymbol={currencySymbol}
                    businessName={store.businessProfile.name}
                    isRegisteredUser={isRegisteredUser}
                    guestCount={store.receipts.length}
                    guestMax={GUEST_MAX_RECEIPTS}
                    onSave={handleSaveReceipt}
                    onPreview={(r) => setPreviewReceipt(r)}
                    onSetupBusiness={() => setActiveTab("settings")}
                  />
                ) : (
                  <ReceiptForm
                    initialReceipt={store.activeReceipt}
                    customers={store.customers}
                    products={store.products}
                    currencySymbol={currencySymbol}
                    businessProfile={store.businessProfile}
                    onSave={handleSaveReceipt}
                    onPreview={(r) => setPreviewReceipt(r)}
                    isRegisteredUser={isRegisteredUser}
                  />
                )}
              </div>
            )}

            {activeTab === "history" && (
              <div className="pb-6">
                <HistoryList
                  receipts={store.receipts}
                  currencySymbol={currencySymbol}
                  onSelect={(r) => setPreviewReceipt(r)}
                  onEdit={handleEditReceiptClick}
                  onDuplicate={handleDuplicateReceiptClick}
                  onDelete={handleDeleteReceiptClick}
                  isRegisteredUser={isRegisteredUser}
                  onPromptAuth={promptProAuth}
                />
              </div>
            )}

            {activeTab === "more" && (
              <MoreView
                isRegisteredUser={isRegisteredUser}
                email={store.user?.email || ""}
                onGo={goTab}
                onCreateQuick={() => { setCreateMode("quick"); setActiveTab("create"); }}
                onCreateDetailed={() => { setCreateMode("detailed"); setActiveTab("create"); }}
                onGuide={() => setShowGuide(true)}
                onAuth={() => { setAuthMode("login"); setAppState("auth"); }}
                onLogout={handleLogout}
                onReplay={() => setAppState("welcome")}
                canInstallApp={pwa.available}
                onInstallApp={() => void pwa.triggerInstall()}
              />
            )}

            {activeTab === "dashboard" && isRegisteredUser && (
              <div className="pb-6">
                <Dashboard
                  stats={store.dashboardStats}
                  receipts={store.receipts}
                  currencySymbol={currencySymbol}
                  onSelectReceipt={(r) => setPreviewReceipt(r)}
                  onNavigateToReceipts={() => setActiveTab("history")}
                />
              </div>
            )}

            {activeTab === "customers" && isRegisteredUser && (
              <div className="pb-6">
                <CustomerManager customers={store.customers} onAdd={store.addCustomer} isRegisteredUser={isRegisteredUser} />
              </div>
            )}

            {activeTab === "products" && isRegisteredUser && (
              <div className="pb-6">
                <ProductManager products={store.products} onAdd={store.addProduct} currencySymbol={currencySymbol} isRegisteredUser={isRegisteredUser} />
              </div>
            )}

            {activeTab === "settings" && (
              <div className="pb-6">
                <SettingsView
                  initialProfile={store.businessProfile}
                  onSaveProfile={store.updateBusinessProfile}
                  isRegisteredUser={isRegisteredUser}
                  onPromptAuth={promptProAuth}
                />
              </div>
            )}
          </main>

          <nav className="shrink-0 border-t px-2 pt-1.5" style={{ background: "var(--surface)", borderColor: "var(--line)", paddingBottom: "max(6px, env(safe-area-inset-bottom))" }} aria-label="Main navigation">
            <div className="flex items-stretch justify-around">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeNavTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => (item.id === "more" ? setActiveTab("more") : goTab(item.id))}
                    className="flex min-h-[54px] flex-1 flex-col items-center justify-center gap-1 rounded-xl transition active:scale-95"
                    aria-current={active ? "page" : undefined}
                  >
                    <span className="flex h-8 w-12 items-center justify-center rounded-xl transition-colors" style={{ background: active ? "var(--accent-soft)" : "transparent", color: active ? "var(--accent)" : "var(--muted)" }}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="text-[10px] font-bold" style={{ color: active ? "var(--accent)" : "var(--muted)" }}>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>
        </div>
      )}

      {appState === "workspace" && !previewReceipt && (
        <div className="pointer-events-none absolute inset-x-4 bottom-[84px] z-40">
          <div className="pointer-events-auto">
            <InstallBanner pwa={pwa} />
          </div>
        </div>
      )}

      {showGuide && <GuideSheet onClose={() => setShowGuide(false)} />}

      {previewReceipt && appState === "workspace" && (
        <div className="absolute inset-0 z-[60] flex flex-col bg-[var(--canvas)]">
          <div className="flex shrink-0 items-center justify-between border-b px-4 py-3" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            <button type="button" onClick={() => setPreviewReceipt(null)} aria-label="Close preview" className="tap-target -ml-2 flex h-10 w-10 items-center justify-center rounded-xl" style={{ color: "var(--muted)" }}>
              <X className="h-5 w-5" />
            </button>
            <div className="text-center">
              <h2 className="text-[14px] font-extrabold" style={{ color: "var(--ink)" }}>Receipt preview</h2>
              <p className="text-[11px]" style={{ color: "var(--muted)" }}>{previewReceipt.receiptNumber}</p>
            </div>
            <div className="h-10 w-10" />
          </div>

          {/* Style switcher: exports always match what's on screen */}
          <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto border-b px-3 py-2" style={{ background: "var(--surface)", borderColor: "var(--line)" }} role="tablist" aria-label="Receipt style">
            {(["classic", "modern", "minimal", "thermal"] as const).map((s) => {
              const active = (previewReceipt.templateStyle || "classic") === s;
              return (
                <button
                  key={s}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setPreviewReceipt({ ...previewReceipt, templateStyle: s });
                    try { localStorage.setItem("billflow:template", s); } catch { /* ignore */ }
                  }}
                  className="shrink-0 rounded-full border px-3 py-1.5 text-[11px] font-bold capitalize transition active:scale-95"
                  style={{
                    background: active ? "var(--accent)" : "var(--canvas)",
                    borderColor: active ? "var(--accent)" : "var(--line)",
                    color: active ? "var(--accent-ink)" : "var(--muted)",
                  }}
                >
                  {s}
                </button>
              );
            })}
          </div>

          <div className="app-scroll flex-1 overflow-y-auto p-3">
            <ReceiptPreview receipt={previewReceipt} businessProfile={store.businessProfile} isRegisteredUser={isRegisteredUser} printableId="printable-receipt" />
          </div>

          {/* Share chooser: image vs PDF */}
          {showShareMenu && (
            <div className="absolute inset-0 z-[65] flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Share receipt">
              <button type="button" aria-label="Cancel sharing" onClick={() => setShowShareMenu(false)} className="absolute inset-0 bg-[#0a0a12]/50" />
              <div className="relative mx-3 mb-3 rounded-[24px] border p-3 shadow-2xl" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
                <p className="px-2 pb-2 text-[12px] font-bold uppercase tracking-wider" style={{ color: "var(--muted)" }}>
                  Share receipt
                </p>
                <button
                  type="button"
                  onClick={() => { setShowShareMenu(false); void shareWhatsAppImage("image"); }}
                  className="tap-target flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition active:bg-[var(--canvas)]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                    <ImageDown className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-[14px] font-bold" style={{ color: "var(--ink)" }}>As image (PNG)</span>
                    <span className="text-[11px]" style={{ color: "var(--muted)" }}>Best for WhatsApp chats</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => { setShowShareMenu(false); void shareWhatsAppImage("pdf"); }}
                  className="tap-target flex w-full items-center gap-3 rounded-2xl px-3 py-3 text-left transition active:bg-[var(--canvas)]"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                    <FileText className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block text-[14px] font-bold" style={ { color: "var(--ink)" }}>As PDF document</span>
                    <span className="text-[11px]" style={{ color: "var(--muted)" }}>Print-ready A4 file</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowShareMenu(false)}
                  className="tap-target mt-1 w-full rounded-2xl py-3 text-[13px] font-bold"
                  style={{ color: "var(--muted)" }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          <div className="shrink-0 space-y-2 border-t p-3" style={{ background: "var(--surface)", borderColor: "var(--line)" }}>
            {shareNotice && (
              <p className="rounded-xl px-3 py-2.5 text-center text-[12px] font-semibold leading-relaxed" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
                {shareNotice}
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={triggerPrint} className="tap-target flex flex-1 items-center justify-center gap-2 rounded-2xl py-3.5 text-[13px] font-bold" style={{ background: "var(--accent)", color: "var(--accent-ink)" }}>
                <Printer className="h-4 w-4" /> Print / PDF
              </button>
              <button type="button" onClick={() => exportAsImage("png")} disabled={isExporting} className="tap-target flex flex-1 items-center justify-center gap-2 rounded-2xl border py-3.5 text-[13px] font-bold disabled:opacity-50" style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--ink)" }}>
                {isExporting ? <Loader className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />} Save PNG
              </button>
            </div>
            <button type="button" onClick={() => setShowShareMenu(true)} disabled={isExporting} className="tap-target flex w-full items-center justify-center gap-2 rounded-2xl border py-3.5 text-[13px] font-bold disabled:opacity-50" style={{ background: "var(--canvas)", borderColor: "var(--line)", color: "var(--ink)" }}>
              <Share2 className="h-4 w-4" /> Share on WhatsApp
            </button>
          </div>
        </div>
      )}
    </PhoneShell>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
