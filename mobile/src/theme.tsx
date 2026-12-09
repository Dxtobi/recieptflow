import React, { createContext, useContext, useEffect, useState } from "react";
import { useColorScheme as useSystemColorScheme } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { colorScheme as nativewindColorScheme } from "react-native-css-interop";
import { storageKeys } from "./store";

export type Theme = "light" | "dark";

interface ThemeContextType {
  theme: Theme;
  toggleTheme: () => void;
  setTheme: (t: Theme) => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

function applyScheme(theme: Theme) {
  nativewindColorScheme.set(theme);
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useSystemColorScheme();
  const [theme, setThemeState] = useState<Theme>(systemScheme === "dark" ? "dark" : "light");

  useEffect(() => {
    AsyncStorage.getItem(storageKeys.theme)
      .then((saved) => {
        if (saved === "dark" || saved === "light") {
          setThemeState(saved);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    applyScheme(theme);
  }, [theme]);

  const setTheme = (t: Theme) => {
    setThemeState(t);
    AsyncStorage.setItem(storageKeys.theme, t).catch(() => {});
  };

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");

  return <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider");
  }
  return context;
}
