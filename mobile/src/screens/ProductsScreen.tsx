import React, { useState } from "react";
import { View, Text, ScrollView, TextInput, Alert } from "react-native";
import { Search, Plus, ShoppingBag, Tag } from "lucide-react-native";
import { Screen, Btn, Field, EmptyState, Card } from "../components/ui";
import { useAppStore } from "../store";
import { formatCurrency } from "../utils";

export default function ProductsScreen() {
  const store = useAppStore();
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [price, setPrice] = useState("");
  const [sku, setSku] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegisteredUser = store.user !== null;
  const currency = store.businessProfile.currency || "$";

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await store.addProduct({ name, price: Number(price) || 0, sku });
      setName("");
      setPrice("");
      setSku("");
      setShowAddForm(false);
    } catch (err) {
      Alert.alert("Error", "Failed to add product");
    } finally {
      setLoading(false);
    }
  };

  const filtered = store.products.filter(
    (p) => p.name.toLowerCase().includes(search.toLowerCase()) || (p.sku ? p.sku.toLowerCase().includes(search.toLowerCase()) : false)
  );

  return (
    <Screen>
      <ScrollView className="p-4" contentContainerClassName="pb-10" keyboardShouldPersistTaps="handled">
        {!isRegisteredUser ? (
          <View className="p-4 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-xl mb-4">
            <Text className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Your products and services are saved locally on this device. Sign in to sync across devices.
            </Text>
          </View>
        ) : null}

        <View className="flex-row gap-2">
          <View className="flex-1 relative">
            <View className="absolute left-3 top-3 z-10">
              <Search size={15} color="#a1a1aa" />
            </View>
            <TextInput
              placeholder="Search products by name, SKU..."
              placeholderTextColor="#a1a1aa"
              value={search}
              onChangeText={setSearch}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100"
            />
          </View>
          <Btn onPress={() => setShowAddForm(!showAddForm)} className="px-3">
            <Plus size={16} color="#fafafa" />
            <Text className="text-[10px] font-bold text-white dark:text-zinc-950 ml-1">Add</Text>
          </Btn>
        </View>

        {showAddForm ? (
          <Card className="p-4 mt-3 space-y-3">
            <Text className="font-bold text-sm text-zinc-900 dark:text-white">Create Product Card</Text>
            <Field label="Product / Service Name *" placeholder="e.g. Consulting Hours" value={name} onChangeText={setName} />
            <Field
              label={`Unit Price (${currency}) *`}
              placeholder="0.00"
              value={price}
              onChangeText={setPrice}
              keyboardType="decimal-pad"
            />
            <Field label="SKU / Code" placeholder="e.g. CONSULT-01" value={sku} onChangeText={setSku} autoCapitalize="characters" />
            <View className="flex-row justify-end gap-2 pt-1">
              <Btn variant="secondary" onPress={() => setShowAddForm(false)}>
                <Text className="text-xs text-zinc-700 dark:text-zinc-300">Cancel</Text>
              </Btn>
              <Btn loading={loading} onPress={handleSubmit}>
                <Text className="text-xs font-bold text-white dark:text-zinc-950">Save Product</Text>
              </Btn>
            </View>
          </Card>
        ) : null}

        {filtered.length === 0 ? (
          <View className="mt-4">
            <EmptyState
              icon={<ShoppingBag size={30} color="#a1a1aa" />}
              title="No Products Added"
              subtitle="Get started by tapping 'Add Product / Service'."
            />
          </View>
        ) : (
          filtered.map((prod) => (
            <Card key={prod.productId} className="p-4 mt-3 flex-row items-center justify-between">
              <View className="flex-row items-center gap-3 flex-1">
                <View className="w-10 h-10 bg-zinc-100 dark:bg-zinc-800 rounded-lg items-center justify-center">
                  <ShoppingBag size={18} color="#52525b" />
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-zinc-900 dark:text-white" numberOfLines={1}>
                    {prod.name}
                  </Text>
                  {prod.sku ? (
                    <Text className="text-[9px] text-zinc-400 flex-row items-center gap-0.5">
                      <Tag size={10} color="#a1a1aa" /> SKU: {prod.sku}
                    </Text>
                  ) : null}
                </View>
              </View>
              <View className="items-end ml-2">
                <Text className="text-xs font-extrabold text-zinc-900 dark:text-zinc-100">
                  {formatCurrency(prod.price, currency)}
                </Text>
                <Text className="text-[9px] text-zinc-400">unit price</Text>
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
