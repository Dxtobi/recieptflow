import { useEffect, useRef, useState } from "react";
import "./global.css";
import { StatusBar } from "expo-status-bar";
import { Animated, AppState, Image, Text, View } from "react-native";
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
  const pulse = useRef(new Animated.Value(0.6)).current;

  // Gentle logo pulse while booting.
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.75, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  useEffect(() => {
    const startedAt = Date.now();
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
      // Keep the branded splash up for ~1.5s total so cold start has no flash.
      const remaining = 1500 - (Date.now() - startedAt);
      if (remaining > 0) {
        await new Promise((r) => setTimeout(r, remaining));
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
    // Sync any changes queued while offline when the app returns to foreground.
    const appSub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        void useAppStore.getState().syncOutbox();
      }
    });

    return () => {
      sub.remove();
      appSub.remove();
    };
  }, []);

  if (!ready) {
    return (
      <View className="flex-1 items-center justify-center bg-zinc-50 dark:bg-zinc-950 gap-5">
        <Animated.View style={{ opacity: pulse }}>
          <Image
            source={dark ? require("./assets/logo-white.png") : require("./assets/logo-black.png")}
            style={{ width: 96, height: 96 }}
            resizeMode="contain"
            accessibilityLabel="BillFlow logo"
          />
        </Animated.View>
        <Text className="text-[19px] font-extrabold tracking-tight text-zinc-900 dark:text-white">BillFlow</Text>
        <View className="h-1 w-32 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
          <Animated.View
            className="h-full bg-indigo-600 dark:bg-indigo-400"
            style={{
              transform: [
                {
                  scaleX: pulse.interpolate({ inputRange: [0.6, 1], outputRange: [0.15, 1] }),
                },
              ],
              transformOrigin: "left",
            }}
          />
        </View>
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
