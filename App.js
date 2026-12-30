import React, { useEffect, useState } from 'react';
import { View, Text, ActivityIndicator, StyleSheet, Platform, AppState } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ShoppingCart, Package, BarChart3, Users } from 'lucide-react-native';
import { StatusBar } from 'expo-status-bar';
import * as NavigationBar from 'expo-navigation-bar';
import { LogBox } from 'react-native';

LogBox.ignoreLogs(['Each child in a list should have a unique "key" prop']);

import { ThemeProvider, useTheme, useThemeStyles } from './src/theme/ThemeContext';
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

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function TabIcon({ Icon, focused }) {
  const { colors } = useTheme();
  return <Icon size={18} color={focused ? colors.coffee : colors.mutedText} />;
}

function MainTabs() {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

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

function AppInner() {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState(null);
  const [isUnlocked, setIsUnlocked] = useState(false);

  const [appState, setAppState] = useState(AppState.currentState);
  const [backgroundTime, setBackgroundTime] = useState(null);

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

  if (!ready) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={colors.coffee} />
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

export default function App() {
  return (
    <ThemeProvider>
      <AppInner />
    </ThemeProvider>
  );
}

const createStyles = (c) => StyleSheet.create({
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.gradientBottom },
  errorText: { color: c.clay, fontSize: 13, textAlign: 'center', paddingHorizontal: 24 },
  tabBar: {
    backgroundColor: c.navGradientTop,
    borderTopWidth: 0,
    height: 64,
    paddingTop: 6,
    paddingBottom: 8,
  },
});
