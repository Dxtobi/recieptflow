import { Receipt, ReceiptItem, Customer, Product } from "./types";

export interface ScanResult {
  receipt: Receipt;
  message: string;
}

function calculateTotals(itemsList: ReceiptItem[], discountVal: number, taxRate: number, shippingVal: number) {
  const sub = itemsList.reduce((acc, curr) => acc + (Number(curr.quantity) * Number(curr.price) || 0), 0);
  const taxAmt = (sub * Number(taxRate)) / 100;
  const finalTotal = Math.max(0, sub + taxAmt + Number(shippingVal) - Number(discountVal));
  return { subtotal: sub, total: finalTotal };
}

function upsertItem(prev: Receipt, name: string, quantity: number, price: number): Receipt {
  let updatedItems = [...prev.items];
  if (updatedItems.length === 1 && !updatedItems[0].name && updatedItems[0].price === 0) {
    updatedItems[0] = { name, quantity, price, total: quantity * price };
  } else {
    updatedItems.push({ name, quantity, price, total: quantity * price });
  }
  const { subtotal, total } = calculateTotals(updatedItems, Number(prev.discount), Number(prev.tax), Number(prev.shipping));
  return { ...prev, items: updatedItems, subtotal, total };
}

export function handleParsedData(
  dataStr: string,
  receipt: Receipt,
  customers: Customer[],
  products: Product[],
  currencySymbol: string
): ScanResult {
  try {
    const parsed = JSON.parse(dataStr);

    if (parsed.type === "customer" || parsed.customerName || (parsed.name && (parsed.email || parsed.phone || parsed.address))) {
      const name = parsed.customerName || parsed.name || "";
      return {
        receipt: {
          ...receipt,
          customerName: name,
          customerPhone: parsed.customerPhone || parsed.phone || receipt.customerPhone,
          customerEmail: parsed.customerEmail || parsed.email || receipt.customerEmail,
          customerAddress: parsed.customerAddress || parsed.address || receipt.customerAddress,
        },
        message: `Scanned Customer: ${name}`,
      };
    }

    if (parsed.type === "product" || parsed.sku || parsed.price !== undefined) {
      const name = parsed.productName || parsed.name || "Scanned Item";
      const price = Number(parsed.price) || 0;
      const qty = Number(parsed.quantity || parsed.qty) || 1;
      return {
        receipt: upsertItem(receipt, name, qty, price),
        message: `Added item: ${name} (${currencySymbol}${price.toFixed(2)})`,
      };
    }
  } catch (e) {
    // treat as raw text
  }

  const trimmed = dataStr.trim();

  const matchedProduct = products.find(
    (p) => p.sku?.toLowerCase() === trimmed.toLowerCase() || p.name.toLowerCase() === trimmed.toLowerCase()
  );
  if (matchedProduct) {
    return {
      receipt: upsertItem(receipt, matchedProduct.name, 1, matchedProduct.price),
      message: `Found Product: ${matchedProduct.name} (${currencySymbol}${matchedProduct.price.toFixed(2)})`,
    };
  }

  const matchedCustomer = customers.find((c) => c.name.toLowerCase() === trimmed.toLowerCase() || c.customerId === trimmed);
  if (matchedCustomer) {
    return {
      receipt: {
        ...receipt,
        customerId: matchedCustomer.customerId,
        customerName: matchedCustomer.name,
        customerPhone: matchedCustomer.phone,
        customerEmail: matchedCustomer.email,
        customerAddress: matchedCustomer.address,
      },
      message: `Matched Customer: ${matchedCustomer.name}`,
    };
  }

  if (trimmed.includes("@") && trimmed.includes(".")) {
    return { receipt: { ...receipt, customerEmail: trimmed }, message: `Set customer email: ${trimmed}` };
  }

  if (/^\+?[0-9\s\-()]{7,20}$/.test(trimmed)) {
    return { receipt: { ...receipt, customerPhone: trimmed }, message: `Set customer phone: ${trimmed}` };
  }

  return {
    receipt: upsertItem(receipt, trimmed, 1, 0),
    message: `Added custom item: "${trimmed}"`,
  };
}
