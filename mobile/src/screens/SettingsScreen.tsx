import React, { useState } from "react";
import { View, Text, ScrollView, Image, Alert, Pressable } from "react-native";
import * as ImagePicker from "expo-image-picker";
import { Check, ChevronDown, FileText, LogOut, Moon, Save, ShieldAlert, Sun } from "lucide-react-native";
import { Screen, Btn, Field, SelectField, Card, Divider } from "../components/ui";
import { useAppStore } from "../store";
import { useTheme } from "../theme";
import type { BusinessProfile } from "../types";
import type { RootStackNavigationProp } from "../navigation";
import { useNavigation } from "@react-navigation/native";

export default function SettingsScreen() {
  const store = useAppStore();
  const navigation = useNavigation<RootStackNavigationProp>();
  const { theme, toggleTheme } = useTheme();
  const [profile, setProfile] = useState<BusinessProfile>(store.businessProfile);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showMore, setShowMore] = useState(false);

  const isRegisteredUser = store.user !== null;

  const field = (key: keyof BusinessProfile, value: string) =>
    setProfile((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    const ok = await store.updateBusinessProfile(profile);
    if (ok) {
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } else {
      Alert.alert("Error", "Failed to save business profile");
    }
  };

  const pickLogo = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert("Permission Needed", "Allow photo library access to upload a logo.");
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
      base64: false,
    });
    if (!result.canceled && result.assets[0]) {
      field("logo", result.assets[0].uri);
    }
  };

  const handleLogout = () => {
    Alert.alert("Sign out", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Sign out",
        style: "destructive",
        onPress: async () => {
          await store.logout();
          navigation.reset({ index: 0, routes: [{ name: "Welcome" }] });
        },
      },
    ]);
  };

  return (
    <View className="flex-1 bg-zinc-50 dark:bg-zinc-950">
      <ScrollView className="px-4 pt-5" contentContainerClassName="pb-8" keyboardShouldPersistTaps="handled">
        <Text className="text-[25px] leading-tight font-extrabold tracking-tight text-zinc-900 dark:text-white">
          Business settings
        </Text>
        <Text className="text-[13px] text-zinc-500 mt-1">Only a name is required. The rest is optional.</Text>

        <Card className="p-5 mt-5 space-y-4">
          <View className="flex-row items-center gap-3">
            {profile.logo ? (
              <View className="relative w-16 h-16 rounded-2xl overflow-hidden border border-zinc-200 dark:border-zinc-700">
                <Image source={{ uri: profile.logo }} className="w-full h-full" resizeMode="contain" />
                <Pressable
                  onPress={() => field("logo", "")}
                  accessibilityLabel="Remove logo"
                  className="absolute -top-1 -right-1 w-6 h-6 bg-rose-500 text-white rounded-full items-center justify-center"
                >
                  <Text className="text-white text-xs font-bold">×</Text>
                </Pressable>
              </View>
            ) : (
              <View className="w-16 h-16 rounded-2xl bg-indigo-50 dark:bg-indigo-950 items-center justify-center">
                <FileText size={28} color="#4f46e5" />
              </View>
            )}
            <View className="flex-1">
              <Text className="text-[12px] font-bold text-zinc-500">Logo (optional)</Text>
              <Btn variant="secondary" onPress={pickLogo} className="mt-2 h-11">
                <Text className="text-[12px] font-bold text-zinc-700 dark:text-zinc-200">
                  {profile.logo ? "Change logo" : "Upload logo"}
                </Text>
              </Btn>
            </View>
          </View>

          <Field
            label="Business name"
            placeholder="e.g. Ada's Store"
            value={profile.name}
            onChangeText={(v) => field("name", v)}
          />
          <Text className="text-[11px] text-zinc-500 -mt-2">Printed at the top of every receipt.</Text>

          <SelectField
            label="Currency"
            value={profile.currency}
            onChange={(v) => field("currency", v)}
            options={[
              { label: "USD ($)", value: "$" },
              { label: "EUR (€)", value: "€" },
              { label: "GBP (£)", value: "£" },
              { label: "NGN (₦)", value: "₦" },
              { label: "INR (₹)", value: "₹" },
              { label: "JPY/CNY (¥)", value: "¥" },
            ]}
          />
        </Card>

        <Card className="p-5 mt-4 space-y-4">
          <Text className="text-[14px] font-extrabold text-zinc-900 dark:text-white">Contact details</Text>
          <Text className="text-[11px] text-zinc-500 -mt-3">Optional — only shown if you add them.</Text>
          <Field label="Email" placeholder="you@business.com" value={profile.email} onChangeText={(v) => field("email", v)} keyboardType="email-address" autoCapitalize="none" />
          <Field label="Phone" placeholder="+1 (555) 000-0000" value={profile.phone} onChangeText={(v) => field("phone", v)} keyboardType="phone-pad" />
          <Field label="Address" placeholder="Street, city" value={profile.address} onChangeText={(v) => field("address", v)} />
          <Field label="Website" placeholder="www.mybrand.com" value={profile.website} onChangeText={(v) => field("website", v)} autoCapitalize="none" />
        </Card>

        <Card className="mt-4 overflow-hidden">
          <Pressable onPress={() => setShowMore((v) => !v)} className="flex-row items-center justify-between px-5 py-4">
            <View>
              <Text className="text-[14px] font-extrabold text-zinc-900 dark:text-white">More receipt details</Text>
              <Text className="text-[11px] text-zinc-500 mt-0.5">Bank info, signature and stamp</Text>
            </View>
            <View style={{ transform: [{ rotate: showMore ? "180deg" : "0deg" }] }}>
              <ChevronDown size={20} color="#71717a" />
            </View>
          </Pressable>
          {showMore ? (
            <View className="px-5 pb-5 pt-1 space-y-4">
              <Divider className="mb-4" />
              <Field label="Bank details" placeholder="Bank, account number, routing" value={profile.bankDetails} onChangeText={(v) => field("bankDetails", v)} multiline numberOfLines={3} className="h-20" />
              <Field label="Signature name" placeholder="e.g. Alex River" value={profile.signature} onChangeText={(v) => field("signature", v)} />
              <SelectField
                label="Stamp"
                value={profile.stamp ? "active" : ""}
                onChange={(v) => field("stamp", v ? "active" : "")}
                options={[
                  { label: "No stamp", value: "" },
                  { label: "Official APPROVED stamp", value: "active" },
                ]}
              />
            </View>
          ) : null}
        </Card>

        <Card className="p-5 mt-4 space-y-4">
          <View className="flex-row items-center justify-between">
            <View>
              <Text className="text-[13px] font-bold text-zinc-900 dark:text-white">Dark mode</Text>
              <Text className="text-[11px] text-zinc-500">Easier on the eyes at night</Text>
            </View>
            <Pressable onPress={toggleTheme} className="h-11 min-w-[72px] items-center justify-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-900 px-3">
              {theme === "dark" ? <Sun size={17} color="#a1a1aa" /> : <Moon size={17} color="#71717a" />}
            </Pressable>
          </View>

          {!isRegisteredUser ? (
            <View className="rounded-xl border border-indigo-200 dark:border-indigo-900 bg-indigo-50 dark:bg-indigo-950/50 p-4">
              <ShieldAlert size={20} color="#4f46e5" />
              <Text className="mt-2 text-[13px] font-bold text-zinc-900 dark:text-white">Keep your receipts safe</Text>
              <Text className="mt-1 text-[12px] leading-relaxed text-zinc-500 dark:text-zinc-400">
                Guest data stays on this device. Create a free account to back it up.
              </Text>
              <Btn onPress={() => navigation.navigate("Auth", { mode: "register" })} className="mt-3 h-11">
                <Text className="text-[13px] font-bold text-white">Create free account</Text>
              </Btn>
            </View>
          ) : (
            <Btn variant="danger" onPress={handleLogout} className="h-11">
              <LogOut size={16} color="#e11d48" />
              <Text className="text-[13px] font-bold text-rose-600 dark:text-rose-400 ml-1">Sign out</Text>
            </Btn>
          )}
        </Card>
      </ScrollView>

      <View className="flex-row items-center gap-3 bg-white dark:bg-zinc-900 px-4 py-3">
        <View className="flex-1">
          {saveSuccess ? (
            <View className="flex-row items-center gap-1">
              <Check size={15} color="#0d9488" />
              <Text className="text-[12px] font-semibold text-teal-600 dark:text-teal-400">Saved</Text>
            </View>
          ) : (
            <Text className="text-[11px] text-zinc-500">Tap save when you're done</Text>
          )}
        </View>
        <Btn onPress={handleSubmit} className="h-12 px-6">
          <Save size={17} color="#ffffff" />
          <Text className="text-[13px] font-bold text-white ml-1">Save changes</Text>
        </Btn>
      </View>
    </View>
  );
}
