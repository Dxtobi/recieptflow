import { useEffect, useState } from "react";
import "./global.css";
import { StatusBar } from "expo-status-bar";
import { ActivityIndicator, View } from "react-native";
import { NavigationContainer, DefaultTheme, DarkTheme } from "@react-navigation/native";
import * as Linking from "expo-linking";
import { ThemeProvider, useTheme } from "./src/theme";
import RootNavigator from "./src/navigation";
import { navigationRef } from "./src/navRef";
import { API_BASE, useAppStore } from "./src/store";

const linking = {
  prefixes: [Linking.createURL("/"), "receiptflow://"],
  config: {
    screens: {
      Welcome: "",
      Onboarding: "onboarding",
      Auth: "auth",
      Tabs: "tabs",
      Preview: "preview",
      Customers: "customers",
      Products: "products",
      Settings: "settings",
    },
  },
};

async function exchangeGoogleToken(token: string): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/auth/google/token`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    });
    const user = await res.json();
    if (user.uid) {
      await useAppStore.getState().setUser(user);
      return true;
    }
    return false;
  } catch (err) {
    console.error("Token exchange failed", err);
    return false;
  }
}

function AppInner() {
  const { theme } = useTheme();
  const [ready, setReady] = useState(false);
  const [initialRoute, setInitialRoute] = useState<"Welcome" | "Tabs">("Welcome");
  const dark = theme === "dark";

  useEffect(() => {
    (async () => {
      await useAppStore.getState().init();

      // Restore previous session
      const st = useAppStore.getState();
      if (st.user || st.isGuest) {
        setInitialRoute("Tabs");
      }

      // Cold-start deep link (Google OAuth redirect: receiptflow://auth?token=...)
      const initialUrl = await Linking.getInitialURL();
      if (initialUrl) {
        const url = new URL(initialUrl);
        const token = url.searchParams.get("token");
        if (token && (await exchangeGoogleToken(token))) {
          setInitialRoute("Tabs");
        }
      }
      setReady(true);
    })();

    // In-app deep links (AuthSession returns via this callback)
    const sub = Linking.addEventListener("url", ({ url }) => {
      const parsed = new URL(url);
      const token = parsed.searchParams.get("token");
      if (token) {
        exchangeGoogleToken(token).then((ok) => {
          if (ok) {
            navigationRef.current?.reset({ index: 0, routes: [{ name: "Tabs" }] });
          }
        });
      }
    });
    return () => sub.remove();
  }, []);

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-zinc-50 dark:bg-zinc-950">
        <ActivityIndicator size="large" color="#a1a1aa" />
      </View>
    );
  }

  const navTheme = {
    ...(dark ? DarkTheme : DefaultTheme),
    colors: {
      ...(dark ? DarkTheme.colors : DefaultTheme.colors),
      background: dark ? "#09090b" : "#fafafa",
      card: dark ? "#09090b" : "#ffffff",
      text: dark ? "#fafafa" : "#18181b",
      border: dark ? "#27272a" : "#e4e4e7",
      primary: dark ? "#fafafa" : "#18181b",
    },
  };

  return (
    <NavigationContainer ref={navigationRef} theme={navTheme} linking={linking}>
      <StatusBar style={dark ? "light" : "dark"} />
      <RootNavigator initialRoute={initialRoute} />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}
