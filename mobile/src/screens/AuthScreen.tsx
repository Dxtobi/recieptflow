import { useState } from "react";
import { View, Text, KeyboardAvoidingView, Platform, ScrollView, Pressable } from "react-native";
import * as WebBrowser from "expo-web-browser";
import { FileText, AlertCircle } from "lucide-react-native";
import { Screen, Btn, Field, Card } from "../components/ui";
import { useTheme } from "../theme";
import { API_BASE, useAppStore } from "../store";

interface AuthScreenProps {
  mode: "login" | "register";
  onModeChange: (mode: "login" | "register") => void;
  onSuccess: () => void;
  onBack: () => void;
}

export default function AuthScreen({ mode, onModeChange, onSuccess, onBack }: AuthScreenProps) {
  const store = useAppStore();
  const { theme } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [googleLoading, setGoogleLoading] = useState(false);

  const autofillDemo = () => {
    setEmail("demo@receiptflow.com");
    setPassword("password");
    onModeChange("login");
  };

  const handleSubmit = async () => {
    setFormError(null);
    if (!email || !password) return;
    if (mode === "register" && password.length < 6) {
      setFormError("Password must be at least 6 characters");
      return;
    }
    const success = mode === "login" ? await store.login(email, password) : await store.register(email, password);
    if (success) {
      onSuccess();
    } else {
      setFormError(store.error || "Invalid credentials");
    }
  };

  const signInWithGoogle = async () => {
    setGoogleLoading(true);
    setFormError(null);
    try {
      const authUrl = `${API_BASE}/api/auth/google?mobile_redirect=receiptflow%3A%2F%2Fauth`;
      const result = await WebBrowser.openAuthSessionAsync(authUrl, "receiptflow://auth");
      if (result.type !== "success" || !result.url) return;
      const url = new URL(result.url);
      const token = url.searchParams.get("token");
      if (token) {
        const res = await fetch(`${API_BASE}/api/auth/google/token`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token }),
        });
        const user = await res.json();
        if (user.uid) {
          await store.setUser(user);
          onSuccess();
          return;
        }
      }
      setFormError("Google sign-in failed. Please try again.");
    } catch (err) {
      console.error("Google sign-in error", err);
      setFormError("Google sign-in failed. Please try again.");
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <Screen>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1 justify-center p-6"
      >
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="py-6">
          <View className="items-center space-y-2">
            <PressableLogo onPress={onBack} theme={theme} />
            <Text className="text-2xl font-extrabold text-zinc-900 dark:text-white">
              {mode === "login" ? "Welcome Back" : "Create Account Free"}
            </Text>
            <Text className="text-xs text-zinc-500 text-center">
              {mode === "login"
                ? "Sign in to access your saved receipts and clients database"
                : "Register in seconds. No credit card required."}
            </Text>
          </View>

          <Card className="p-6 mt-6 space-y-4">
            {formError ? (
              <View className="p-3 bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 rounded-xl flex-row items-center gap-2 border border-rose-100 dark:border-rose-900/40">
                <AlertCircle size={16} color="#e11d48" />
                <Text className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex-1">{formError}</Text>
              </View>
            ) : null}

            <Field
              label="Email Address"
              placeholder="e.g. business@gmail.com"
              keyboardType="email-address"
              autoCapitalize="none"
              value={email}
              onChangeText={setEmail}
            />
            <Field
              label="Password"
              placeholder="••••••••"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />

            <Btn loading={store.isLoading} onPress={handleSubmit}>
              <Text className="text-xs font-bold text-white dark:text-zinc-950">
                {mode === "login" ? "Sign In Now" : "Register Free"}
              </Text>
            </Btn>

            <View className="flex-row items-center gap-3 py-1">
              <View className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
              <Text className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">Or</Text>
              <View className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
            </View>

            <Btn variant="outline" loading={googleLoading} onPress={signInWithGoogle}>
              <Text className="text-xs font-bold text-zinc-700 dark:text-zinc-300">Sign in with Google</Text>
            </Btn>

            <View className="flex-row items-center gap-3 py-1">
              <View className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
              <Text className="text-[10px] uppercase font-bold tracking-wider text-zinc-400">Quick Fill Demo</Text>
              <View className="flex-1 h-px bg-zinc-200 dark:bg-zinc-800" />
            </View>

            <Btn variant="secondary" onPress={autofillDemo}>
              <Text className="text-xs font-bold text-zinc-700 dark:text-zinc-200">Autofill Pro Demo Credentials</Text>
            </Btn>
          </Card>

          <View className="items-center mt-6 space-y-1">
            <View className="flex-row items-center">
              <Text className="text-xs text-zinc-500">
                {mode === "login" ? "Don't have an account?" : "Already have an account?"}
              </Text>
              <Btn
                variant="ghost"
                className="px-1 py-0"
                onPress={() => onModeChange(mode === "login" ? "register" : "login")}
              >
                <Text className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  {mode === "login" ? "Register Free" : "Sign In"}
                </Text>
              </Btn>
            </View>
            <Btn variant="ghost" className="px-1 py-0" onPress={onBack}>
              <Text className="text-xs text-zinc-400">← Back to home page</Text>
            </Btn>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

function PressableLogo({ onPress, theme }: { onPress: () => void; theme: string }) {
  return (
    <Pressable onPress={onPress} className="w-12 h-12 bg-zinc-900 dark:bg-zinc-100 rounded-2xl items-center justify-center">
      <FileText size={22} color={theme === "dark" ? "#09090b" : "#ffffff"} />
    </Pressable>
  );
}
