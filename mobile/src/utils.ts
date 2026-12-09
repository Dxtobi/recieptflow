export function formatCurrency(amount: number, currencySymbol: string = "$"): string {
  return `${currencySymbol}${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatDate(dateStr: string): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function generateReceiptNumber(prefix: string = "RF"): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomStr = Math.floor(100 + Math.random() * 900).toString();
  return `${prefix}-${dateStr}-${randomStr}`;
}

export function todayStr(): string {
  return new Date().toISOString().split("T")[0];
}

export function currentMonthStr(): string {
  return new Date().toISOString().slice(0, 7);
}

export function computeGuestStats(receipts: Array<{ total: number; paymentStatus: string; issueDate?: string; customerName?: string }>) {
  const today = todayStr();
  const month = currentMonthStr();
  let todaySales = 0;
  let monthlySales = 0;
  let revenue = 0;
  const customerSales: Record<string, number> = {};
  receipts.forEach((r) => {
    const amount = Number(r.total) || 0;
    if (r.paymentStatus === "paid") revenue += amount;
    if (r.issueDate === today) todaySales += amount;
    if (r.issueDate && r.issueDate.startsWith(month)) monthlySales += amount;
    if (r.customerName) customerSales[r.customerName] = (customerSales[r.customerName] || 0) + amount;
  });
  const topCustomers = Object.entries(customerSales)
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  return { todaySales, monthlySales, receiptCount: receipts.length, revenue, topCustomers };
}
