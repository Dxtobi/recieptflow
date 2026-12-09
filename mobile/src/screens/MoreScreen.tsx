import { useState } from "react";
import { View, Text, ScrollView, Pressable, Alert } from "react-native";
import { ChevronRight, CircleHelp, LayoutDashboard, LogOut, Moon, ReceiptText, Settings, ShoppingBag, Sun, Users } from "lucide-react-native";
import { Card, Divider } from "../components/ui";
import { resetOnboarding, useAppStore } from "../store";
import { useTheme } from "../theme";
import type { RootStackNavigationProp, TabNavigationProp } from "../navigation";
import { useNavigation } from "@react-navigation/native";
import { GuideSheet } from "./OnboardingScreens";

export default function MoreScreen() {
  const store = useAppStore();
  const navigation = useNavigation<TabNavigationProp>();
  const rootNavigation = useNavigation<RootStackNavigationProp>();
  const { theme, toggleTheme } = useTheme();
  const [guideVisible, setGuideVisible] = useState(false);
  const isRegisteredUser = store.user !== null;

  const handleLogout = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await store.logout();
          rootNavigation.reset({ index: 0, routes: [{ name: "Welcome" }] });
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-zinc-50 dark:bg-zinc-950">
      <ScrollView className="p-4" contentContainerClassName="pb-10">
        <Card className="p-5">
          <View className="flex-row items-center gap-3">
            <View className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
              <Text className="font-extrabold text-sm text-indigo-600 dark:text-indigo-400 uppercase">
                {isRegisteredUser && store.user?.email ? store.user.email.slice(0, 2) : "G"}
              </Text>
            </View>
            <View className="flex-1">
              <Text className="text-[14px] font-extrabold text-zinc-900 dark:text-white" numberOfLines={1}>
                {isRegisteredUser ? store.user?.email : "Guest mode"}
              </Text>
              <Text className="text-[12px] text-zinc-500">
                {isRegisteredUser ? "Your data is backed up online" : "Saved on this device only"}
              </Text>
            </View>
          </View>
          {!isRegisteredUser ? (
            <Pressable onPress={() => rootNavigation.navigate("Settings")} className="mt-4 h-11 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
              <Text className="text-[13px] font-bold text-indigo-600 dark:text-indigo-400">Sign in to save everything</Text>
            </Pressable>
          ) : null}
        </Card>

        <Text className="mt-6 mb-2 px-1 text-[12px] font-bold uppercase tracking-wider text-zinc-500">Create a receipt</Text>
        <View className="flex-row gap-2">
          <Pressable
            onPress={() => navigation.navigate("Create", { mode: "quick" })}
            className="flex-1 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4"
          >
            <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
              <ReceiptText size={18} color="#4f46e5" />
            </View>
            <Text className="mt-3 text-[13px] font-bold text-zinc-900 dark:text-white">Quick</Text>
            <Text className="mt-0.5 text-[11px] text-zinc-500">Just the amount</Text>
          </Pressable>
          <Pressable
            onPress={() => navigation.navigate("Create", { mode: "detailed" })}
            className="flex-1 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4"
          >
            <View className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
              <ShoppingBag size={18} color="#4f46e5" />
            </View>
            <Text className="mt-3 text-[13px] font-bold text-zinc-900 dark:text-white">Itemized</Text>
            <Text className="mt-0.5 text-[11px] text-zinc-500">Items and tax</Text>
          </Pressable>
        </View>

        <Text className="mt-6 mb-2 px-1 text-[12px] font-bold uppercase tracking-wider text-zinc-500">Manage</Text>
        <View className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          {isRegisteredUser ? (
            <MenuRow icon={<LayoutDashboard size={18} color="#4f46e5" />} label="Dashboard" hint="Your sales at a glance" onPress={() => navigation.navigate("Dashboard")} />
          ) : null}
          <Divider />
          <MenuRow icon={<Users size={18} color="#4f46e5" />} label="Customers" hint="People you bill" onPress={() => rootNavigation.navigate("Customers")} />
          <Divider />
          <MenuRow icon={<ShoppingBag size={18} color="#4f46e5" />} label="Products & services" hint="Your price list" onPress={() => rootNavigation.navigate("Products")} />
          <Divider />
          <MenuRow icon={<Settings size={18} color="#4f46e5" />} label="Business settings" hint="Logo, details, currency" onPress={() => rootNavigation.navigate("Settings")} />
          <Divider />
          <MenuRow
            icon={theme === "dark" ? <Sun size={18} color="#4f46e5" /> : <Moon size={18} color="#4f46e5" />}
            label="Dark mode"
            hint={theme === "dark" ? "On" : "Off"}
            onPress={toggleTheme}
          />
        </View>

        <Text className="mt-6 mb-2 px-1 text-[12px] font-bold uppercase tracking-wider text-zinc-500">Help</Text>
        <View className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
          <MenuRow icon={<CircleHelp size={18} color="#4f46e5" />} label="How it works" hint="Replay the quick guide" onPress={() => setGuideVisible(true)} />
          <Divider />
          <MenuRow
            icon={<ReceiptText size={18} color="#4f46e5" />}
            label="Replay welcome tour"
            hint="See the introduction again"
            onPress={async () => {
              await resetOnboarding();
              rootNavigation.reset({ index: 0, routes: [{ name: "Welcome" }] });
            }}
          />
        </View>

        {isRegisteredUser ? (
          <Pressable onPress={handleLogout} className="mt-5 h-12 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 flex-row items-center justify-center gap-2">
            <LogOut size={17} color="#e11d48" />
            <Text className="text-[13px] font-bold text-rose-600 dark:text-rose-400">Sign out</Text>
          </Pressable>
        ) : null}
      </ScrollView>
      <GuideSheet visible={guideVisible} onClose={() => setGuideVisible(false)} />
    </View>
  );
}

function MenuRow({
  icon,
  label,
  hint,
  onPress,
  danger = false,
}: {
  icon: React.ReactNode;
  label: string;
  hint?: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} className="flex-row items-center gap-3 px-4 py-3.5">
      <View className={`w-9 h-9 rounded-xl items-center justify-center ${danger ? "bg-rose-50 dark:bg-rose-950/30" : "bg-indigo-50 dark:bg-indigo-950"}`}>
        {icon}
      </View>
      <View className="flex-1">
        <Text className={`text-[13px] font-bold ${danger ? "text-rose-600 dark:text-rose-400" : "text-zinc-900 dark:text-white"}`}>{label}</Text>
        {hint ? <Text className="text-[11px] text-zinc-500 mt-0.5">{hint}</Text> : null}
      </View>
      <ChevronRight size={16} color="#a1a1aa" />
    </Pressable>
  );
}
