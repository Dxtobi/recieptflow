import React, { useState } from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import {
  ArrowRight,
  CircleHelp,
  FileText,
  Moon,
  ReceiptText,
  ShoppingBag,
  Sun,
  Users,
} from "lucide-react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Divider } from "../components/ui";
import { useAppStore } from "../store";
import { useTheme } from "../theme";
import { formatCurrency, formatDate } from "../utils";
import type { RootStackNavigationProp, TabNavigationProp } from "../navigation";
import { GuideSheet } from "./OnboardingScreens";

export default function HomeScreen() {
  const store = useAppStore();
  const navigation = useNavigation<TabNavigationProp>();
  const rootNavigation = useNavigation<RootStackNavigationProp>();
  const { theme, toggleTheme } = useTheme();
  const [guideVisible, setGuideVisible] = useState(false);

  const isRegisteredUser = store.user !== null;
  const currency = store.businessProfile.currency || "$";
  const businessName = store.businessProfile.name || "My Business";
  const recent = store.receipts.slice(0, 3);

  return (
    <SafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-950" edges={["top"]}>
      <View className="flex-row items-center justify-between gap-3 px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950">
        <View className="flex-row items-center gap-3 flex-1">
          <Image
            source={theme === "dark" ? require("../../assets/logo-white.png") : require("../../assets/logo-black.png")}
            className="w-10 h-10 shrink-0"
            resizeMode="contain"
            accessibilityLabel="BillFlow logo"
          />
          <View className="flex-1">
            <Text className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">BillFlow</Text>
            <Text className="text-[14px] font-extrabold text-zinc-900 dark:text-white" numberOfLines={1}>{businessName}</Text>
          </View>
        </View>
        <Pressable onPress={() => setGuideVisible(true)} accessibilityLabel="How it works" className="w-11 h-11 items-center justify-center">
          <CircleHelp size={20} color="#71717a" />
        </Pressable>
        <Pressable onPress={toggleTheme} accessibilityLabel="Toggle dark mode" className="w-11 h-11 items-center justify-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
          {theme === "dark" ? <Sun size={19} color="#a1a1aa" /> : <Moon size={19} color="#71717a" />}
        </Pressable>
      </View>

      <ScrollView className="px-4 pt-5" contentContainerClassName="pb-10">
        <Text className="text-[25px] leading-tight font-extrabold tracking-tight text-zinc-900 dark:text-white">
          {isRegisteredUser ? "Good to see you" : "Let's make a receipt"}
        </Text>
        <Text className="text-[13px] text-zinc-500 mt-1">{businessName}</Text>
        {store.pendingSync > 0 ? (
          <View className="mt-2 self-start rounded-full bg-indigo-50 dark:bg-indigo-950 px-3 py-1">
            <Text className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
              {store.pendingSync} {store.pendingSync === 1 ? "change" : "changes"} waiting to sync
            </Text>
          </View>
        ) : null}

        <Pressable
          onPress={() => navigation.navigate("Create", { mode: "quick" })}
          className="mt-5 rounded-[26px] bg-indigo-600 active:bg-indigo-700 p-6"
        >
          <View className="w-11 h-11 rounded-2xl bg-white/15 items-center justify-center">
            <ReceiptText size={24} color="#ffffff" />
          </View>
          <Text className="mt-5 text-[22px] font-extrabold tracking-tight text-white">New receipt</Text>
          <Text className="mt-1 text-[13px] leading-relaxed text-indigo-100 max-w-[240px]">
            Add a customer, list your items, and share in seconds.
          </Text>
          <View className="mt-5 self-start flex-row items-center gap-2 rounded-full bg-white px-4 py-2.5">
            <Text className="text-[13px] font-bold text-indigo-600">Start here</Text>
            <ArrowRight size={16} color="#4f46e5" />
          </View>
        </Pressable>

        <View className="flex-row gap-3 mt-3">
          <Pressable
            onPress={() => rootNavigation.navigate("Customers")}
            className="flex-1 flex-row items-center gap-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5"
          >
            <View className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
              <Users size={20} color="#4f46e5" />
            </View>
            <View>
              <Text className="text-[13px] font-bold text-zinc-900 dark:text-white">Customers</Text>
              <Text className="text-[11px] text-zinc-500">Saved contacts</Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => rootNavigation.navigate("Products")}
            className="flex-1 flex-row items-center gap-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-3.5"
          >
            <View className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
              <ShoppingBag size={20} color="#4f46e5" />
            </View>
            <View>
              <Text className="text-[13px] font-bold text-zinc-900 dark:text-white">Products</Text>
              <Text className="text-[11px] text-zinc-500">Your price list</Text>
            </View>
          </Pressable>
        </View>

        <View className="mt-6">
          <View className="flex-row items-center justify-between mb-3">
            <Text className="text-[16px] font-extrabold tracking-tight text-zinc-900 dark:text-white">Recent receipts</Text>
            <Pressable onPress={() => navigation.navigate("History")}>
              <Text className="text-[12px] font-bold text-indigo-600 dark:text-indigo-400">See all</Text>
            </Pressable>
          </View>
          {recent.length === 0 ? (
            <View className="rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-5 py-8 items-center">
              <View className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
                <FileText size={24} color="#4f46e5" />
              </View>
              <Text className="mt-4 text-[14px] font-bold text-zinc-900 dark:text-white">Nothing here yet</Text>
              <Text className="mt-1 text-[12px] leading-relaxed text-zinc-500 text-center max-w-[240px]">
                Your first receipt will show up here. It only takes a minute.
              </Text>
              <Pressable onPress={() => navigation.navigate("Create")} className="mt-4 rounded-full bg-zinc-900 dark:bg-white px-5 py-2.5">
                <Text className="text-[13px] font-bold text-white dark:text-zinc-950">Create a receipt</Text>
              </Pressable>
            </View>
          ) : (
            <View className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 overflow-hidden">
              {recent.map((r, i) => (
                <React.Fragment key={r.receiptId || r.receiptNumber}>
                {i > 0 ? <Divider /> : null}
                <Pressable
                  onPress={() => rootNavigation.navigate("Preview", { receipt: r })}
                  className="flex-row items-center gap-3 px-4 py-3"
                >
                  <View className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 items-center justify-center">
                    <ReceiptText size={20} color="#71717a" />
                  </View>
                  <View className="flex-1">
                    <Text className="text-[13px] font-bold text-zinc-900 dark:text-white" numberOfLines={1}>
                      {r.customerName || "Unnamed customer"}
                    </Text>
                    <Text className="text-[11px] text-zinc-500">{formatDate(r.issueDate)} · {r.receiptNumber}</Text>
                  </View>
                  <Text className="font-mono text-[13px] font-bold text-zinc-900 dark:text-white">
                    {formatCurrency(r.total, currency)}
                  </Text>
                </Pressable>
                </React.Fragment>
              ))}
            </View>
          )}
        </View>

        <Pressable
          onPress={() => setGuideVisible(true)}
          className="mt-6 flex-row items-center gap-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 px-4 py-3.5"
        >
          <View className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
            <CircleHelp size={20} color="#4f46e5" />
          </View>
          <View className="flex-1">
            <Text className="text-[13px] font-bold text-zinc-900 dark:text-white">How it works</Text>
            <Text className="text-[11px] text-zinc-500">A quick 3-step guide</Text>
          </View>
          <ArrowRight size={16} color="#a1a1aa" />
        </Pressable>

        {!isRegisteredUser ? (
          <Text className="text-center text-[11px] leading-relaxed text-zinc-500 mt-6">
            {`Guest mode · ${store.receipts.length}/5 receipts saved on this device`}
          </Text>
        ) : null}
      </ScrollView>

      <GuideSheet visible={guideVisible} onClose={() => setGuideVisible(false)} />
    </SafeAreaView>
  );
}
