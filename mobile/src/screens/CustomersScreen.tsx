import React, { useState } from "react";
import { View, Text, ScrollView, TextInput, Alert } from "react-native";
import { Search, UserPlus, Phone, Mail, MapPin, Users } from "lucide-react-native";
import { Screen, Btn, Field, EmptyState, Card } from "../components/ui";
import { useAppStore } from "../store";

export default function CustomersScreen() {
  const store = useAppStore();
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [loading, setLoading] = useState(false);

  const isRegisteredUser = store.user !== null;

  const handleSubmit = async () => {
    if (!name.trim()) return;
    setLoading(true);
    try {
      await store.addCustomer({ name, phone, email, address });
      setName("");
      setPhone("");
      setEmail("");
      setAddress("");
      setShowAddForm(false);
    } catch (err) {
      Alert.alert("Error", "Failed to add customer");
    } finally {
      setLoading(false);
    }
  };

  const filtered = store.customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone ? c.phone.includes(search) : false)
  );

  return (
    <Screen>
      <ScrollView className="p-4" contentContainerClassName="pb-10" keyboardShouldPersistTaps="handled">
        {!isRegisteredUser ? (
          <View className="p-4 bg-zinc-50 dark:bg-zinc-900/50 border border-zinc-200 dark:border-zinc-800 rounded-xl mb-4">
            <Text className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Your customer list is saved locally on this device. Sign in to sync across devices.
            </Text>
          </View>
        ) : null}

        <View className="flex-row gap-2">
          <View className="flex-1 relative">
            <View className="absolute left-3 top-3 z-10">
              <Search size={15} color="#a1a1aa" />
            </View>
            <TextInput
              placeholder="Search customer by name, email, tel..."
              placeholderTextColor="#a1a1aa"
              value={search}
              onChangeText={setSearch}
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-white dark:bg-zinc-900/60 border border-zinc-200 dark:border-zinc-800 rounded-xl text-zinc-900 dark:text-zinc-100"
            />
          </View>
          <Btn onPress={() => setShowAddForm(!showAddForm)} className="px-3">
            <UserPlus size={16} color="#fafafa" />
            <Text className="text-[10px] font-bold text-white dark:text-zinc-950 ml-1">Add</Text>
          </Btn>
        </View>

        {showAddForm ? (
          <Card className="p-4 mt-3 space-y-3">
            <Text className="font-bold text-sm text-zinc-900 dark:text-white">Create Customer Card</Text>
            <Field label="Customer / Company Name *" placeholder="Acme Corporation" value={name} onChangeText={setName} />
            <Field label="Contact Phone" placeholder="+1 (555) 123-4567" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
            <Field label="Billing Email" placeholder="finance@acme.com" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" />
            <Field label="Address" placeholder="500 Enterprise Pkwy" value={address} onChangeText={setAddress} />
            <View className="flex-row justify-end gap-2 pt-1">
              <Btn variant="secondary" onPress={() => setShowAddForm(false)}>
                <Text className="text-xs text-zinc-700 dark:text-zinc-300">Cancel</Text>
              </Btn>
              <Btn loading={loading} onPress={handleSubmit}>
                <Text className="text-xs font-bold text-white dark:text-zinc-950">Save Customer</Text>
              </Btn>
            </View>
          </Card>
        ) : null}

        {filtered.length === 0 ? (
          <View className="mt-4">
            <EmptyState
              icon={<Users size={30} color="#a1a1aa" />}
              title="No Customers Added"
              subtitle="Get started by tapping 'Add New Customer'."
            />
          </View>
        ) : (
          filtered.map((cust) => (
            <Card key={cust.customerId} className="p-4 mt-3 space-y-2">
              <View className="flex-row items-center gap-3">
                <View className="w-10 h-10 bg-zinc-100 dark:bg-zinc-800 rounded-xl items-center justify-center">
                  <Text className="font-bold text-sm text-zinc-800 dark:text-zinc-200 uppercase">
                    {cust.name.slice(0, 2)}
                  </Text>
                </View>
                <View className="flex-1">
                  <Text className="text-sm font-bold text-zinc-900 dark:text-white" numberOfLines={1}>
                    {cust.name}
                  </Text>
                  <Text className="text-[10px] text-zinc-400">ID: {cust.customerId}</Text>
                </View>
              </View>

              <View className="space-y-1 pt-2 border-t border-zinc-100 dark:border-zinc-800/60">
                {cust.phone ? (
                  <View className="flex-row items-center gap-2">
                    <Phone size={12} color="#a1a1aa" />
                    <Text className="text-[11px] text-zinc-600 dark:text-zinc-400 flex-1">{cust.phone}</Text>
                  </View>
                ) : null}
                {cust.email ? (
                  <View className="flex-row items-center gap-2">
                    <Mail size={12} color="#a1a1aa" />
                    <Text className="text-[11px] text-zinc-600 dark:text-zinc-400 flex-1">{cust.email}</Text>
                  </View>
                ) : null}
                {cust.address ? (
                  <View className="flex-row items-center gap-2">
                    <MapPin size={12} color="#a1a1aa" />
                    <Text className="text-[11px] text-zinc-600 dark:text-zinc-400 flex-1">{cust.address}</Text>
                  </View>
                ) : null}
              </View>
            </Card>
          ))
        )}
      </ScrollView>
    </Screen>
  );
}
