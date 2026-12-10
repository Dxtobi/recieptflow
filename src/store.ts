import { create } from "zustand";
import { User, BusinessProfile, Customer, Product, Receipt, DashboardStats } from "./types";
import { generateReceiptNumber } from "./utils";

const API_BASE = import.meta.env.VITE_API_URL || "";

function api(path: string, options?: RequestInit) {
  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
}

interface AppState {
  user: User | null;
  isGuest: boolean;
  businessProfile: BusinessProfile;
  customers: Customer[];
  products: Product[];
  receipts: Receipt[];
  dashboardStats: DashboardStats | null;
  activeReceipt: Receipt;
  isLoading: boolean;
  error: string | null;
  pendingSync: number;

  // Actions
  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  setUser: (user: User) => void;
  setGuestMode: (enabled: boolean) => void;
  updateBusinessProfile: (profile: Partial<BusinessProfile>) => Promise<boolean>;
  
  // Customers Actions
  fetchCustomers: () => Promise<void>;
  addCustomer: (customer: Omit<Customer, "customerId" | "userId">) => Promise<Customer | null>;
  
  // Products Actions
  fetchProducts: () => Promise<void>;
  addProduct: (product: Omit<Product, "productId" | "userId">) => Promise<Product | null>;
  
  // Receipts Actions
  fetchReceipts: () => Promise<void>;
  addReceipt: (receipt: Receipt) => Promise<Receipt | null>;
  updateReceipt: (receiptId: string, receipt: Partial<Receipt>) => Promise<boolean>;
  deleteReceipt: (receiptId: string) => Promise<boolean>;
  fetchDashboardStats: () => Promise<void>;
  
  // Receipt Creation Form States
  setActiveReceipt: (receipt: Receipt) => void;
  resetActiveReceipt: () => void;

  // Offline support: push queued changes made while offline
  syncOutbox: () => Promise<void>;
}

function getUserCurrency(): string {
  // Naira is the default currency; users can change it in Settings.
  return "₦";
}

const defaultBusinessProfile: BusinessProfile = {
  name: "",
  phone: "",
  email: "",
  address: "",
  website: "",
  bankDetails: "",
  signature: "",
  currency: getUserCurrency(),
  logo: "",
  stamp: ""
};

const defaultReceipt = (): Receipt => ({
  receiptNumber: generateReceiptNumber("RF"),
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  customerAddress: "",
  issueDate: new Date().toISOString().split('T')[0],
  dueDate: "",
  items: [{ name: "", quantity: 1, price: 0, total: 0 }],
  subtotal: 0,
  tax: 0,
  discount: 0,
  shipping: 0,
  total: 0,
  paymentMethod: "Cash",
  paymentStatus: "pending",
  notes: "Thank you for your business!",
  templateStyle: defaultTemplateStyle()
});

// Remember the last style the user picked so new receipts (and their
// exports) use it instead of silently reverting to classic.
function defaultTemplateStyle(): Receipt["templateStyle"] {
  try {
    const v = localStorage.getItem("billflow:template");
    return (["classic", "modern", "minimal", "thermal"].includes(v || "") ? (v as Receipt["templateStyle"]) : "classic") as Receipt["templateStyle"];
  } catch {
    return "classic";
  }
}

/* ------------------------------------------------------------------ */
/* Offline support for signed-in users                                 */
/* - Server data is cached per user in localStorage and served when    */
/*   the network is unavailable.                                       */
/* - Mutations that fail with a network error are applied locally and  */
/*   queued in a persistent outbox, then synced on reconnect/relaunch. */
/* ------------------------------------------------------------------ */

type OutboxKind =
  | "createReceipt"
  | "updateReceipt"
  | "deleteReceipt"
  | "createCustomer"
  | "createProduct"
  | "updateProfile";

interface OutboxOp {
  id: string;
  kind: OutboxKind;
  localId?: string; // temp id of a locally-created entity
  targetId?: string; // entity id for update/delete
  payload?: any;
  ts: number;
}

const cacheKey = (uid: string, kind: string) => `rf_cache:${uid}:${kind}`;
const outboxKey = (uid: string) => `rf_outbox:${uid}`;

function readJSON<T>(key: string): T | null {
  try {
    const v = localStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full/blocked: cache is best-effort */
  }
}

function loadOutbox(uid: string): OutboxOp[] {
  return readJSON<OutboxOp[]>(outboxKey(uid)) || [];
}

function saveOutbox(uid: string, ops: OutboxOp[]): void {
  writeJSON(outboxKey(uid), ops);
}

function enqueueOp(uid: string, op: Omit<OutboxOp, "id" | "ts">): number {
  const ops = loadOutbox(uid);
  ops.push({
    ...op,
    id: `${uid}_${Math.random().toString(36).substr(2, 9)}`,
    ts: Date.now(),
  });
  saveOutbox(uid, ops);
  return ops.length;
}

/** fetch() throws TypeError only for network failures (offline/DNS/down). */
function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError;
}

function computeLocalStats(receipts: Receipt[]): DashboardStats {
  const todayStr = new Date().toISOString().split("T")[0];
  const currentMonthStr = new Date().toISOString().slice(0, 7);
  let todaySales = 0;
  let monthlySales = 0;
  let revenue = 0;
  const customerSales: Record<string, number> = {};
  receipts.forEach((r) => {
    const amount = Number(r.total) || 0;
    if (r.paymentStatus === "paid") revenue += amount;
    if (r.issueDate === todayStr) todaySales += amount;
    if (r.issueDate && r.issueDate.startsWith(currentMonthStr)) monthlySales += amount;
    if (r.customerName) customerSales[r.customerName] = (customerSales[r.customerName] || 0) + amount;
  });
  const topCustomers = Object.entries(customerSales)
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 5);
  return { todaySales, monthlySales, receiptCount: receipts.length, revenue, topCustomers };
}

/* Business logo lives ONLY on this device (localStorage). Receipt
   rendering/PNG/PDF generation is fully client-side, so the logo never
   needs to touch the server — this also avoids huge base64 payloads
   failing profile saves. An explicit "" means "no logo on this device"
   and overrides any legacy server-stored logo. */
const LOGO_KEY = "billflow:logo";

function readLocalLogo(): string | null {
  try {
    return localStorage.getItem(LOGO_KEY);
  } catch {
    return null;
  }
}

function writeLocalLogo(value: string): void {
  try {
    localStorage.setItem(LOGO_KEY, value);
  } catch {
    /* storage full/blocked: logo change simply won't persist */
  }
}

function withLocalLogo(profile: BusinessProfile): BusinessProfile {
  const local = readLocalLogo();
  return local === null ? profile : { ...profile, logo: local };
}

let onlineHooked = false;
let syncInProgress = false;

export const useAppStore = create<AppState>((set, get) => ({
  user: null,
  isGuest: false,
  businessProfile: defaultBusinessProfile,
  customers: [],
  products: [],
  receipts: [],
  dashboardStats: null,
  activeReceipt: defaultReceipt(),
  isLoading: false,
  error: null,
  pendingSync: 0,

  init: async () => {
    // Attempt to restore user session from localStorage
    const savedUser = localStorage.getItem("rf_user");
    const savedIsGuest = localStorage.getItem("rf_isGuest");

    if (!onlineHooked && typeof window !== "undefined") {
      onlineHooked = true;
      window.addEventListener("online", () => {
        // Sync queued changes first, then refresh from the server, so a
        // refresh never clobbers not-yet-synced local entities.
        void (async () => {
          await get().syncOutbox();
          await Promise.all([
            get().fetchReceipts(),
            get().fetchCustomers(),
            get().fetchProducts(),
          ]);
          await get().fetchDashboardStats();
        })();
      });
    }

    if (savedUser) {
      const user = JSON.parse(savedUser) as User;
      // Preload last-known server data so the app works instantly offline.
      const cachedReceipts = readJSON<Receipt[]>(cacheKey(user.uid, "receipts"));
      const cachedCustomers = readJSON<Customer[]>(cacheKey(user.uid, "customers"));
      const cachedProducts = readJSON<Product[]>(cacheKey(user.uid, "products"));
      set({
        user,
        isGuest: false,
        businessProfile: withLocalLogo(user.businessProfile),
        ...(cachedReceipts ? { receipts: cachedReceipts } : {}),
        ...(cachedCustomers ? { customers: cachedCustomers } : {}),
        ...(cachedProducts ? { products: cachedProducts } : {}),
        pendingSync: loadOutbox(user.uid).length,
      });
      // Fetch user data (refreshes caches when online; keeps cache offline)
      await get().fetchCustomers();
      await get().fetchProducts();
      await get().fetchReceipts();
      await get().fetchDashboardStats();
      void get().syncOutbox();
    } else if (savedIsGuest === "true") {
      // Guest mode session recovery
      const savedReceipts = localStorage.getItem("rf_guest_receipts");
      const savedProfile = localStorage.getItem("rf_guest_profile");
      const savedCustomers = localStorage.getItem("rf_guest_customers");
      const savedProducts = localStorage.getItem("rf_guest_products");
      set({ 
        isGuest: true,
        receipts: savedReceipts ? JSON.parse(savedReceipts) : [],
        customers: savedCustomers ? JSON.parse(savedCustomers) : [],
        products: savedProducts ? JSON.parse(savedProducts) : [],
        businessProfile: savedProfile ? withLocalLogo(JSON.parse(savedProfile)) : { ...defaultBusinessProfile, name: "My Business", logo: readLocalLogo() ?? "" }
      });
      await get().fetchDashboardStats();
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Login failed");
      }
      const user = await res.json() as User;
      set({ user, isGuest: false, businessProfile: withLocalLogo(user.businessProfile), isLoading: false });
      localStorage.setItem("rf_user", JSON.stringify(user));
      localStorage.removeItem("rf_isGuest");

      // Fetch user data
      await get().fetchCustomers();
      await get().fetchProducts();
      await get().fetchReceipts();
      await get().fetchDashboardStats();
      void get().syncOutbox();
      return true;
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
      return false;
    }
  },

  register: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api("/api/auth/register", {
        method: "POST",
        body: JSON.stringify({ email, password })
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Registration failed");
      }
      const user = await res.json() as User;
      set({ user, isGuest: false, businessProfile: withLocalLogo(user.businessProfile), isLoading: false });
      localStorage.setItem("rf_user", JSON.stringify(user));
      localStorage.removeItem("rf_isGuest");
      return true;
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
      return false;
    }
  },

  logout: () => {
    set({ 
      user: null, 
      isGuest: false, 
      businessProfile: defaultBusinessProfile, 
      customers: [], 
      products: [], 
      receipts: [],
      dashboardStats: null,
      activeReceipt: defaultReceipt()
    });
    localStorage.removeItem("rf_user");
    localStorage.removeItem("rf_isGuest");
    localStorage.removeItem("rf_guest_receipts");
  },

  setUser: (user) => {
    set({ user, isGuest: false, businessProfile: withLocalLogo(user.businessProfile) });
    localStorage.setItem("rf_user", JSON.stringify(user));
    localStorage.removeItem("rf_isGuest");
  },

  setGuestMode: (enabled) => {
    if (enabled) {
      const savedProfile = localStorage.getItem("rf_guest_profile");
      const savedReceipts = localStorage.getItem("rf_guest_receipts");
      const savedCustomers = localStorage.getItem("rf_guest_customers");
      const savedProducts = localStorage.getItem("rf_guest_products");
      set({ 
        isGuest: true, 
        user: null, 
        businessProfile: savedProfile ? withLocalLogo(JSON.parse(savedProfile)) : { ...defaultBusinessProfile, name: "My Business", logo: readLocalLogo() ?? "" },
        receipts: savedReceipts ? JSON.parse(savedReceipts) : [],
        customers: savedCustomers ? JSON.parse(savedCustomers) : [],
        products: savedProducts ? JSON.parse(savedProducts) : []
      });
      localStorage.setItem("rf_isGuest", "true");
      localStorage.removeItem("rf_user");
      get().fetchDashboardStats();
    } else {
      set({ isGuest: false });
      localStorage.removeItem("rf_isGuest");
    }
  },

  updateBusinessProfile: async (profile) => {
    const { user, isGuest, businessProfile } = get();
    const updatedProfile = { ...businessProfile, ...profile };

    // The logo never leaves this device: persist it locally and always
    // send an empty logo to the server (also clears any legacy copy).
    const hasLogoField = "logo" in profile;
    if (hasLogoField) writeLocalLogo(profile.logo || "");
    const effectiveProfile = hasLogoField
      ? { ...updatedProfile, logo: profile.logo || "" }
      : withLocalLogo(updatedProfile);
    const serverProfile = { ...effectiveProfile, logo: "" };

    if (isGuest) {
      set({ businessProfile: effectiveProfile });
      localStorage.setItem("rf_guest_profile", JSON.stringify(serverProfile));
      return true;
    }

    if (!user) return false;
    set({ isLoading: true });
    try {
      const res = await api("/api/business/profile", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, businessProfile: serverProfile })
      });
      if (!res.ok) throw new Error("Failed to update business profile");

      const finalProfile = withLocalLogo(serverProfile);
      const updatedUser = { ...user, businessProfile: finalProfile };
      set({ user: updatedUser, businessProfile: finalProfile, isLoading: false });
      localStorage.setItem("rf_user", JSON.stringify({ ...user, businessProfile: serverProfile }));
      return true;
    } catch (err: any) {
      if (isNetworkError(err)) {
        // Offline: apply locally and sync when back online.
        const finalProfile = withLocalLogo(serverProfile);
        const updatedUser = { ...user, businessProfile: finalProfile };
        set({ user: updatedUser, businessProfile: finalProfile, isLoading: false });
        localStorage.setItem("rf_user", JSON.stringify({ ...user, businessProfile: serverProfile }));
        const pending = enqueueOp(user.uid, { kind: "updateProfile", payload: serverProfile });
        set({ pendingSync: pending });
        return true;
      }
      set({ error: err.message, isLoading: false });
      return false;
    }
  },

  fetchCustomers: async () => {
    const { user, isGuest } = get();
    if (isGuest || !user) return;
    try {
      const res = await api(`/api/customers?userId=${user.uid}`);
      if (res.ok) {
        const customers = await res.json();
        set({ customers });
        writeJSON(cacheKey(user.uid, "customers"), customers);
      } else {
        const cached = readJSON<Customer[]>(cacheKey(user.uid, "customers"));
        if (cached) set({ customers: cached });
      }
    } catch (e) {
      // Offline: serve the last-known list.
      const cached = readJSON<Customer[]>(cacheKey(user.uid, "customers"));
      if (cached) set({ customers: cached });
      else console.error("Error fetching customers", e);
    }
  },

  addCustomer: async (customer) => {
    const { user, isGuest, customers } = get();
    if (isGuest) {
      const newCustomer: Customer = {
        customerId: "cust_" + Math.random().toString(36).substr(2, 9),
        userId: "guest",
        ...customer
      };
      const updated = [...customers, newCustomer];
      set({ customers: updated });
      localStorage.setItem("rf_guest_customers", JSON.stringify(updated));
      return newCustomer;
    }
    if (!user) return null;
    try {
      const res = await api("/api/customers", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, ...customer })
      });
      if (res.ok) {
        const newCustomer = await res.json();
        const updated = [...get().customers, newCustomer];
        set({ customers: updated });
        writeJSON(cacheKey(user.uid, "customers"), updated);
        return newCustomer;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const local: Customer = {
          customerId: "local_" + Math.random().toString(36).substr(2, 9),
          userId: user.uid,
          ...customer,
        };
        const updated = [...get().customers, local];
        set({ customers: updated });
        writeJSON(cacheKey(user.uid, "customers"), updated);
        const pending = enqueueOp(user.uid, { kind: "createCustomer", localId: local.customerId, payload: customer });
        set({ pendingSync: pending });
        return local;
      }
      console.error("Error adding customer", e);
    }
    return null;
  },

  fetchProducts: async () => {
    const { user, isGuest } = get();
    if (isGuest || !user) return;
    try {
      const res = await api(`/api/products?userId=${user.uid}`);
      if (res.ok) {
        const products = await res.json();
        set({ products });
        writeJSON(cacheKey(user.uid, "products"), products);
      } else {
        const cached = readJSON<Product[]>(cacheKey(user.uid, "products"));
        if (cached) set({ products: cached });
      }
    } catch (e) {
      const cached = readJSON<Product[]>(cacheKey(user.uid, "products"));
      if (cached) set({ products: cached });
      else console.error("Error fetching products", e);
    }
  },

  addProduct: async (product) => {
    const { user, isGuest, products } = get();
    if (isGuest) {
      const newProduct: Product = {
        productId: "prod_" + Math.random().toString(36).substr(2, 9),
        userId: "guest",
        ...product
      };
      const updated = [...products, newProduct];
      set({ products: updated });
      localStorage.setItem("rf_guest_products", JSON.stringify(updated));
      return newProduct;
    }
    if (!user) return null;
    try {
      const res = await api("/api/products", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, ...product })
      });
      if (res.ok) {
        const newProduct = await res.json();
        const updated = [...get().products, newProduct];
        set({ products: updated });
        writeJSON(cacheKey(user.uid, "products"), updated);
        return newProduct;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const local: Product = {
          productId: "local_" + Math.random().toString(36).substr(2, 9),
          userId: user.uid,
          ...product,
        };
        const updated = [...get().products, local];
        set({ products: updated });
        writeJSON(cacheKey(user.uid, "products"), updated);
        const pending = enqueueOp(user.uid, { kind: "createProduct", localId: local.productId, payload: product });
        set({ pendingSync: pending });
        return local;
      }
      console.error("Error adding product", e);
    }
    return null;
  },

  fetchReceipts: async () => {
    const { user, isGuest } = get();
    if (isGuest || !user) return;
    try {
      const res = await api(`/api/receipts?userId=${user.uid}`);
      if (res.ok) {
        const receipts = await res.json();
        set({ receipts });
        writeJSON(cacheKey(user.uid, "receipts"), receipts);
      } else {
        const cached = readJSON<Receipt[]>(cacheKey(user.uid, "receipts"));
        if (cached) set({ receipts: cached });
      }
    } catch (e) {
      const cached = readJSON<Receipt[]>(cacheKey(user.uid, "receipts"));
      if (cached) set({ receipts: cached });
      else console.error("Error fetching receipts", e);
    }
  },

  addReceipt: async (receipt) => {
    const { user, isGuest, receipts } = get();
    if (isGuest) {
      const newReceipt: Receipt = {
        ...receipt,
        receiptId: "rec_" + Math.random().toString(36).substr(2, 9),
        userId: "guest",
        createdAt: new Date().toISOString()
      };
      const updated = [newReceipt, ...receipts];
      set({ receipts: updated });
      localStorage.setItem("rf_guest_receipts", JSON.stringify(updated));
      await get().fetchDashboardStats();
      return newReceipt;
    }
    if (!user) return null;
    try {
      const res = await api("/api/receipts", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, ...receipt })
      });
      if (res.ok) {
        const newReceipt = await res.json();
        const updated = [newReceipt, ...get().receipts];
        set({ receipts: updated });
        writeJSON(cacheKey(user.uid, "receipts"), updated);
        await get().fetchDashboardStats();
        return newReceipt;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const { receiptId: _drop, ...payload } = receipt;
        const local: Receipt = {
          ...receipt,
          receiptId: "local_" + Math.random().toString(36).substr(2, 9),
          userId: user.uid,
          createdAt: new Date().toISOString(),
        };
        const updated = [local, ...get().receipts];
        set({ receipts: updated });
        writeJSON(cacheKey(user.uid, "receipts"), updated);
        const pending = enqueueOp(user.uid, { kind: "createReceipt", localId: local.receiptId, payload });
        set({ pendingSync: pending });
        await get().fetchDashboardStats();
        return local;
      }
      console.error("Error adding receipt", e);
    }
    return null;
  },

  updateReceipt: async (receiptId, receipt) => {
    const { user, isGuest, receipts } = get();
    if (isGuest) {
      const updated = receipts.map((r) => 
        r.receiptId === receiptId ? { ...r, ...receipt } : r
      );
      set({ receipts: updated });
      localStorage.setItem("rf_guest_receipts", JSON.stringify(updated));
      await get().fetchDashboardStats();
      return true;
    }
    if (!user) return false;
    try {
      const res = await api(`/api/receipts/${receiptId}`, {
        method: "PUT",
        body: JSON.stringify({ userId: user.uid, ...receipt })
      });
      if (res.ok) {
        const updatedReceipt = await res.json();
        const updated = get().receipts.map((r) => r.receiptId === receiptId ? updatedReceipt : r);
        set({ receipts: updated });
        writeJSON(cacheKey(user.uid, "receipts"), updated);
        await get().fetchDashboardStats();
        return true;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const updated = get().receipts.map((r) => (r.receiptId === receiptId ? { ...r, ...receipt } : r));
        set({ receipts: updated });
        writeJSON(cacheKey(user.uid, "receipts"), updated);
        const pending = enqueueOp(user.uid, { kind: "updateReceipt", targetId: receiptId, payload: receipt });
        set({ pendingSync: pending });
        await get().fetchDashboardStats();
        return true;
      }
      console.error("Error updating receipt", e);
    }
    return false;
  },

  deleteReceipt: async (receiptId) => {
    const { user, isGuest, receipts } = get();
    if (isGuest) {
      const updated = receipts.filter((r) => r.receiptId !== receiptId);
      set({ receipts: updated });
      localStorage.setItem("rf_guest_receipts", JSON.stringify(updated));
      await get().fetchDashboardStats();
      return true;
    }
    if (!user) return false;
    try {
      const res = await api(`/api/receipts/${receiptId}?userId=${user.uid}`, {
        method: "DELETE"
      });
      if (res.ok) {
        const updated = get().receipts.filter((r) => r.receiptId !== receiptId);
        set({ receipts: updated });
        writeJSON(cacheKey(user.uid, "receipts"), updated);
        await get().fetchDashboardStats();
        return true;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const updated = get().receipts.filter((r) => r.receiptId !== receiptId);
        set({ receipts: updated });
        writeJSON(cacheKey(user.uid, "receipts"), updated);
        if (receiptId.startsWith("local_")) {
          // Never reached the server: drop its queued ops instead of queueing a delete.
          const remaining = loadOutbox(user.uid).filter(
            (op) => op.localId !== receiptId && op.targetId !== receiptId
          );
          saveOutbox(user.uid, remaining);
          set({ pendingSync: remaining.length });
        } else {
          const pending = enqueueOp(user.uid, { kind: "deleteReceipt", targetId: receiptId });
          set({ pendingSync: pending });
        }
        await get().fetchDashboardStats();
        return true;
      }
      console.error("Error deleting receipt", e);
    }
    return false;
  },

  fetchDashboardStats: async () => {
    const { user, isGuest } = get();
    if (isGuest) {
      set({ dashboardStats: computeLocalStats(get().receipts) });
      return;
    }
    if (!user) return;
    try {
      const res = await api(`/api/dashboard?userId=${user.uid}`);
      if (res.ok) {
        const dashboardStats = await res.json();
        set({ dashboardStats });
      } else {
        set({ dashboardStats: computeLocalStats(get().receipts) });
      }
    } catch (e) {
      // Offline: statistics computed from the locally cached receipts.
      set({ dashboardStats: computeLocalStats(get().receipts) });
    }
  },

  syncOutbox: async () => {
    const { user, isGuest } = get();
    if (!user || isGuest) return;
    if (syncInProgress) return;
    syncInProgress = true;

    try {
    let ops = loadOutbox(user.uid);
    set({ pendingSync: ops.length });

    while (ops.length > 0) {
      const op = ops[0];
      try {
        if (op.kind === "createReceipt") {
          const res = await api("/api/receipts", {
            method: "POST",
            body: JSON.stringify({ userId: user.uid, ...op.payload }),
          });
          if (!res.ok) break;
          const created = (await res.json()) as Receipt;
          const serverId = created.receiptId;
          const current = get().receipts;
          const updated = current.some((r) => r.receiptId === op.localId)
            ? current.map((r) => (r.receiptId === op.localId ? created : r))
            : [created, ...current];
          set({ receipts: updated });
          writeJSON(cacheKey(user.uid, "receipts"), updated);
          ops = ops.slice(1).map((o) => ({ ...o, targetId: o.targetId === op.localId ? serverId : o.targetId }));
        } else if (op.kind === "createCustomer") {
          const res = await api("/api/customers", {
            method: "POST",
            body: JSON.stringify({ userId: user.uid, ...op.payload }),
          });
          if (!res.ok) break;
          const created = (await res.json()) as Customer;
          const currentC = get().customers;
          const updated = currentC.some((c) => c.customerId === op.localId)
            ? currentC.map((c) => (c.customerId === op.localId ? created : c))
            : [...currentC, created];
          set({ customers: updated });
          writeJSON(cacheKey(user.uid, "customers"), updated);
          ops = ops.slice(1).map((o) => ({ ...o, targetId: o.targetId === op.localId ? created.customerId : o.targetId }));
        } else if (op.kind === "createProduct") {
          const res = await api("/api/products", {
            method: "POST",
            body: JSON.stringify({ userId: user.uid, ...op.payload }),
          });
          if (!res.ok) break;
          const created = (await res.json()) as Product;
          const currentP = get().products;
          const updated = currentP.some((p) => p.productId === op.localId)
            ? currentP.map((p) => (p.productId === op.localId ? created : p))
            : [...currentP, created];
          set({ products: updated });
          writeJSON(cacheKey(user.uid, "products"), updated);
          ops = ops.slice(1);
        } else if (op.kind === "updateReceipt") {
          const res = await api(`/api/receipts/${op.targetId}`, {
            method: "PUT",
            body: JSON.stringify({ userId: user.uid, ...op.payload }),
          });
          if (!res.ok) break;
          ops = ops.slice(1);
        } else if (op.kind === "deleteReceipt") {
          const res = await api(`/api/receipts/${op.targetId}?userId=${user.uid}`, { method: "DELETE" });
          if (!res.ok) break;
          ops = ops.slice(1);
        } else if (op.kind === "updateProfile") {
          const res = await api("/api/business/profile", {
            method: "POST",
            body: JSON.stringify({ userId: user.uid, businessProfile: op.payload }),
          });
          if (!res.ok) break;
          ops = ops.slice(1);
        } else {
          ops = ops.slice(1);
        }
        saveOutbox(user.uid, ops);
        set({ pendingSync: ops.length });
      } catch (e) {
        // Still offline (or server unreachable): keep the queue for next time.
        break;
      }
    }

    set({ pendingSync: ops.length });
    if (ops.length === 0) {
      // Reconcile with the server so remapped entities match exactly.
      await Promise.all([get().fetchReceipts(), get().fetchCustomers(), get().fetchProducts()]);
      await get().fetchDashboardStats();
    }
    } finally {
      syncInProgress = false;
    }
  },

  setActiveReceipt: (receipt) => set({ activeReceipt: receipt }),
  resetActiveReceipt: () => set({ activeReceipt: defaultReceipt() })
}));
