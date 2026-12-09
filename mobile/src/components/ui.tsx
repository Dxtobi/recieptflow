import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TextInputProps,
  Pressable,
  PressableProps,
  Modal,
  ScrollView,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useTheme } from "../theme";

export function Screen({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <SafeAreaView className={`flex-1 bg-zinc-50 dark:bg-zinc-950 ${className}`} edges={["top"]}>
      {children}
    </SafeAreaView>
  );
}

/** One divider for every screen: light gray, 80% wide, centred. */
export function Divider({ className = "" }: { className?: string }) {
  const { theme } = useTheme();
  return (
    <View
      className={`h-px w-4/5 self-center rounded-full ${className}`}
      style={{ backgroundColor: theme === "dark" ? "#262932" : "#e6e8ee" }}
    />
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <View className={`bg-white dark:bg-zinc-900/60 rounded-2xl border border-zinc-200 dark:border-zinc-800 ${className}`}>
      {children}
    </View>
  );
}

export function SectionTitle({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <Text className={`text-[11px] uppercase tracking-wider font-extrabold text-zinc-400 ${className}`}>
      {children}
    </Text>
  );
}

export function Badge({ text, color = "zinc" }: { text: string; color?: "zinc" | "green" | "amber" | "red" | "dark" }) {
  const styles: Record<string, string> = {
    zinc: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
    green: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400",
    amber: "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400",
    red: "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-400",
    dark: "bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950",
  };
  return (
    <View className={`px-2 py-0.5 rounded-full border ${borderFor(color)} ${styles[color]}`}>
      <Text className="text-[9px] uppercase tracking-wider font-extrabold">{text}</Text>
    </View>
  );
}

function borderFor(color: string): string {
  switch (color) {
    case "green":
      return "border-emerald-200 dark:border-emerald-900/50";
    case "amber":
      return "border-amber-200 dark:border-amber-900/50";
    case "red":
      return "border-rose-200 dark:border-rose-900/50";
    case "dark":
      return "border-transparent";
    default:
      return "border-zinc-200 dark:border-zinc-800";
  }
}

interface BtnProps extends PressableProps {
  variant?: "primary" | "secondary" | "danger" | "ghost" | "outline";
  loading?: boolean;
  className?: string;
  children: React.ReactNode;
}

export function Btn({ variant = "primary", loading, className = "", children, disabled, ...rest }: BtnProps) {
  const variants: Record<string, string> = {
    primary: "bg-indigo-600 active:bg-indigo-700 dark:bg-indigo-500 dark:active:bg-indigo-600",
    secondary: "bg-zinc-100 active:bg-zinc-200 dark:bg-zinc-800 dark:active:bg-zinc-700",
    outline: "bg-transparent border border-zinc-300 dark:border-zinc-700",
    danger: "bg-rose-50 active:bg-rose-100 dark:bg-rose-950/30 dark:active:bg-rose-950/50",
    ghost: "bg-transparent",
  };
  const textColors: Record<string, string> = {
    primary: "text-white",
    secondary: "text-zinc-700 dark:text-zinc-200",
    outline: "text-zinc-700 dark:text-zinc-300",
    danger: "text-rose-600 dark:text-rose-400",
    ghost: "text-zinc-600 dark:text-zinc-300",
  };
  return (
    <Pressable
      disabled={disabled || loading}
      className={`flex-row items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 ${variants[variant]} ${textColors[variant]} ${disabled || loading ? "opacity-50" : ""} ${className}`}
      {...rest}
    >
      {loading ? <ActivityIndicator size="small" color={variant === "primary" ? "#fafafa" : "#71717a"} /> : children}
    </Pressable>
  );
}

interface FieldProps extends TextInputProps {
  label?: string;
  containerClassName?: string;
}

export function Field({ label, containerClassName = "", className = "", ...rest }: FieldProps) {
  return (
    <View className={containerClassName}>
      {label ? (
        <Text className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">{label}</Text>
      ) : null}
      <TextInput
        placeholderTextColor="#a1a1aa"
        className={`bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-zinc-900 dark:text-zinc-100 ${className}`}
        {...rest}
      />
    </View>
  );
}

interface SelectOption {
  label: string;
  value: string;
}

interface SelectFieldProps {
  label?: string;
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  containerClassName?: string;
}

export function SelectField({ label, value, options, onChange, containerClassName = "" }: SelectFieldProps) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  return (
    <View className={containerClassName}>
      {label ? (
        <Text className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider mb-1.5">{label}</Text>
      ) : null}
      <Pressable
        onPress={() => setOpen(true)}
        className="bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-xl px-3 py-2.5 flex-row items-center justify-between"
      >
        <Text className="text-sm text-zinc-900 dark:text-zinc-100">{current?.label || "— Choose —"}</Text>
        <Text className="text-zinc-400 text-xs">▾</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable className="flex-1 bg-zinc-950/60 justify-center p-6" onPress={() => setOpen(false)}>
          <Pressable className="bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 max-h-[60%] overflow-hidden">
            <View className="p-4 border-b border-zinc-200 dark:border-zinc-800">
              <Text className="text-sm font-extrabold text-zinc-900 dark:text-white">{label || "Select"}</Text>
            </View>
            <ScrollView>
              {options.map((o) => (
                <Pressable
                  key={o.value}
                  onPress={() => {
                    onChange(o.value);
                    setOpen(false);
                  }}
                  className={`px-4 py-3 border-b border-zinc-100 dark:border-zinc-800/60 flex-row items-center justify-between ${
                    o.value === value ? "bg-zinc-50 dark:bg-zinc-800/60" : ""
                  }`}
                >
                  <Text className={`text-sm ${o.value === value ? "font-extrabold text-zinc-900 dark:text-white" : "text-zinc-600 dark:text-zinc-300"}`}>
                    {o.label}
                  </Text>
                  {o.value === value ? <Text className="text-zinc-900 dark:text-zinc-100 text-xs">✓</Text> : null}
                </Pressable>
              ))}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

interface ChipSelectorProps<T extends string> {
  options: T[];
  value: T;
  onChange: (value: T) => void;
}

export function ChipSelector<T extends string>({ options, value, onChange }: ChipSelectorProps<T>) {
  return (
    <View className="flex-row bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg">
      {options.map((o) => (
        <Pressable
          key={o}
          onPress={() => onChange(o)}
          className={`px-2.5 py-1 rounded-md ${value === o ? "bg-white dark:bg-zinc-700" : ""}`}
        >
          <Text
            className={`text-[10px] font-bold capitalize ${value === o ? "text-zinc-900 dark:text-zinc-100" : "text-zinc-500"}`}
          >
            {o}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  action?: React.ReactNode;
}) {
  return (
    <Card className="p-10 items-center">
      <View className="mb-2">{icon}</View>
      <Text className="text-sm font-bold text-zinc-700 dark:text-zinc-300">{title}</Text>
      <Text className="text-xs text-zinc-500 mt-1 text-center leading-relaxed">{subtitle}</Text>
      {action ? <View className="mt-4">{action}</View> : null}
    </Card>
  );
}
