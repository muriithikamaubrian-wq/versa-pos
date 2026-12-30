import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, Linking, ScrollView } from 'react-native';
import { ArrowLeft, Wifi, ScanLine, LogOut, Users, Smartphone, Server } from 'lucide-react-native';
import QRCode from 'react-native-qrcode-svg';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { setScanHandler } from '../utils/scanBridge';
import NetworkService from '../utils/NetworkService'; // Import the service

export default function HostSessionScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [ipAddress, setIpAddress] = useState('192.168.43.1'); // Default Android Hotspot IP
  const [port] = useState('8080');
  const [sessionMode, setSessionMode] = useState('idle');
  const [connectedDevices, setConnectedDevices] = useState([]);
  const [hostInfo, setHostInfo] = useState(null);
  // Generated ONCE when hosting starts, so the QR on screen stays stable
  // for the whole session (it used to regenerate a new sessionId on every
  // re-render, e.g. whenever a terminal joined).
  const [sessionPayload, setSessionPayload] = useState(null);

  const generateQrPayload = () => {
    const sessionId = Math.random().toString(36).substring(2, 8);
    return JSON.stringify({
      app: 'versa',
      ip: ipAddress,
      port: port,
      sessionId: sessionId,
      hostName: 'Main Till'
    });
  };

  const startHosting = () => {
    if (!ipAddress) {
      Alert.alert('IP Required', 'Please enter your network IP address.');
      return;
    }

    // Start the local TCP Server
    NetworkService.startServer(parseInt(port), (clientIp) => {
      // On Client Connected
      setConnectedDevices(prev => [...prev, { id: clientIp, name: `Cashier (${clientIp})`, role: 'Cashier' }]);
    }, (data) => {
      // On Data Received from Client (e.g., a new sale)
      console.log('Received sale from client:', data);
    });

    setSessionPayload(generateQrPayload());
    setSessionMode('hosting');
    setConnectedDevices([]);
    Alert.alert('Server Active', 'Other devices can now scan your QR code.');
  };

  const joinSession = () => {
    setScanHandler((data) => {
      try {
        const parsed = JSON.parse(data);
        if (parsed.app === 'versa' && parsed.ip) {

          // Connect to the Host's Server via TCP
          NetworkService.connectToHost(parsed.ip, parseInt(parsed.port),
            (data) => {
              // On Data Received from Host (e.g., inventory updates)
              console.log('Received data from host:', data);
            },
            () => {
              // On Connected
              setHostInfo(parsed);
              setSessionMode('joined');
              Alert.alert('Connected', `You have joined ${parsed.hostName}'s session.`);
            },
            (error) => {
              Alert.alert('Connection Failed', 'Could not reach the host. Make sure both phones are on the same hotspot.');
            }
          );

        } else {
          Alert.alert('Invalid QR', 'This is not a Versa terminal QR code.');
        }
      } catch (e) {
        Alert.alert('Invalid QR', 'Could not read the session code.');
      }
    });
    navigation.navigate('BarcodeScan', { mode: 'join_session' });
  };

  const endSession = () => {
    if (sessionMode === 'hosting') {
      NetworkService.stopServer();
    } else if (sessionMode === 'joined') {
      NetworkService.disconnectFromHost();
    }

    setSessionMode('idle');
    setConnectedDevices([]);
    setHostInfo(null);
    setSessionPayload(null);
    Alert.alert('Disconnected', 'You have left the session.');
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <ArrowLeft size={24} color={colors.bodyText} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Multi-Terminal</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>

        {sessionMode === 'idle' && (
          <>
            <View style={styles.card}>
              <Server size={32} color={colors.coffee} />
              <Text style={styles.cardTitle}>Host a Session</Text>
              <Text style={styles.cardSubtext}>
                Turn on your Mobile Hotspot, then start hosting. Other devices can scan your QR code to connect.
              </Text>

              <Text style={styles.label}>Your Hotspot IP Address</Text>
              <TextInput
                style={styles.ipInput}
                value={ipAddress}
                onChangeText={setIpAddress}
                placeholder="e.g. 192.168.43.1"
                placeholderTextColor={colors.mutedText}
              />

              {/* Open Hotspot Settings Button */}
              <TouchableOpacity
                style={[styles.actionBtn, { backgroundColor: colors.disabledBg, marginBottom: 12 }]}
                onPress={() => Linking.openSettings()}
              >
                <Text style={[styles.btnText, { color: colors.ink }]}>Open Hotspot Settings</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.actionBtn} onPress={startHosting}>
                <Text style={styles.btnText}>Start Hosting</Text>
              </TouchableOpacity>
            </View>

            <View style={[styles.card, { backgroundColor: colors.sage }]}>
              <Smartphone size={32} color={colors.gradientBottom} />
              <Text style={styles.cardTitle}>Join a Session</Text>
              <Text style={styles.cardSubtext}>
                Connect to the Host's Hotspot Wi-Fi, then scan their QR code to connect to their till.
              </Text>
              <TouchableOpacity style={[styles.actionBtn, { backgroundColor: colors.coffee }]} onPress={joinSession}>
                <Text style={styles.btnText}>Scan to Join</Text>
              </TouchableOpacity>
            </View>
          </>
        )}

        {sessionMode === 'hosting' && (
          <View style={styles.activeCard}>
            <Text style={styles.activeTitle}>Session Active</Text>
            <View style={styles.qrContainer}>
              <QRCode value={sessionPayload || generateQrPayload()} size={200} color={colors.ink} backgroundColor={colors.cardBgSolid} />
            </View>
            <Text style={styles.activeIP}>Connected via: {ipAddress}:{port}</Text>

            <View style={styles.connectedSection}>
              <View style={styles.connectedHeader}>
                <Users size={16} color={colors.bodyText} />
                <Text style={styles.connectedTitle}>Connected Terminals ({connectedDevices.length})</Text>
              </View>

              {connectedDevices.length === 0 ? (
                <Text style={styles.emptyText}>Waiting for devices to join...</Text>
              ) : (
                connectedDevices.map((device) => (
                  <View key={device.id} style={styles.deviceRow}>
                    <View style={[styles.deviceDot, { backgroundColor: colors.forest }]} />
                    <Text style={styles.deviceName}>{device.name}</Text>
                    <Text style={styles.deviceRole}>{device.role}</Text>
                  </View>
                ))
              )}
            </View>

            <TouchableOpacity style={styles.stopBtn} onPress={endSession}>
              <LogOut size={18} color={colors.textInverse} />
              <Text style={styles.stopBtnText}>End Session</Text>
            </TouchableOpacity>
          </View>
        )}

        {sessionMode === 'joined' && (
          <View style={styles.activeCard}>
            <Wifi size={48} color={colors.forest} />
            <Text style={styles.activeTitle}>Connected as Client</Text>
            <Text style={styles.activeIP}>Host: {hostInfo?.hostName}</Text>
            <Text style={styles.activeIP}>IP: {hostInfo?.ip}:{hostInfo?.port}</Text>

            <View style={[styles.connectedSection, { backgroundColor: colors.cardBgSolid }]}>
              <Text style={styles.restrictedTitle}>Your Permissions:</Text>
              <Text style={styles.restrictedText}>✓ Make Sales</Text>
              <Text style={styles.restrictedText}>✗ Edit Inventory</Text>
              <Text style={styles.restrictedText}>✗ View All Reports</Text>
            </View>

            <TouchableOpacity style={styles.stopBtn} onPress={endSession}>
              <LogOut size={18} color={colors.textInverse} />
              <Text style={styles.stopBtnText}>Leave Session</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>
    </View>
  );
}

const createStyles = (c) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.gradientBottom },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: c.bodyText },
  card: { backgroundColor: c.cardBg, borderRadius: 20, padding: 24, width: '100%', alignItems: 'center', marginBottom: 20, borderWidth: 1, borderColor: c.borderGlass },
  cardTitle: { fontSize: 18, fontWeight: '700', color: c.ink, marginTop: 12 },
  cardSubtext: { fontSize: 13, color: c.mutedText, textAlign: 'center', marginTop: 8, marginBottom: 16 },
  label: { fontSize: 11, textTransform: 'uppercase', color: c.mutedText, fontWeight: '600', marginBottom: 6, alignSelf: 'flex-start' },
  ipInput: {
    width: '100%',
    backgroundColor: c.surfaceInput,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: c.ink,
    borderWidth: 1,
    borderColor: c.cardBorder,
    marginBottom: 16,
    fontFamily: 'monospace'
  },
  actionBtn: { backgroundColor: c.forest, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, width: '100%', alignItems: 'center' },
  btnText: { color: c.gradientBottom, fontSize: 15, fontWeight: '700' },

  activeCard: { backgroundColor: c.cardBg, borderRadius: 20, padding: 24, width: '100%', alignItems: 'center', marginTop: 20, borderWidth: 1, borderColor: c.borderGlass },
  activeTitle: { fontSize: 20, fontWeight: '700', color: c.ink, marginBottom: 20 },
  qrContainer: { padding: 16, backgroundColor: c.cardBgSolid, borderRadius: 16 },
  activeIP: { fontSize: 14, fontWeight: '600', color: c.coffee, marginTop: 16 },

  connectedSection: { width: '100%', marginTop: 24, padding: 16, backgroundColor: c.surfaceGlass, borderRadius: 12 },
  connectedHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  connectedTitle: { fontSize: 14, fontWeight: '700', color: c.bodyText },
  emptyText: { fontSize: 13, color: c.mutedText, textAlign: 'center', paddingVertical: 8 },
  deviceRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
  deviceDot: { width: 10, height: 10, borderRadius: 5 },
  deviceName: { flex: 1, fontSize: 14, color: c.ink, fontWeight: '600' },
  deviceRole: { fontSize: 12, color: c.mutedText, backgroundColor: c.chipBg, paddingHorizontal: 8, paddingVertical: 2, borderRadius: 10, overflow: 'hidden' },

  stopBtn: { flexDirection: 'row', backgroundColor: c.error, paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, alignItems: 'center', gap: 8, marginTop: 24, width: '100%', justifyContent: 'center' },
  stopBtnText: { color: c.textInverse, fontSize: 15, fontWeight: '700' },

  restrictedTitle: { fontSize: 12, fontWeight: '700', color: c.mutedText, marginBottom: 8, textTransform: 'uppercase' },
  restrictedText: { fontSize: 14, color: c.ink, marginBottom: 4 }
});
