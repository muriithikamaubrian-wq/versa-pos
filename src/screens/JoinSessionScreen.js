import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Linking } from 'react-native';
import { ArrowLeft, Wifi, CheckCircle, Loader } from 'lucide-react-native';
import { colors } from '../theme/theme';
import NetworkService from '../utils/NetworkService';

export default function JoinSessionScreen({ navigation, route }) {
  const [isConnecting, setIsConnecting] = useState(true);
  const [error, setError] = useState(null);

  const scannedData = route.params?.scannedData;

  let parsedData = null;
  try {
    parsedData = typeof scannedData === 'string' ? JSON.parse(scannedData) : scannedData;
  } catch (e) {
    // Invalid JSON
  }

  const isValid = parsedData && parsedData.app === 'versa' && parsedData.ip;

  // Auto-connect the moment the screen loads
  useEffect(() => {
    if (!isValid) {
      setIsConnecting(false);
      setError('Invalid QR Code');
      return;
    }

    setIsConnecting(true);

    NetworkService.connectToHost(
      parsedData.ip,
      parseInt(parsedData.port),
      (data) => {
        // Handle incoming data from host later
        console.log('Received data from host:', data);
      },
      () => {
        // On Success
        setIsConnecting(false);
        Alert.alert('Connected', `You have joined ${parsedData.hostName || 'the host'}'s session.`);
        // Navigate straight to Checkout
        navigation.navigate('MainTabs', { screen: 'Checkout' });
      },
      (err) => {
        // On Error
        setIsConnecting(false);
        setError('Connection Failed. Make sure you are connected to the Host\'s Wi-Fi hotspot.');
        console.log('Connection error:', err);
      }
    );
  }, []);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <ArrowLeft size={24} color={colors.bodyText} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Joining Session</Text>
        <View style={{ width: 24 }} />
      </View>

      <View style={styles.card}>
        {isConnecting && isValid ? (
          <>
            <ActivityIndicator size="large" color={colors.coffee} style={{ marginBottom: 20 }} />
            <Text style={styles.title}>Connecting...</Text>
            <Text style={styles.subtitle}>
              Linking to Host at {parsedData?.ip}:{parsedData?.port}. Please ensure you are connected to their Wi-Fi hotspot.
            </Text>
          </>
        ) : error ? (
          <>
            <Wifi size={50} color="#EF4444" style={{ marginBottom: 20 }} />
            <Text style={styles.title}>Connection Failed</Text>
            <Text style={styles.subtitle}>{error}</Text>

            <TouchableOpacity style={styles.actionButton} onPress={() => navigation.navigate('MainTabs', { screen: 'Settings' })}>
              <Text style={styles.actionButtonText}>Back to Settings</Text>
            </TouchableOpacity>
          </>
        ) : (
          // Invalid QR state
          <>
            <Wifi size={50} color="#EF4444" style={{ marginBottom: 20 }} />
            <Text style={styles.title}>Invalid QR Code</Text>
            <Text style={styles.subtitle}>
              This QR code does not contain valid Versa POS hosting information.
            </Text>
            <TouchableOpacity style={styles.actionButton} onPress={() => navigation.goBack()}>
              <Text style={styles.actionButtonText}>Go Back</Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.gradientBottom },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: colors.bodyText },
  card: {
    backgroundColor: colors.cardBgSolid,
    marginHorizontal: 20,
    borderRadius: 24,
    padding: 30,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
    flex: 1,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.cardBorder
  },
  title: { fontSize: 20, fontWeight: '700', color: colors.bodyText, marginBottom: 8 },
  subtitle: { fontSize: 13, color: colors.mutedText, textAlign: 'center', lineHeight: 18, marginBottom: 30 },
  actionButton: { backgroundColor: colors.coffee, paddingVertical: 14, paddingHorizontal: 24, borderRadius: 16, width: '100%', alignItems: 'center' },
  actionButtonText: { color: colors.gradientBottom, fontSize: 14, fontWeight: '700', textAlign: 'center' }
});