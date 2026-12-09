import React, { useRef, useState } from "react";
import { View, Text, ScrollView, Pressable, ActivityIndicator, Alert, Linking, useWindowDimensions } from "react-native";
import { captureRef } from "react-native-view-shot";
import * as Sharing from "expo-sharing";
import * as Print from "expo-print";
import * as MediaLibrary from "expo-media-library";
import { X, Share2, Download, Printer, Loader, ImageDown } from "lucide-react-native";
import { Screen, Btn } from "../components/ui";
import ReceiptPreview from "../components/ReceiptPreview";
import { useAppStore } from "../store";
import type { Receipt } from "../types";

const CAPTURE_WIDTH = 600;

export default function PreviewScreen({ receipt, onClose }: { receipt: Receipt; onClose: () => void }) {
  const store = useAppStore();
  const { width: screenWidth } = useWindowDimensions();
  const captureRef_ = useRef<View>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const isRegisteredUser = store.user !== null;
  const currency = store.businessProfile.currency || "$";
  const businessProfile = store.businessProfile;

  const capture = async (): Promise<string | null> => {
    if (!captureRef_.current) return null;
    try {
      return await captureRef(captureRef_.current, {
        format: "png",
        quality: 0.95,
        result: "tmpfile",
      });
    } catch (err) {
      console.error("Capture failed", err);
      return null;
    }
  };

  const handleShareImage = async () => {
    setBusy("share");
    try {
      const uri = await capture();
      if (!uri) throw new Error("capture failed");
      await Sharing.shareAsync(uri, {
        mimeType: "image/png",
        dialogTitle: `Receipt ${receipt.receiptNumber}`,
        UTI: "public.png",
      });
    } catch (err) {
      Alert.alert("Share Failed", "Could not capture the receipt image.");
    } finally {
      setBusy(null);
    }
  };

  const handleShareWhatsApp = async () => {
    setBusy("whatsapp");
    try {
      const uri = await capture();
      if (!uri) throw new Error("capture failed");

      // If the share sheet is available, it includes WhatsApp (and other apps).
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: "image/png",
          dialogTitle: `Share receipt via WhatsApp`,
          UTI: "public.png",
        });
        return;
      }

      // Fallback: share receipt details as text
      const itemsText = receipt.items.map((item) => `• ${item.name} (${item.quantity}x)`).join("\n");
      const text = `🧾 *RECEIPT ${receipt.receiptNumber}*\n\n*Billed To:* ${receipt.customerName}\n*Date:* ${receipt.issueDate}\n\n*Items:*\n${itemsText}\n\n*Total Amount:* ${currency}${receipt.total.toFixed(2)}\n*Payment Method:* ${receipt.paymentMethod}\n*Payment Status:* ${receipt.paymentStatus.toUpperCase()}\n\nThank you for doing business with ${businessProfile.name || "us"}!`;
      const waUrl = `https://wa.me/?text=${encodeURIComponent(text)}`;
      Linking.openURL(waUrl).catch(() => Alert.alert("Error", "Could not open WhatsApp"));
    } catch (err) {
      Alert.alert("Share Failed", "Could not capture the receipt image.");
    } finally {
      setBusy(null);
    }
  };

  const handleDownload = async () => {
    setBusy("download");
    try {
      const uri = await capture();
      if (!uri) throw new Error("capture failed");
      const permission = await MediaLibrary.requestPermissionsAsync(true);
      if (!permission.granted) {
        await Sharing.shareAsync(uri, { mimeType: "image/png" });
        setBusy(null);
        return;
      }
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert("Saved", `Receipt ${receipt.receiptNumber}.png saved to your photo library.`);
    } catch (err) {
      Alert.alert("Export Failed", "Could not save the receipt image.");
    } finally {
      setBusy(null);
    }
  };

  const handlePrint = async () => {
    setBusy("print");
    try {
      const uri = await capture();
      if (!uri) throw new Error("capture failed");
      await Print.printAsync({ uri });
    } catch (err) {
      Alert.alert("Print Failed", "Could not print the receipt. Use Share instead.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen className="bg-zinc-100 dark:bg-zinc-900">
      {/* Header */}
      <View className="flex-row items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
        <View>
          <Text className="font-bold text-zinc-900 dark:text-white">Export Options</Text>
          <Text className="text-[10px] text-zinc-500">Save, print, or share your receipt</Text>
        </View>
        <Pressable onPress={onClose} className="p-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg">
          <X size={16} color="#a1a1aa" />
        </Pressable>
      </View>

      {/* Receipt preview */}
      <ScrollView className="flex-1 p-3" contentContainerClassName="py-4 items-center">
        <ReceiptPreview
          receipt={receipt}
          businessProfile={businessProfile}
          isRegisteredUser={isRegisteredUser}
          width={screenWidth - 24}
        />
      </ScrollView>

      {/* Hidden 600px copy for export capture */}
      <View
        className="absolute"
        style={{ left: -9999, top: 0, width: CAPTURE_WIDTH }}
        collapsable={false}
      >
        <View ref={captureRef_} collapsable={false}>
          <ReceiptPreview
            receipt={receipt}
            businessProfile={businessProfile}
            isRegisteredUser={isRegisteredUser}
            width={CAPTURE_WIDTH}
          />
        </View>
      </View>

      {/* Actions */}
      <View className="p-4 bg-white dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 space-y-2">
        <Btn onPress={handlePrint} loading={busy === "print"}>
          <Printer size={15} color="#fafafa" />
          <Text className="text-xs font-bold text-white dark:text-zinc-950 ml-1">Print / Save as PDF</Text>
        </Btn>
        <Btn variant="secondary" onPress={handleDownload} loading={busy === "download"}>
          <Download size={15} color="#52525b" />
          <Text className="text-xs font-bold text-zinc-700 dark:text-zinc-300 ml-1">Download as PNG Image</Text>
        </Btn>
        <Btn variant="secondary" onPress={handleShareImage} loading={busy === "share"}>
          <ImageDown size={15} color="#52525b" />
          <Text className="text-xs font-bold text-zinc-700 dark:text-zinc-300 ml-1">Share Image</Text>
        </Btn>
        <Btn variant="secondary" onPress={handleShareWhatsApp} loading={busy === "whatsapp"}>
          <Share2 size={15} color="#52525b" />
          <Text className="text-xs font-bold text-zinc-700 dark:text-zinc-300 ml-1">Share on WhatsApp</Text>
        </Btn>
      </View>
    </Screen>
  );
}
