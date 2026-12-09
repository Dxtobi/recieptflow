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

  init: async () => {
    try {
      const [savedUser, savedIsGuest] = await Promise.all([
        AsyncStorage.getItem(KEYS.user),
        AsyncStorage.getItem(KEYS.isGuest),
      ]);

      if (savedUser) {
        const user = JSON.parse(savedUser) as User;
        set({ user, isGuest: false, businessProfile: user.businessProfile });
        await Promise.all([
          get().fetchCustomers(),
          get().fetchProducts(),
          get().fetchReceipts(),
          get().fetchDashboardStats(),
        ]);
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
      }
    } catch (e) {
      console.error("Error fetching customers", e);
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
        set({ customers: [...customers, newCustomer] });
        return newCustomer;
      }
    } catch (e) {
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
      }
    } catch (e) {
      console.error("Error fetching products", e);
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
        set({ products: [...products, newProduct] });
        return newProduct;
      }
    } catch (e) {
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
      }
    } catch (e) {
      console.error("Error fetching receipts", e);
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
        set({ receipts: [newReceipt, ...receipts] });
        await get().fetchDashboardStats();
        return newReceipt;
      }
    } catch (e) {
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
        set({
          receipts: receipts.map((r) => (r.receiptId === receiptId ? updatedReceipt : r)),
        });
        await get().fetchDashboardStats();
        return true;
      }
    } catch (e) {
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
        set({ receipts: receipts.filter((r) => r.receiptId !== receiptId) });
        await get().fetchDashboardStats();
        return true;
      }
    } catch (e) {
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
      }
    } catch (e) {
      console.error("Error fetching dashboard statistics", e);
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
