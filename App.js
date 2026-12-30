import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Platform, AppState } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ShoppingCart, Package, BarChart3, Users } from 'lucide-react-native';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { LogBox } from 'react-native';

LogBox.ignoreLogs(['Each child in a list should have a unique "key" prop']);

import { colors } from './src/theme/theme';
import { initDatabase } from './src/db/database';

import CheckoutScreen from './src/screens/CheckoutScreen';
import InventoryScreen from './src/screens/InventoryScreen';
import ReportsScreen from './src/screens/ReportsScreen';
import CustomersScreen from './src/screens/CustomersScreen';
import BarcodeScanScreen from './src/screens/BarcodeScanScreen';
import LockScreen from './src/screens/LockScreen';
import SettingsScreen from './src/screens/SettingsScreen';
import ProfileSettingsScreen from './src/screens/ProfileSettingsScreen';
import HostSessionScreen from './src/screens/HostSessionScreen'; // <-- ADDED IMPORT

import ProductCodesScreen from './src/screens/ProductCodesScreen';
import LoadingAnimation from './src/components/LoadingAnimation';

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function TabIcon({ Icon, focused }) {
  return <Icon size={18} color={focused ? colors.coffee : '#4F5C46'} />;
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarShowLabel: true,
        tabBarStyle: styles.tabBar,
        tabBarActiveTintColor: colors.coffee,
        tabBarInactiveTintColor: colors.mutedText,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '500' },
        tabBarIcon: ({ focused }) => {
          const iconMap = {
            Checkout: ShoppingCart,
            Inventory: Package,
            Reports: BarChart3,
            Customers: Users,
          };
          return <TabIcon Icon={iconMap[route.name]} focused={focused} />;
        },
      })}
    >
      <Tab.Screen name="Checkout" component={CheckoutScreen} />
      <Tab.Screen name="Inventory" component={InventoryScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Customers" component={CustomersScreen} />
    </Tab.Navigator>
  );
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [appState, setAppState] = useState(AppState.currentState);
  const [backgroundTime, setBackgroundTime] = useState(null);

  const [intro, setIntro] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), 1800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    initDatabase()
      .then(() => setReady(true))
      .catch((e) => setError(e.message));

    if (Platform.OS === 'android') {
      try {
        NavigationBar.setVisibilityAsync?.('hidden')?.catch?.(() => { });
        NavigationBar.setBehaviorAsync?.('overlay-swipe')?.catch?.(() => { });
      } catch (e) { }
    }
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      if (appState.match(/inactive|background/) && nextAppState === 'active') {
        if (backgroundTime) {
          const timeInBackground = Date.now() - backgroundTime;
          const threeMinutes = 3 * 60 * 1000;

          if (timeInBackground > threeMinutes) {
            setIsUnlocked(false);
          }
        }
      }
      else if (nextAppState.match(/background/)) {
        setBackgroundTime(Date.now());
      }

      setAppState(nextAppState);
    });

    return () => {
      subscription.remove();
    };
  }, [appState, backgroundTime]);

  if (intro || (!ready && !error)) {
    return <LoadingAnimation />;
  }

  if (!isUnlocked) {
    return <LockScreen onUnlock={() => setIsUnlocked(true)} />;
  }

  if (error) {
    return (
      <View style={styles.centered}>
        <Text style={styles.errorText}>Failed to start database: {error}</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <StatusBar hidden />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="MainTabs" component={MainTabs} />
        <Stack.Screen
          name="BarcodeScan"
          component={BarcodeScanScreen}
          options={{ presentation: 'fullScreenModal' }}
        />
        <Stack.Screen
          name="Settings"
          component={SettingsScreen}
          options={{ presentation: 'card' }}
        />
        <Stack.Screen
          name="ProfileSettings"
          component={ProfileSettingsScreen}
          options={{ presentation: 'card' }}
        />
        <Stack.Screen name="ProductCodes" component={ProductCodesScreen} />
        {/* --- ADDED HOST SESSION ROUTE --- */}
        <Stack.Screen
          name="HostSession"
          component={HostSessionScreen}
          options={{ presentation: 'card' }}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

const styles = StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.gradientBottom },
  errorText: { color: colors.clay, fontSize: 13, textAlign: 'center', paddingHorizontal: 24 },
  tabBar: {
    backgroundColor: colors.navGradientTop,
    borderTopWidth: 0,
    height: 64,
    paddingTop: 6,
    paddingBottom: 8,
  },
});