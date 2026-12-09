import React, { useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  ArrowRight,
  Check,
  CircleHelp,
  FileText,
  Moon,
  ScanLine,
  Send,
  Sun,
  WalletCards,
  X,
} from "lucide-react-native";
import { useTheme } from "../theme";

const ACCENT = "#4f46e5";
const ACCENT_DARK = "#818cf8";

const steps = [
  {
    title: "Create a receipt in a minute",
    body: "Add a customer and a few items. Discounts, tax and totals calculate themselves.",
    icon: FileText,
  },
  {
    title: "Send it straight away",
    body: "Save a clean PDF or image, or share the receipt on WhatsApp in one tap.",
    icon: Send,
  },
  {
    title: "Keep every sale together",
    body: "Your receipts, customers and products stay organized and easy to find.",
    icon: WalletCards,
  },
];

function ThemeButton() {
  const { theme, toggleTheme } = useTheme();
  return (
    <Pressable
      onPress={toggleTheme}
      accessibilityLabel="Toggle dark mode"
      className="w-12 h-12 rounded-2xl items-center justify-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800"
    >
      {theme === "dark" ? <Sun size={20} color="#a1a1aa" /> : <Moon size={20} color="#71717a" />}
    </Pressable>
  );
}

function ReceiptArt() {
  return (
    <View className="items-center justify-center py-2">
      <View className="absolute w-44 h-44 rounded-full bg-indigo-100 dark:bg-indigo-950/50" style={{ transform: [{ scale: 1.15 }] }} />
      <View className="w-48 bg-white dark:bg-zinc-900 rounded-3xl border border-zinc-200 dark:border-zinc-800 p-5" style={{ transform: [{ rotate: "-4deg" }] }}>
        <View className="flex-row items-center justify-between pb-3 border-b border-dashed border-zinc-200 dark:border-zinc-700">
          <View className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
            <FileText size={16} color={ACCENT} />
          </View>
          <View className="h-2 w-12 rounded-full bg-zinc-200 dark:bg-zinc-700" />
        </View>
        <View className="gap-2.5 py-4">
          <View className="flex-row justify-between"><View className="h-2 w-20 rounded-full bg-zinc-200 dark:bg-zinc-700" /><View className="h-2 w-9 rounded-full bg-zinc-200 dark:bg-zinc-700" /></View>
          <View className="flex-row justify-between"><View className="h-2 w-24 rounded-full bg-zinc-200 dark:bg-zinc-700" /><View className="h-2 w-11 rounded-full bg-zinc-200 dark:bg-zinc-700" /></View>
        </View>
        <View className="flex-row items-center justify-between pt-3 border-t border-dashed border-zinc-200 dark:border-zinc-700">
          <Text className="text-[10px] font-bold text-zinc-400">TOTAL</Text>
          <Text className="font-mono text-base font-bold text-zinc-900 dark:text-white">248.00</Text>
        </View>
      </View>
      <View className="absolute -bottom-1 right-16 w-12 h-12 rounded-2xl bg-emerald-500 border-4 border-zinc-50 dark:border-zinc-950 items-center justify-center">
        <Check size={22} color="#ffffff" strokeWidth={3} />
      </View>
    </View>
  );
}

function StepArt({ index }: { index: number }) {
  const Icon = steps[index].icon;
  return (
    <View className="items-center justify-center h-56">
      <View className="absolute w-44 h-44 rounded-full bg-indigo-100 dark:bg-indigo-950/50 opacity-80" style={{ transform: [{ scale: 1.1 }] }} />
      <View className="absolute w-40 h-40 rounded-full border border-dashed border-indigo-200 dark:border-indigo-900" />
      <View className="absolute left-2 top-8 w-12 h-12 rotate-[-14deg] rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 items-center justify-center shadow-lg">
        <Icon size={24} color={ACCENT} />
      </View>
      <View className="w-52 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 shadow-xl" style={{ transform: [{ rotate: "-3deg" }] }}>
        <View className="flex-row items-center justify-between pb-3 border-b border-dashed border-zinc-200 dark:border-zinc-700">
          <View className="h-2.5 w-16 rounded-full bg-zinc-800 dark:bg-zinc-200" />
          <View className="h-2 w-8 rounded-full bg-zinc-200 dark:bg-zinc-700" />
        </View>
        <View className="gap-2.5 py-4">
          <View className="flex-row justify-between"><View className="h-2 w-20 rounded-full bg-zinc-200 dark:bg-zinc-700" /><View className="h-2 w-8 rounded-full bg-zinc-200 dark:bg-zinc-700" /></View>
          <View className="flex-row justify-between"><View className="h-2 w-24 rounded-full bg-zinc-200 dark:bg-zinc-700" /><View className="h-2 w-10 rounded-full bg-zinc-200 dark:bg-zinc-700" /></View>
        </View>
        <View className="flex-row items-center justify-between pt-3 border-t border-dashed border-zinc-200 dark:border-zinc-700">
          <View className="h-2 w-10 rounded-full bg-zinc-300 dark:bg-zinc-600" />
          <View className="h-3 w-16 rounded-full bg-indigo-600" />
        </View>
      </View>
      <View className="absolute right-8 bottom-0 w-10 h-10 rounded-full bg-emerald-500 border-4 border-zinc-50 dark:border-zinc-950 items-center justify-center">
        <Check size={18} color="#ffffff" strokeWidth={3} />
      </View>
    </View>
  );
}

export function WelcomeScreen({
  onStart,
  onGuide,
  onSignIn,
}: {
  onStart: () => void;
  onGuide: () => void;
  onSignIn: () => void;
}) {
  const { theme } = useTheme();
  return (
    <SafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-950" edges={["top", "bottom"]}>
      <ScrollView contentContainerClassName="grow px-7 pb-6 pt-6" keyboardShouldPersistTaps="handled">
        <View className="flex-row items-start justify-between">
          <View className="flex-row items-center gap-3">
            <Image
              source={theme === "dark" ? require("../../assets/logo-white.png") : require("../../assets/logo-black.png")}
              className="w-12 h-12"
              resizeMode="contain"
              accessibilityLabel="BillFlow logo"
            />
            <View>
              <Text className="text-[17px] font-extrabold tracking-tight text-zinc-900 dark:text-white">BillFlow</Text>
              <Text className="text-[11px] text-zinc-500">Receipts, made simple</Text>
            </View>
          </View>
          <ThemeButton />
        </View>

        <View className="flex-1 justify-center py-6">
          <ReceiptArt />
          <Text className="mt-6 text-[32px] leading-[1.1] font-extrabold tracking-tight text-zinc-900 dark:text-white">
            {"Every receipt,\ndone in seconds."}
          </Text>
          <Text className="mt-4 text-[15px] leading-relaxed text-zinc-500 dark:text-zinc-400 max-w-[330px]">
            Create professional receipts, send them to customers, and keep all your sales in one place.
          </Text>
          <View className="flex-row flex-wrap gap-x-5 gap-y-3 mt-7">
            <View className="flex-row items-center gap-1.5"><Check size={16} color="#0d9488" /><Text className="text-[12px] font-semibold text-zinc-500">Free to start</Text></View>
            <View className="flex-row items-center gap-1.5"><Check size={16} color="#0d9488" /><Text className="text-[12px] font-semibold text-zinc-500">No sign-up needed</Text></View>
          </View>
        </View>

        <Pressable
          onPress={onStart}
          className="h-14 rounded-2xl bg-indigo-600 active:bg-indigo-700 items-center justify-center flex-row gap-2"
        >
          <Text className="text-[15px] font-bold text-white">Get started</Text>
          <ArrowRight size={20} color="#ffffff" />
        </Pressable>
        <View className="flex-row items-center justify-center gap-6 pt-3 pb-1">
          <Pressable onPress={onGuide} className="flex-row items-center gap-1.5 px-2 py-2">
            <CircleHelp size={16} color="#71717a" />
            <Text className="text-[13px] font-semibold text-zinc-500">How it works</Text>
          </Pressable>
          <Pressable onPress={onSignIn} className="px-2 py-2">
            <Text className="text-[13px] font-bold text-indigo-600 dark:text-indigo-400">Sign in</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function OnboardingScreen({
  onFinish,
  onSkip,
  onSignIn,
}: {
  onFinish: () => void;
  onSkip: () => void;
  onSignIn: () => void;
}) {
  const [step, setStep] = useState(0);
  const current = steps[step];
  const last = step === steps.length - 1;

  return (
    <SafeAreaView className="flex-1 bg-zinc-50 dark:bg-zinc-950" edges={["top", "bottom"]}>
      <View className="flex-1 px-7 pt-4 pb-6">
        <View className="flex-row items-center justify-between">
          <View className="flex-row gap-1.5 items-center" accessibilityLabel={`Step ${step + 1} of ${steps.length}`}>
            {steps.map((_, i) => (
              <View
                key={i}
                className="rounded-full h-1.5"
                style={{ width: i === step ? 28 : 12, backgroundColor: i <= step ? ACCENT : "#e4e4e7" }}
              />
            ))}
          </View>
          <Pressable onPress={onSkip} className="px-2 py-2">
            <Text className="text-[13px] font-semibold text-zinc-500">Skip</Text>
          </Pressable>
        </View>

        <View className="flex-1 justify-center">
          <StepArt index={step} />
          <Text className="mt-6 text-[27px] leading-tight font-extrabold tracking-tight text-zinc-900 dark:text-white">
            {current.title}
          </Text>
          <Text className="mt-3 text-[15px] leading-relaxed text-zinc-500 dark:text-zinc-400">{current.body}</Text>
        </View>

        {last ? (
          <View className="gap-3">
            <Pressable onPress={onFinish} className="h-14 rounded-2xl bg-indigo-600 active:bg-indigo-700 flex-row items-center justify-center gap-2">
              <Text className="text-[15px] font-bold text-white">Create my first receipt</Text>
              <ArrowRight size={20} color="#ffffff" />
            </Pressable>
            <Pressable onPress={onSignIn} className="h-12 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 items-center justify-center">
              <Text className="text-[14px] font-bold text-zinc-800 dark:text-white">Sign in to save everything</Text>
            </Pressable>
          </View>
        ) : (
          <View>
            <Pressable onPress={() => setStep(step + 1)} className="h-14 rounded-2xl bg-indigo-600 active:bg-indigo-700 flex-row items-center justify-center gap-2">
              <Text className="text-[15px] font-bold text-white">Next</Text>
              <ArrowRight size={20} color="#ffffff" />
            </Pressable>
            <Pressable onPress={() => setStep(step + 1)} className="h-10 items-center justify-center">
              <Text className="text-[13px] font-semibold text-zinc-500">Show me step {step + 2}</Text>
            </Pressable>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

const guideSteps = [
  { title: "Add the details", body: "Enter your customer, the items, and any discount or tax. The total updates as you type.", icon: ScanLine },
  { title: "Preview and share", body: "Check the receipt on screen, then save a PDF or image, or send it on WhatsApp.", icon: Send },
  { title: "Find it again later", body: "Every receipt is under Receipts. Customers and products live under More.", icon: WalletCards },
];

export function GuideSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 justify-end bg-zinc-950/60">
        <Pressable className="absolute inset-0" onPress={onClose} accessibilityLabel="Close guide" />
        <View className="bg-white dark:bg-zinc-900 rounded-t-[28px] px-6 pt-4 pb-8 border-t border-zinc-200 dark:border-zinc-800">
          <View className="w-10 h-1 rounded-full bg-zinc-200 dark:bg-zinc-700 self-center mb-5" />
          <View className="flex-row items-start justify-between gap-4">
            <View className="flex-1">
              <Text className="text-[22px] font-extrabold tracking-tight text-zinc-900 dark:text-white">How it works</Text>
              <Text className="text-[13px] text-zinc-500 mt-1">Three steps from sale to shared receipt.</Text>
            </View>
            <Pressable onPress={onClose} className="w-10 h-10 rounded-full bg-zinc-100 dark:bg-zinc-800 items-center justify-center">
              <X size={20} color="#71717a" />
            </Pressable>
          </View>
          <View className="mt-6 gap-5">
            {guideSteps.map((s, i) => {
              const Icon = s.icon;
              return (
                <View key={s.title} className="flex-row gap-4">
                  <View className="items-center">
                    <View className="w-11 h-11 rounded-2xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
                      <Icon size={20} color={ACCENT_DARK} />
                    </View>
                    {i < guideSteps.length - 1 ? <View className="w-px flex-1 bg-zinc-200 dark:bg-zinc-800 mt-2" /> : null}
                  </View>
                  <View className="flex-1 pb-1">
                    <Text className="text-[14px] font-bold text-zinc-900 dark:text-white">{s.title}</Text>
                    <Text className="text-[13px] leading-relaxed text-zinc-500 dark:text-zinc-400 mt-1">{s.body}</Text>
                  </View>
                </View>
              );
            })}
          </View>
          <Pressable onPress={onClose} className="mt-7 h-12 rounded-2xl bg-zinc-900 dark:bg-white items-center justify-center">
            <Text className="text-[15px] font-bold text-white dark:text-zinc-950">Got it</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
