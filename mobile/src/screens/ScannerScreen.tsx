import React, { useState, useEffect, useRef } from "react";
import { View, Text, Modal, Pressable, ScrollView, Alert } from "react-native";
import { CameraView, useCameraPermissions } from "expo-camera";
import { Camera, X, QrCode, Sparkles } from "lucide-react-native";
import { useAppStore } from "../store";
import { handleParsedData } from "../scanner";
import type { Receipt } from "../types";

interface ScannerScreenProps {
  visible: boolean;
  onClose: () => void;
  onScanned: (result: { receipt: Receipt; message: string }) => void;
}

export default function ScannerScreen({ visible, onClose, onScanned }: ScannerScreenProps) {
  const store = useAppStore();
  const [permission, requestPermission] = useCameraPermissions();
  const [simulationMode, setSimulationMode] = useState(true);
  const [scanStatus, setScanStatus] = useState<{ success: boolean; message: string } | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const [lastScanned, setLastScanned] = useState<string | null>(null);
  const busyRef = useRef(false);

  useEffect(() => {
    if (visible) {
      setSimulationMode(true);
      setScanStatus(null);
      setScanError(null);
      busyRef.current = false;
    }
  }, [visible]);

  const processScan = (dataStr: string) => {
    if (busyRef.current) return;
    busyRef.current = true;
    const result = handleParsedData(dataStr, store.activeReceipt, store.customers, store.products, store.businessProfile.currency || "₦");
    onScanned(result);
    setScanStatus({ success: true, message: result.message });
    setTimeout(() => {
      setScanStatus(null);
      busyRef.current = false;
    }, 2000);
  };

  const handleBarcode = ({ data }: { data: string }) => {
    if (data && data !== lastScanned) {
      setLastScanned(data);
      processScan(data);
      setTimeout(() => setLastScanned(null), 1500);
    }
  };

  const startRealCamera = async () => {
    setScanError(null);
    if (!permission?.granted) {
      const res = await requestPermission();
      if (!res.granted) {
        setScanError("Camera permission denied. Enable it in system settings or use Demo Simulator.");
        return;
      }
    }
    setSimulationMode(false);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-zinc-950/90 p-4">
        <View className="bg-white dark:bg-zinc-900 rounded-3xl overflow-hidden border border-zinc-200 dark:border-zinc-800 flex-1">
          {/* Header */}
          <View className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex-row items-center justify-between">
            <View className="flex-row items-center gap-2 flex-1">
              <View className="p-2 bg-indigo-50 dark:bg-indigo-950/50 rounded-lg">
                <Camera size={16} color="#6366f1" />
              </View>
              <View className="flex-1">
                <Text className="text-sm font-extrabold text-zinc-900 dark:text-white" numberOfLines={1}>
                  QR Scanner
                </Text>
                <Text className="text-[10px] text-zinc-500" numberOfLines={1}>
                  Scan customer details or product SKUs/barcodes
                </Text>
              </View>
            </View>
            <Pressable onPress={onClose} className="p-1.5 bg-zinc-50 dark:bg-zinc-800 rounded-lg">
              <X size={16} color="#a1a1aa" />
            </Pressable>
          </View>

          <View className="p-4 space-y-4 flex-1">
            {scanError ? (
              <View className="p-3 bg-rose-50 dark:bg-rose-950/20 text-rose-600 dark:text-rose-400 rounded-xl flex-row items-center gap-2 border border-rose-100 dark:border-rose-900/40">
                <X size={14} color="#e11d48" />
                <Text className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex-1">{scanError}</Text>
              </View>
            ) : null}

            {/* Camera or simulator frame */}
            {!simulationMode ? (
              <View className="flex-1 bg-black rounded-2xl overflow-hidden border-2 border-indigo-500/30 min-h-[240px]">
                {permission?.granted ? (
                  <CameraView
                    className="flex-1"
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
                    onBarcodeScanned={handleBarcode}
                  />
                ) : (
                  <View className="flex-1 items-center justify-center p-6">
                    <Text className="text-xs font-bold text-white">Camera not ready</Text>
                  </View>
                )}
              </View>
            ) : (
              <View className="flex-1 bg-zinc-900 border border-zinc-800 rounded-2xl items-center justify-center p-6 min-h-[240px]">
                <View className="w-20 h-20 bg-indigo-950/40 border border-indigo-500/30 rounded-xl items-center justify-center">
                  <QrCode size={40} color="#818cf8" />
                </View>
                <Text className="text-xs font-bold text-white mt-3">QR Camera Simulator Active</Text>
                <Text className="text-[10px] text-zinc-400 mt-1 text-center">
                  Use the simulation buttons below to test scanning inputs instantly without a physical camera.
                </Text>
              </View>
            )}

            {scanStatus ? (
              <View className="p-3 bg-emerald-50 dark:bg-emerald-950/20 border border-emerald-100 dark:border-emerald-900/40 rounded-xl flex-row items-center gap-2">
                <Sparkles size={14} color="#10b981" />
                <Text className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex-1">{scanStatus.message}</Text>
              </View>
            ) : null}

            {/* Mode selector */}
            <View className="flex-row items-center justify-between border-t border-zinc-200 dark:border-zinc-800 pt-3">
              <Text className="text-xs font-bold text-zinc-500">Scanner Mode:</Text>
              <View className="flex-row bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg">
                <Pressable
                  onPress={startRealCamera}
                  className={`px-2.5 py-1 rounded-md ${!simulationMode ? "bg-white dark:bg-zinc-700" : ""}`}
                >
                  <Text className={`text-[10px] font-bold ${!simulationMode ? "text-zinc-900 dark:text-white" : "text-zinc-400"}`}>
                    Real Camera
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => setSimulationMode(true)}
                  className={`px-2.5 py-1 rounded-md ${simulationMode ? "bg-white dark:bg-zinc-700" : ""}`}
                >
                  <Text className={`text-[10px] font-bold ${simulationMode ? "text-zinc-900 dark:text-white" : "text-zinc-400"}`}>
                    Demo Simulator
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* Simulators */}
            {simulationMode ? (
              <ScrollView className="space-y-2" contentContainerClassName="pb-2">
                <Text className="text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider">
                  Simulate Scanning Inputs:
                </Text>
                <View className="flex-row flex-wrap gap-2">
                  <SimButton
                    label="Sample Customer QR"
                    sub="Eleanor Vance (JSON)"
                    onPress={() =>
                      processScan(
                        JSON.stringify({
                          type: "customer",
                          name: "Eleanor Vance",
                          phone: "+1 (555) 382-9921",
                          email: "eleanor@vancecorp.co",
                          address: "4820 Broadway Ave, New York, NY",
                        })
                      )
                    }
                  />
                  <SimButton
                    label="Custom Product QR"
                    sub="Premium Subscription (JSON)"
                    onPress={() =>
                      processScan(
                        JSON.stringify({ type: "product", name: "Premium Subscription Setup", price: 299.99, sku: "SUB-PRO-01" })
                      )
                    }
                  />
                  <SimButton label="DB SKU: CONS-01" sub="Consulting Hours (Database)" onPress={() => processScan("CONS-01")} />
                  <SimButton label="DB SKU: PROD-01" sub="Standard Desk Item (Database)" onPress={() => processScan("PROD-01")} />
                </View>
              </ScrollView>
            ) : null}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function SimButton({ label, sub, onPress }: { label: string; sub: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      className="w-[48%] p-2.5 bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700 rounded-xl"
    >
      <Text className="text-[10px] font-bold text-zinc-800 dark:text-zinc-200">{label}</Text>
      <Text className="text-[8px] text-zinc-400 mt-0.5">{sub}</Text>
    </Pressable>
  );
}
