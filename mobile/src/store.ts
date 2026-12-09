import { create } from "zustand";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { User, BusinessProfile, Customer, Product, Receipt, DashboardStats } from "./types";
import { generateReceiptNumber, todayStr, computeGuestStats } from "./utils";

export const API_BASE = process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";

async function api(path: string, options?: RequestInit) {
  return fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...options?.headers },
  });
}

const KEYS = {
  user: "rf_user",
  isGuest: "rf_isGuest",
  guestReceipts: "rf_guest_receipts",
  guestProfile: "rf_guest_profile",
  guestCustomers: "rf_guest_customers",
  guestProducts: "rf_guest_products",
  theme: "receiptflow-theme",
  onboarding: "receiptflow-onboarding:v1",
};

/* Offline support for signed-in users: per-user cache + persistent outbox. */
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
  localId?: string;
  targetId?: string;
  payload?: any;
  ts: number;
}

const cacheKey = (uid: string, kind: string) => `rf_cache:${uid}:${kind}`;
const outboxKey = (uid: string) => `rf_outbox:${uid}`;

async function readJSON<T>(key: string): Promise<T | null> {
  try {
    const v = await AsyncStorage.getItem(key);
    return v ? (JSON.parse(v) as T) : null;
  } catch {
    return null;
  }
}

async function writeJSON(key: string, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* best-effort */
  }
}

async function loadOutbox(uid: string): Promise<OutboxOp[]> {
  return (await readJSON<OutboxOp[]>(outboxKey(uid))) || [];
}

async function saveOutbox(uid: string, ops: OutboxOp[]): Promise<void> {
  await writeJSON(outboxKey(uid), ops);
}

async function enqueueOp(uid: string, op: Omit<OutboxOp, "id" | "ts">): Promise<number> {
  const ops = await loadOutbox(uid);
  ops.push({ ...op, id: `${uid}_${Math.random().toString(36).substr(2, 9)}`, ts: Date.now() });
  await saveOutbox(uid, ops);
  return ops.length;
}

function isNetworkError(err: unknown): boolean {
  return err instanceof TypeError;
}

let syncInProgress = false;

function getDefaultCurrency(): string {
  // Use locale to pick a sensible default currency symbol
  try {
    const region = (Intl.DateTimeFormat().resolvedOptions().timeZone || "").toUpperCase();
    if (region.includes("LAGOS") || region.includes("AFRICA/LAGOS")) return "₦";
    return "$";
  } catch {
    return "$";
  }
}

export const defaultBusinessProfile: BusinessProfile = {
  name: "",
  phone: "",
  email: "",
  address: "",
  website: "",
  bankDetails: "",
  signature: "",
  currency: getDefaultCurrency(),
  logo: "",
  stamp: "",
};

export const defaultReceipt = (): Receipt => ({
  receiptNumber: generateReceiptNumber("RF"),
  customerName: "",
  customerPhone: "",
  customerEmail: "",
  customerAddress: "",
  issueDate: todayStr(),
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
  templateStyle: "classic",
});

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

  init: () => Promise<void>;
  login: (email: string, password: string) => Promise<boolean>;
  register: (email: string, password: string) => Promise<boolean>;
  logout: () => void;
  setUser: (user: User) => void;
  setGuestMode: (enabled: boolean) => void;
  updateBusinessProfile: (profile: Partial<BusinessProfile>) => Promise<boolean>;

  fetchCustomers: () => Promise<void>;
  addCustomer: (customer: Omit<Customer, "customerId" | "userId">) => Promise<Customer | null>;

  fetchProducts: () => Promise<void>;
  addProduct: (product: Omit<Product, "productId" | "userId">) => Promise<Product | null>;

  fetchReceipts: () => Promise<void>;
  addReceipt: (receipt: Receipt) => Promise<Receipt | null>;
  updateReceipt: (receiptId: string, receipt: Partial<Receipt>) => Promise<boolean>;
  deleteReceipt: (receiptId: string) => Promise<boolean>;
  fetchDashboardStats: () => Promise<void>;

  setActiveReceipt: (receipt: Receipt) => void;
  resetActiveReceipt: () => void;

  syncOutbox: () => Promise<void>;
}

function uid(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).substr(2, 9)}`;
}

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
    try {
      const [savedUser, savedIsGuest] = await Promise.all([
        AsyncStorage.getItem(KEYS.user),
        AsyncStorage.getItem(KEYS.isGuest),
      ]);

      if (savedUser) {
        const user = JSON.parse(savedUser) as User;
        const [cachedReceipts, cachedCustomers, cachedProducts, pending] = await Promise.all([
          readJSON<Receipt[]>(cacheKey(user.uid, "receipts")),
          readJSON<Customer[]>(cacheKey(user.uid, "customers")),
          readJSON<Product[]>(cacheKey(user.uid, "products")),
          loadOutbox(user.uid),
        ]);
        set({
          user,
          isGuest: false,
          businessProfile: user.businessProfile,
          ...(cachedReceipts ? { receipts: cachedReceipts } : {}),
          ...(cachedCustomers ? { customers: cachedCustomers } : {}),
          ...(cachedProducts ? { products: cachedProducts } : {}),
          pendingSync: pending.length,
        });
        await Promise.all([
          get().fetchCustomers(),
          get().fetchProducts(),
          get().fetchReceipts(),
          get().fetchDashboardStats(),
        ]);
        await get().syncOutbox();
      } else if (savedIsGuest === "true") {
        const [savedReceipts, savedProfile, savedCustomers, savedProducts] = await Promise.all([
          AsyncStorage.getItem(KEYS.guestReceipts),
          AsyncStorage.getItem(KEYS.guestProfile),
          AsyncStorage.getItem(KEYS.guestCustomers),
          AsyncStorage.getItem(KEYS.guestProducts),
        ]);
        set({
          isGuest: true,
          receipts: savedReceipts ? JSON.parse(savedReceipts) : [],
          customers: savedCustomers ? JSON.parse(savedCustomers) : [],
          products: savedProducts ? JSON.parse(savedProducts) : [],
          businessProfile: savedProfile
            ? JSON.parse(savedProfile)
            : { ...defaultBusinessProfile, name: "My Business" },
        });
        await get().fetchDashboardStats();
      }
    } catch (err) {
      console.error("Store init failed", err);
    }
  },

  login: async (email, password) => {
    set({ isLoading: true, error: null });
    try {
      const res = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Login failed");
      }
      const user = (await res.json()) as User;
      set({ user, isGuest: false, businessProfile: user.businessProfile, isLoading: false });
      await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
      await AsyncStorage.removeItem(KEYS.isGuest);

      await Promise.all([
        get().fetchCustomers(),
        get().fetchProducts(),
        get().fetchReceipts(),
        get().fetchDashboardStats(),
      ]);
      await get().syncOutbox();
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
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Registration failed");
      }
      const user = (await res.json()) as User;
      set({ user, isGuest: false, businessProfile: user.businessProfile, isLoading: false });
      await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
      await AsyncStorage.removeItem(KEYS.isGuest);
      return true;
    } catch (err: any) {
      set({ error: err.message, isLoading: false });
      return false;
    }
  },

  logout: async () => {
    set({
      user: null,
      isGuest: false,
      businessProfile: defaultBusinessProfile,
      customers: [],
      products: [],
      receipts: [],
      dashboardStats: null,
      activeReceipt: defaultReceipt(),
    });
    await Promise.all([
      AsyncStorage.removeItem(KEYS.user),
      AsyncStorage.removeItem(KEYS.isGuest),
      AsyncStorage.removeItem(KEYS.guestReceipts),
    ]);
  },

  setUser: async (user) => {
    set({ user, isGuest: false, businessProfile: user.businessProfile });
    await AsyncStorage.setItem(KEYS.user, JSON.stringify(user));
    await AsyncStorage.removeItem(KEYS.isGuest);
  },

  setGuestMode: async (enabled) => {
    if (enabled) {
      const [savedProfile, savedReceipts, savedCustomers, savedProducts] = await Promise.all([
        AsyncStorage.getItem(KEYS.guestProfile),
        AsyncStorage.getItem(KEYS.guestReceipts),
        AsyncStorage.getItem(KEYS.guestCustomers),
        AsyncStorage.getItem(KEYS.guestProducts),
      ]);
      set({
        isGuest: true,
        user: null,
        businessProfile: savedProfile
          ? JSON.parse(savedProfile)
          : { ...defaultBusinessProfile, name: "My Business" },
        receipts: savedReceipts ? JSON.parse(savedReceipts) : [],
        customers: savedCustomers ? JSON.parse(savedCustomers) : [],
        products: savedProducts ? JSON.parse(savedProducts) : [],
      });
      await AsyncStorage.setItem(KEYS.isGuest, "true");
      await AsyncStorage.removeItem(KEYS.user);
      await get().fetchDashboardStats();
    } else {
      set({ isGuest: false });
      await AsyncStorage.removeItem(KEYS.isGuest);
    }
  },

  updateBusinessProfile: async (profile) => {
    const { user, isGuest, businessProfile } = get();
    const updatedProfile = { ...businessProfile, ...profile };

    if (isGuest) {
      set({ businessProfile: updatedProfile });
      await AsyncStorage.setItem(KEYS.guestProfile, JSON.stringify(updatedProfile));
      return true;
    }

    if (!user) return false;
    set({ isLoading: true });
    try {
      const res = await api("/api/business/profile", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, businessProfile: updatedProfile }),
      });
      if (!res.ok) throw new Error("Failed to update business profile");

      const updatedUser = { ...user, businessProfile: updatedProfile };
      set({ user: updatedUser, businessProfile: updatedProfile, isLoading: false });
      await AsyncStorage.setItem(KEYS.user, JSON.stringify(updatedUser));
      return true;
    } catch (err: any) {
      if (isNetworkError(err)) {
        const updatedUser = { ...user, businessProfile: updatedProfile };
        set({ user: updatedUser, businessProfile: updatedProfile, isLoading: false });
        await AsyncStorage.setItem(KEYS.user, JSON.stringify(updatedUser));
        const pending = await enqueueOp(user.uid, { kind: "updateProfile", payload: updatedProfile });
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
        await writeJSON(cacheKey(user.uid, "customers"), customers);
      } else {
        const cached = await readJSON<Customer[]>(cacheKey(user.uid, "customers"));
        if (cached) set({ customers: cached });
      }
    } catch (e) {
      const cached = await readJSON<Customer[]>(cacheKey(user.uid, "customers"));
      if (cached) set({ customers: cached });
      else console.error("Error fetching customers", e);
    }
  },

  addCustomer: async (customer) => {
    const { user, isGuest, customers } = get();
    if (isGuest) {
      const newCustomer: Customer = {
        customerId: uid("cust"),
        userId: "guest",
        ...customer,
      };
      const updated = [...customers, newCustomer];
      set({ customers: updated });
      await AsyncStorage.setItem(KEYS.guestCustomers, JSON.stringify(updated));
      return newCustomer;
    }
    if (!user) return null;
    try {
      const res = await api("/api/customers", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, ...customer }),
      });
      if (res.ok) {
        const newCustomer = await res.json();
        const updated = [...get().customers, newCustomer];
        set({ customers: updated });
        await writeJSON(cacheKey(user.uid, "customers"), updated);
        return newCustomer;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const local: Customer = { customerId: `local_${uid("cust")}`, userId: user.uid, ...customer };
        const updated = [...get().customers, local];
        set({ customers: updated });
        await writeJSON(cacheKey(user.uid, "customers"), updated);
        const pending = await enqueueOp(user.uid, { kind: "createCustomer", localId: local.customerId, payload: customer });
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
        await writeJSON(cacheKey(user.uid, "products"), products);
      } else {
        const cached = await readJSON<Product[]>(cacheKey(user.uid, "products"));
        if (cached) set({ products: cached });
      }
    } catch (e) {
      const cached = await readJSON<Product[]>(cacheKey(user.uid, "products"));
      if (cached) set({ products: cached });
      else console.error("Error fetching products", e);
    }
  },

  addProduct: async (product) => {
    const { user, isGuest, products } = get();
    if (isGuest) {
      const newProduct: Product = {
        productId: uid("prod"),
        userId: "guest",
        ...product,
      };
      const updated = [...products, newProduct];
      set({ products: updated });
      await AsyncStorage.setItem(KEYS.guestProducts, JSON.stringify(updated));
      return newProduct;
    }
    if (!user) return null;
    try {
      const res = await api("/api/products", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, ...product }),
      });
      if (res.ok) {
        const newProduct = await res.json();
        const updated = [...get().products, newProduct];
        set({ products: updated });
        await writeJSON(cacheKey(user.uid, "products"), updated);
        return newProduct;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const local: Product = { productId: `local_${uid("prod")}`, userId: user.uid, ...product };
        const updated = [...get().products, local];
        set({ products: updated });
        await writeJSON(cacheKey(user.uid, "products"), updated);
        const pending = await enqueueOp(user.uid, { kind: "createProduct", localId: local.productId, payload: product });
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
        await writeJSON(cacheKey(user.uid, "receipts"), receipts);
      } else {
        const cached = await readJSON<Receipt[]>(cacheKey(user.uid, "receipts"));
        if (cached) set({ receipts: cached });
      }
    } catch (e) {
      const cached = await readJSON<Receipt[]>(cacheKey(user.uid, "receipts"));
      if (cached) set({ receipts: cached });
      else console.error("Error fetching receipts", e);
    }
  },

  addReceipt: async (receipt) => {
    const { user, isGuest, receipts } = get();
    if (isGuest) {
      const newReceipt: Receipt = {
        ...receipt,
        receiptId: uid("rec"),
        userId: "guest",
        createdAt: new Date().toISOString(),
      };
      const updated = [newReceipt, ...receipts];
      set({ receipts: updated });
      await AsyncStorage.setItem(KEYS.guestReceipts, JSON.stringify(updated));
      await get().fetchDashboardStats();
      return newReceipt;
    }
    if (!user) return null;
    try {
      const res = await api("/api/receipts", {
        method: "POST",
        body: JSON.stringify({ userId: user.uid, ...receipt }),
      });
      if (res.ok) {
        const newReceipt = await res.json();
        const updated = [newReceipt, ...get().receipts];
        set({ receipts: updated });
        await writeJSON(cacheKey(user.uid, "receipts"), updated);
        await get().fetchDashboardStats();
        return newReceipt;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const { receiptId: _drop, ...payload } = receipt;
        const local: Receipt = {
          ...receipt,
          receiptId: `local_${uid("rec")}`,
          userId: user.uid,
          createdAt: new Date().toISOString(),
        };
        const updated = [local, ...get().receipts];
        set({ receipts: updated });
        await writeJSON(cacheKey(user.uid, "receipts"), updated);
        const pending = await enqueueOp(user.uid, { kind: "createReceipt", localId: local.receiptId, payload });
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
      const updated = receipts.map((r) => (r.receiptId === receiptId ? { ...r, ...receipt } : r));
      set({ receipts: updated });
      await AsyncStorage.setItem(KEYS.guestReceipts, JSON.stringify(updated));
      await get().fetchDashboardStats();
      return true;
    }
    if (!user) return false;
    try {
      const res = await api(`/api/receipts/${receiptId}`, {
        method: "PUT",
        body: JSON.stringify({ userId: user.uid, ...receipt }),
      });
      if (res.ok) {
        const updatedReceipt = await res.json();
        const updated = get().receipts.map((r) => (r.receiptId === receiptId ? updatedReceipt : r));
        set({ receipts: updated });
        await writeJSON(cacheKey(user.uid, "receipts"), updated);
        await get().fetchDashboardStats();
        return true;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const updated = get().receipts.map((r) => (r.receiptId === receiptId ? { ...r, ...receipt } : r));
        set({ receipts: updated });
        await writeJSON(cacheKey(user.uid, "receipts"), updated);
        const pending = await enqueueOp(user.uid, { kind: "updateReceipt", targetId: receiptId, payload: receipt });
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
      await AsyncStorage.setItem(KEYS.guestReceipts, JSON.stringify(updated));
      await get().fetchDashboardStats();
      return true;
    }
    if (!user) return false;
    try {
      const res = await api(`/api/receipts/${receiptId}?userId=${user.uid}`, {
        method: "DELETE",
      });
      if (res.ok) {
        const updated = get().receipts.filter((r) => r.receiptId !== receiptId);
        set({ receipts: updated });
        await writeJSON(cacheKey(user.uid, "receipts"), updated);
        await get().fetchDashboardStats();
        return true;
      }
    } catch (e) {
      if (isNetworkError(e)) {
        const updated = get().receipts.filter((r) => r.receiptId !== receiptId);
        set({ receipts: updated });
        await writeJSON(cacheKey(user.uid, "receipts"), updated);
        if (receiptId.startsWith("local_")) {
          const ops = await loadOutbox(user.uid);
          const remaining = ops.filter((op) => op.localId !== receiptId && op.targetId !== receiptId);
          await saveOutbox(user.uid, remaining);
          set({ pendingSync: remaining.length });
        } else {
          const pending = await enqueueOp(user.uid, { kind: "deleteReceipt", targetId: receiptId });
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
      set({ dashboardStats: computeGuestStats(get().receipts) });
      return;
    }
    if (!user) return;
    try {
      const res = await api(`/api/dashboard?userId=${user.uid}`);
      if (res.ok) {
        const dashboardStats = await res.json();
        set({ dashboardStats });
      } else {
        set({ dashboardStats: computeGuestStats(get().receipts) });
      }
    } catch (e) {
      set({ dashboardStats: computeGuestStats(get().receipts) });
    }
  },

  syncOutbox: async () => {
    const { user, isGuest } = get();
    if (!user || isGuest) return;
    if (syncInProgress) return;
    syncInProgress = true;

    try {
    let ops = await loadOutbox(user.uid);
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
          await writeJSON(cacheKey(user.uid, "receipts"), updated);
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
          await writeJSON(cacheKey(user.uid, "customers"), updated);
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
          await writeJSON(cacheKey(user.uid, "products"), updated);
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
        await saveOutbox(user.uid, ops);
        set({ pendingSync: ops.length });
      } catch (e) {
        break;
      }
    }

    set({ pendingSync: ops.length });
    if (ops.length === 0) {
      await Promise.all([get().fetchReceipts(), get().fetchCustomers(), get().fetchProducts()]);
      await get().fetchDashboardStats();
    }
    } finally {
      syncInProgress = false;
    }
  },

  setActiveReceipt: (receipt) => set({ activeReceipt: receipt }),
  resetActiveReceipt: () => set({ activeReceipt: defaultReceipt() }),
}));

export const storageKeys = KEYS;

export async function hasSeenOnboarding(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(KEYS.onboarding)) === "done";
  } catch {
    return false;
  }
}

export async function markOnboardingDone(): Promise<void> {
  try {
    await AsyncStorage.setItem(KEYS.onboarding, "done");
  } catch {
    /* persistence is best-effort */
  }
}

export async function resetOnboarding(): Promise<void> {
  try {
    await AsyncStorage.removeItem(KEYS.onboarding);
  } catch {
    /* persistence is best-effort */
  }
}
