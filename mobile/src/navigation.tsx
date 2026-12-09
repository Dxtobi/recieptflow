import { useState } from "react";
import { Pressable, Text } from "react-native";
import { createNativeStackNavigator, NativeStackNavigationProp } from "@react-navigation/native-stack";
import { createBottomTabNavigator, BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation, CompositeNavigationProp } from "@react-navigation/native";
import { Home, LayoutDashboard, PlusCircle, History, MoreHorizontal } from "lucide-react-native";
import { useTheme } from "./theme";
import type { Receipt } from "./types";
import AuthScreen from "./screens/AuthScreen";
import DashboardScreen from "./screens/DashboardScreen";
import CreateReceiptScreen from "./screens/CreateReceiptScreen";
import HistoryScreen from "./screens/HistoryScreen";
import CustomersScreen from "./screens/CustomersScreen";
import ProductsScreen from "./screens/ProductsScreen";
import SettingsScreen from "./screens/SettingsScreen";
import MoreScreen from "./screens/MoreScreen";
import PreviewScreen from "./screens/PreviewScreen";
import HomeScreen from "./screens/HomeScreen";
import { GuideSheet, OnboardingScreen, WelcomeScreen } from "./screens/OnboardingScreens";
import { hasSeenOnboarding, markOnboardingDone, useAppStore } from "./store";

export type RootStackParamList = {
  Welcome: undefined;
  Onboarding: undefined;
  Auth: { mode?: "login" | "register" };
  Tabs: undefined;
  Preview: { receipt: Receipt };
  Customers: undefined;
  Products: undefined;
  Settings: undefined;
};

export type RootStackNavigationProp = NativeStackNavigationProp<RootStackParamList>;

export type AppTabParamList = {
  Home: undefined;
  Create: { mode?: "quick" | "detailed" } | undefined;
  History: undefined;
  More: undefined;
  Dashboard: undefined;
};

export type TabNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<AppTabParamList>,
  NativeStackNavigationProp<RootStackParamList>
>;

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator<AppTabParamList>();

function TabsNavigator() {
  const { theme } = useTheme();
  const dark = theme === "dark";
  const accent = dark ? "#818cf8" : "#4f46e5";

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: true,
        tabBarActiveTintColor: accent,
        tabBarInactiveTintColor: "#a1a1aa",
        tabBarStyle: {
          backgroundColor: dark ? "#09090b" : "#ffffff",
          borderTopColor: dark ? "#27272a" : "#e4e4e7",
        },
        headerStyle: { backgroundColor: dark ? "#09090b" : "#ffffff" },
        headerTitleStyle: { color: dark ? "#fafafa" : "#18181b", fontSize: 15, fontWeight: "800" },
        headerShadowVisible: false,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: "Home",
          headerShown: false,
          tabBarLabel: "Home",
          tabBarIcon: ({ color, size }) => <Home size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Create"
        component={CreateReceiptScreen}
        options={{
          title: "New Receipt",
          tabBarLabel: "Create",
          tabBarIcon: ({ color, size }) => <PlusCircle size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="History"
        component={HistoryScreen}
        options={{
          title: "Receipts",
          tabBarLabel: "Receipts",
          tabBarIcon: ({ color, size }) => <History size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="More"
        component={MoreScreen}
        options={{
          title: "More",
          tabBarLabel: "More",
          tabBarIcon: ({ color, size }) => <MoreHorizontal size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Dashboard"
        component={DashboardScreen}
        options={{
          title: "Dashboard",
          tabBarButton: () => null,
        }}
      />
    </Tab.Navigator>
  );
}

function HeaderBack() {
  const navigation = useNavigation();
  return (
    <Pressable onPress={() => navigation.goBack()} className="px-3 py-1">
      <Text className="text-sm font-bold text-zinc-900 dark:text-white">← Back</Text>
    </Pressable>
  );
}

export default function RootNavigator({ initialRoute = "Welcome" }: { initialRoute?: "Welcome" | "Tabs" }) {
  const { theme } = useTheme();
  const dark = theme === "dark";
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [guideVisible, setGuideVisible] = useState(false);

  const startAsGuest = async (navigation: RootStackNavigationProp) => {
    await markOnboardingDone();
    await useAppStore.getState().setGuestMode(true);
    navigation.replace("Tabs");
  };

  const goToSignIn = async (navigation: RootStackNavigationProp) => {
    await markOnboardingDone();
    setAuthMode("login");
    navigation.navigate("Auth", { mode: "login" });
  };

  return (
    <>
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: dark ? "#09090b" : "#f9fafb" },
        }}
      >
        <Stack.Screen name="Welcome">
          {(props) => (
            <WelcomeScreen
              onStart={async () => {
                if (await hasSeenOnboarding()) {
                  await startAsGuest(props.navigation);
                } else {
                  props.navigation.navigate("Onboarding");
                }
              }}
              onGuide={() => setGuideVisible(true)}
              onSignIn={() => goToSignIn(props.navigation)}
            />
          )}
        </Stack.Screen>

        <Stack.Screen name="Onboarding">
          {(props) => (
            <OnboardingScreen
              onFinish={() => startAsGuest(props.navigation)}
              onSkip={() => startAsGuest(props.navigation)}
              onSignIn={() => goToSignIn(props.navigation)}
            />
          )}
        </Stack.Screen>

        <Stack.Screen name="Auth">
          {(props) => (
            <AuthScreen
              mode={props.route.params?.mode || authMode}
              onModeChange={setAuthMode}
              onSuccess={() => props.navigation.replace("Tabs")}
              onBack={() => props.navigation.goBack()}
            />
          )}
        </Stack.Screen>

        <Stack.Screen name="Tabs" component={TabsNavigator} />

        <Stack.Screen name="Preview" options={{ presentation: "fullScreenModal", animation: "slide_from_bottom" }}>
          {(props) => <PreviewScreen receipt={props.route.params.receipt} onClose={() => props.navigation.goBack()} />}
        </Stack.Screen>

        <Stack.Screen
          name="Customers"
          options={{ headerShown: true, title: "Customers Directory", headerLeft: () => <HeaderBack /> }}
        >
          {() => <CustomersScreen />}
        </Stack.Screen>
        <Stack.Screen
          name="Products"
          options={{ headerShown: true, title: "Products & Services", headerLeft: () => <HeaderBack /> }}
        >
          {() => <ProductsScreen />}
        </Stack.Screen>
        <Stack.Screen
          name="Settings"
          options={{ headerShown: true, title: "Business Settings", headerLeft: () => <HeaderBack /> }}
        >
          {() => <SettingsScreen />}
        </Stack.Screen>
      </Stack.Navigator>
      <GuideSheet visible={guideVisible} onClose={() => setGuideVisible(false)} />
    </>
  );
}
