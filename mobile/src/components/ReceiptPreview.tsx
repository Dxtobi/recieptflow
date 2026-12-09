import { View, Text, Image, Platform } from "react-native";
import QRCode from "react-native-qrcode-svg";
import { Receipt, BusinessProfile } from "../types";
import { formatCurrency, formatDate } from "../utils";

interface ReceiptPreviewProps {
  receipt: Receipt;
  businessProfile: BusinessProfile;
  isRegisteredUser: boolean;
  width?: number;
}

const serifFont = Platform.select({ ios: "Times New Roman", android: "serif" });
const monoFont = Platform.select({ ios: "Courier New", android: "monospace" });

// Paper badges: never follow the app's dark theme.
const statusColors = {
  paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  overdue: "bg-rose-50 text-rose-700 border-rose-200",
} as const;

function Row({ label, value, bold = false, mono = false }: { label: string; value: string; bold?: boolean; mono?: boolean }) {
  const fontStyle = mono ? { fontFamily: monoFont } : undefined;
  return (
    <View className="flex-row justify-between items-start">
      <Text style={fontStyle} className="text-black/70">{label}</Text>
      <Text style={fontStyle} className={`${bold ? "font-extrabold" : ""} flex-1 text-right`}>{value}</Text>
    </View>
  );
}

function TM({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <Text style={{ fontFamily: monoFont }} className={className}>
      {children}
    </Text>
  );
}

export default function ReceiptPreview({ receipt, businessProfile, isRegisteredUser, width }: ReceiptPreviewProps) {
  const {
    receiptNumber,
    issueDate,
    dueDate,
    customerName,
    customerPhone,
    customerEmail,
    customerAddress,
    items = [],
    subtotal = 0,
    tax = 0,
    discount = 0,
    shipping = 0,
    total = 0,
    paymentMethod,
    paymentStatus,
    notes,
    templateStyle = "classic",
  } = receipt;

  const isThermal = templateStyle === "thermal";
  const currencySymbol = businessProfile.currency || "$";
  const qrData = `Receipt: ${receiptNumber} | Total: ${currencySymbol}${total} | Issued: ${issueDate} | Status: ${paymentStatus}`;

  const templates = {
    classic: {
      card: "bg-white border-t-[8px] border-amber-600",
      fontHeading: "font-serif",
      accentBg: "bg-slate-100",
      borderClr: "border-slate-200",
      headerAlign: "left",
    },
    modern: {
      card: "bg-white border-l-[8px] border-indigo-600",
      fontHeading: "font-extrabold",
      accentBg: "bg-indigo-50/50",
      borderClr: "border-indigo-100",
      headerAlign: "left",
    },
    minimal: {
      card: "bg-white border border-zinc-200",
      fontHeading: "font-light",
      accentBg: "bg-zinc-50",
      borderClr: "border-zinc-100",
      headerAlign: "right",
    },
  } as const;

  const style = templates[templateStyle as keyof typeof templates] || templates.classic;

  // Every template is physical paper: always white, whatever the app theme is.
  const baseStyle = { ...(width ? { width } : { width: "100%" as const }), backgroundColor: "#ffffff" };

  if (isThermal) {
    return (
      <View
        style={{ ...baseStyle, backgroundColor: "#ffffff", padding: 16 }}
        className="self-center shadow-md border border-zinc-100"
      >
        {businessProfile.logo ? (
          <View className="absolute inset-0 items-center justify-center overflow-hidden" pointerEvents="none">
            <Image source={{ uri: businessProfile.logo }} style={{ width: "60%", height: 140, opacity: 0.05 }} resizeMode="contain" />
          </View>
        ) : null}

        <View className="items-center mb-4">
          {businessProfile.logo ? (
            <Image source={{ uri: businessProfile.logo }} style={{ width: 80, height: 40, marginBottom: 4 }} resizeMode="contain" />
          ) : null}
          <TM className="text-sm font-extrabold uppercase tracking-wider text-black text-center">
            {businessProfile.name || "BILLFLOW GUEST"}
          </TM>
          {businessProfile.phone ? <TM className="text-black text-center">{businessProfile.phone}</TM> : null}
          {businessProfile.email ? <TM className="text-black text-[10px] text-center">{businessProfile.email}</TM> : null}
          {businessProfile.website ? <TM className="text-black text-[10px] text-center">{businessProfile.website}</TM> : null}
          {businessProfile.address ? (
            <TM className="text-black text-[10px] leading-tight text-center">{businessProfile.address}</TM>
          ) : null}
        </View>

        <View className="border-t border-dashed border-zinc-400 my-2" />
        <View className="space-y-1 my-2">
          <Row label="RECEIPT #:" value={receiptNumber} bold mono />
          <Row label="DATE:" value={issueDate} mono />
          {dueDate ? <Row label="DUE DATE:" value={dueDate} mono /> : null}
          <Row label="PAY METHOD:" value={paymentMethod} mono />
          <Row label="STATUS:" value={`*** ${paymentStatus} ***`} bold mono />
        </View>

        <View className="border-t border-dashed border-zinc-400 my-2" />
        <View className="my-2">
          <TM className="font-extrabold text-black">CUSTOMER:</TM>
          <TM className="pl-2 text-black">{customerName || "Walk-in Customer"}</TM>
          {customerPhone ? <TM className="pl-2 text-black">{customerPhone}</TM> : null}
          {customerEmail ? <TM className="pl-2 text-black text-[10px]">{customerEmail}</TM> : null}
          {customerAddress ? <TM className="pl-2 text-black text-[10px] leading-tight">{customerAddress}</TM> : null}
        </View>

        <View className="border-t border-dashed border-zinc-400 my-2" />
        <View className="my-2">
          <View className="flex-row justify-between font-extrabold">
            <TM className="text-black">ITEM</TM>
            <TM className="text-black">QTY * PRICE = TOTAL</TM>
          </View>
          {items.map((item, idx) => (
            <View key={idx} className="mt-1">
              <TM className="font-extrabold text-black">{item.name || `Item ${idx + 1}`}</TM>
              <View className="flex-row justify-between pl-2">
                <TM className="text-black text-[11px]">
                  {item.quantity} x {formatCurrency(item.price, currencySymbol)}
                </TM>
                <TM className="text-black text-[11px]">{formatCurrency(item.total, currencySymbol)}</TM>
              </View>
            </View>
          ))}
        </View>

        <View className="border-t border-dashed border-zinc-400 my-2" />
        <View className="my-2">
          <Row label="SUBTOTAL:" value={formatCurrency(subtotal, currencySymbol)} mono />
          {discount > 0 ? (
            <Row label="DISCOUNT:" value={`-${formatCurrency(discount, currencySymbol)}`} mono />
          ) : null}
          {tax > 0 ? (
            <Row label={`TAX (${tax}%):`} value={formatCurrency((subtotal * tax) / 100, currencySymbol)} mono />
          ) : null}
          {shipping > 0 ? (
            <Row label="SHIPPING:" value={formatCurrency(shipping, currencySymbol)} mono />
          ) : null}
          <View className="border-t border-dashed border-zinc-400 my-1" />
          <Row label="GRAND TOTAL:" value={formatCurrency(total, currencySymbol)} bold mono />
        </View>

        <View className="border-t border-dashed border-zinc-400 my-2" />
        {notes ? (
          <TM className="my-2 text-[10px] italic text-center text-black leading-tight">{notes}</TM>
        ) : null}

        <View className="mt-4 items-center">
          {isRegisteredUser ? (
            <View className="items-center">
              <QRCode value={qrData} size={92} />
              <Text className="text-[8px] uppercase text-zinc-500 mt-1">Scan to Verify Receipt</Text>
            </View>
          ) : null}
          {businessProfile.signature ? (
            <View className="items-center border-t border-zinc-300 w-32 pt-1 mt-3">
              <Text className="italic text-sm text-black" style={{ fontFamily: serifFont }}>
                {businessProfile.signature}
              </Text>
              <Text className="text-[8px] uppercase tracking-wider text-zinc-500">Authorized Sign</Text>
            </View>
          ) : null}
        </View>

        <View className="items-center mt-6 pt-2 border-t border-dashed border-zinc-400">
          <TM className="text-[9px] text-black">Thank you for your business!</TM>
          <TM className="text-[7px] text-zinc-400 mt-1 tracking-[0.2em] uppercase">BillFlow</TM>
        </View>
      </View>
    );
  }

  const alignRight = style.headerAlign === "right" ? "items-end text-right" : "items-start text-left";

  return (
    <View style={baseStyle} className={`${style.card} self-center flex-col p-8 shadow-md`}>
      {businessProfile.logo ? (
        <View className="absolute inset-0 items-center justify-center overflow-hidden" pointerEvents="none">
          <Image source={{ uri: businessProfile.logo }} style={{ width: "60%", height: 200, opacity: 0.04 }} resizeMode="contain" />
        </View>
      ) : null}

      <View className={`border-b ${style.borderClr} pb-6 ${alignRight}`}>
        <View className={alignRight}>
          {businessProfile.logo ? (
            <Image source={{ uri: businessProfile.logo }} style={{ width: 96, height: 48, marginBottom: 8 }} resizeMode="contain" />
          ) : null}
          <Text className={`text-2xl uppercase font-bold text-slate-900 ${style.fontHeading}`}>
            {businessProfile.name || "BILLFLOW GUEST"}
          </Text>
          <View className="mt-2">
            {businessProfile.phone ? <Text className="text-xs text-zinc-500">Tel: {businessProfile.phone}</Text> : null}
            {businessProfile.email ? <Text className="text-xs text-zinc-500">Email: {businessProfile.email}</Text> : null}
            {businessProfile.website ? <Text className="text-xs text-zinc-500">Web: {businessProfile.website}</Text> : null}
            {businessProfile.address ? <Text className="text-xs text-zinc-500 max-w-xs">{businessProfile.address}</Text> : null}
          </View>
        </View>

        <View className="mt-4">
          <View className="self-start px-3 py-1 rounded-full border border-zinc-300">
            <Text className="text-xs font-semibold uppercase tracking-wider text-zinc-700">Receipt</Text>
          </View>
          <Text className="text-xs font-bold text-zinc-600 mt-2">No: {receiptNumber}</Text>
          <Text className="text-xs text-zinc-500">Date: {formatDate(issueDate)}</Text>
          {dueDate ? <Text className="text-xs text-rose-500">Due: {formatDate(dueDate)}</Text> : null}
        </View>
      </View>

      <View className="flex-row justify-between my-6">
        <View className="flex-1 pr-4">
          <Text className="text-xs uppercase font-bold text-zinc-400 mb-2">Billed To</Text>
          <Text className="text-sm font-bold text-zinc-800">{customerName || "Walk-in Customer"}</Text>
          {customerPhone ? <Text className="text-xs text-zinc-500 mt-1">Phone: {customerPhone}</Text> : null}
          {customerEmail ? <Text className="text-xs text-zinc-500">Email: {customerEmail}</Text> : null}
          {customerAddress ? <Text className="text-xs text-zinc-500 leading-tight">{customerAddress}</Text> : null}
        </View>

        <View className="flex-1 items-end justify-between">
          <View className="items-end">
            <Text className="text-xs uppercase font-bold text-zinc-400 mb-2">Payment Details</Text>
            <Text className="text-xs font-medium text-zinc-700">
              Method: <Text className="font-bold">{paymentMethod}</Text>
            </Text>
            {businessProfile.bankDetails ? (
              <Text className="text-[10px] text-zinc-500 italic mt-1 leading-tight">{businessProfile.bankDetails}</Text>
            ) : null}
          </View>
          <View className={`mt-3 px-2.5 py-1 rounded border ${statusColors[paymentStatus]}`}>
            <Text className="text-xs font-medium uppercase tracking-wider">{paymentStatus}</Text>
          </View>
        </View>
      </View>

      {/* Items Table */}
      <View className="mt-2">
        <View className={`${style.accentBg} flex-row border-b ${style.borderClr} py-2.5 px-3`}>
          <Text className="flex-1 text-xs uppercase font-bold tracking-wider text-zinc-600">Description</Text>
          <Text className="w-10 text-center text-xs uppercase font-bold tracking-wider text-zinc-600">Qty</Text>
          <Text className="w-20 text-right text-xs uppercase font-bold tracking-wider text-zinc-600">Unit Price</Text>
          <Text className="w-20 text-right text-xs uppercase font-bold tracking-wider text-zinc-600">Total</Text>
        </View>
        {items.map((item, index) => (
          <View key={index} className={`flex-row py-3 px-3 border-b ${style.borderClr}`}>
            <Text className="flex-1 text-xs font-medium text-zinc-800">{item.name || `Item ${index + 1}`}</Text>
            <Text className="w-10 text-center text-xs text-zinc-600">{item.quantity}</Text>
            <Text className="w-20 text-right text-xs text-zinc-600">{formatCurrency(item.price, currencySymbol)}</Text>
            <Text className="w-20 text-right text-xs font-semibold text-zinc-800">{formatCurrency(item.total, currencySymbol)}</Text>
          </View>
        ))}
      </View>

      <View className="mt-8 border-t border-slate-100 pt-6">
        <View className="flex-row justify-between items-end">
          <View className="flex-1 pr-6">
            {notes ? (
              <View className="bg-slate-50 p-3 rounded border border-slate-100">
                <Text className="text-[10px] uppercase tracking-wider text-zinc-400 font-bold mb-1">Receipt Notes</Text>
                <Text className="text-xs text-zinc-600 leading-tight">{notes}</Text>
              </View>
            ) : null}
            {isRegisteredUser ? (
              <View className="flex-row items-center gap-3 mt-4">
                <QRCode value={qrData} size={64} />
                <View className="ml-3 flex-1">
                  <Text className="text-[10px] font-bold uppercase tracking-wide text-zinc-700">Verified Receipt</Text>
                  <Text className="text-[10px] text-zinc-500">Authentic document backed by cloud storage.</Text>
                  <Text className="text-[8px] font-mono text-zinc-400 mt-0.5">ID: {receiptNumber.replace(/[^a-zA-Z0-9]/g, "")}</Text>
                </View>
              </View>
            ) : null}
          </View>

          <View className="w-48">
            <View className="justify-between text-xs">
              <Row label="Subtotal:" value={formatCurrency(subtotal, currencySymbol)} />
              {discount > 0 ? (
                <View className="flex-row justify-between text-rose-500 font-medium mt-1.5">
                  <Text className="text-rose-500">Discount:</Text>
                  <Text className="text-rose-500">-{formatCurrency(discount, currencySymbol)}</Text>
                </View>
              ) : null}
              {tax > 0 ? (
                <View className="flex-row justify-between text-zinc-500 mt-1.5">
                  <Text className="text-zinc-500">Tax ({tax}%):</Text>
                  <Text className="text-zinc-500">{formatCurrency((subtotal * tax) / 100, currencySymbol)}</Text>
                </View>
              ) : null}
              {shipping > 0 ? (
                <View className="flex-row justify-between text-zinc-500 mt-1.5">
                  <Text className="text-zinc-500">Shipping:</Text>
                  <Text className="text-zinc-500">{formatCurrency(shipping, currencySymbol)}</Text>
                </View>
              ) : null}
              <View className="border-t border-zinc-200 my-2" />
              <View className="flex-row justify-between">
                <Text className="text-sm font-bold text-slate-900">Grand Total:</Text>
                <Text className="text-sm font-bold text-slate-900">{formatCurrency(total, currencySymbol)}</Text>
              </View>
            </View>

            {businessProfile.signature || businessProfile.stamp ? (
              <View className="flex-row justify-end items-center gap-4 pt-2">
                {businessProfile.stamp ? (
                  <View
                    className="w-14 h-14 border-2 border-dashed border-red-500/60 rounded-full items-center justify-center"
                    style={{ transform: [{ rotate: "-12deg" }] }}
                  >
                    <Text className="text-[7px] font-extrabold uppercase text-red-500/80 text-center leading-none">
                      Official{"\n"}Stamp{"\n"}Approved
                    </Text>
                  </View>
                ) : null}
                {businessProfile.signature ? (
                  <View className="items-end border-t border-zinc-200 w-28 pt-1">
                    <Text className="italic text-sm text-slate-800" style={{ fontFamily: serifFont }}>
                      {businessProfile.signature}
                    </Text>
                    <Text className="text-[9px] uppercase tracking-wider text-zinc-400 font-medium mt-0.5">
                      Authorized Sign
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>

        <View className="items-center pt-4 mt-6 border-t border-slate-100">
          <Text className="text-[10px] text-zinc-400">Thank you for your business!</Text>
          <Text className="text-[7px] text-zinc-300 mt-1 tracking-[0.2em] uppercase">BillFlow</Text>
        </View>
      </View>
    </View>
  );
}
