import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Switch } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import * as LocalAuthentication from 'expo-local-authentication';
import { ArrowLeft, ShieldCheck, KeyRound, Fingerprint, Wifi, User } from 'lucide-react-native';

import { colors } from '../theme/theme';

const BACKUP_KEY = 'versa_backup_hash';
const LOGIN_KEY = 'versa_login_hash';
const BIO_KEY = 'versa_bio_enabled';

async function hashPin(str) {
  return await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, str);
}

export default function SettingsScreen({ navigation }) {
  const [activeTab, setActiveTab] = useState('pin');
  const [isBiometricEnabled, setIsBiometricEnabled] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);

  const [currentMasterForPin, setCurrentMasterForPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmNewPin, setConfirmNewPin] = useState('');

  const [currentMaster, setCurrentMaster] = useState('');
  const [newMaster, setNewMaster] = useState('');
  const [confirmNewMaster, setConfirmNewMaster] = useState('');

  useEffect(() => {
    checkBiometricSupport();
  }, []);

  async function checkBiometricSupport() {
    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      const isSupported = compatible && enrolled;
      setIsBiometricSupported(isSupported);
      const savedPref = await SecureStore.getItemAsync(BIO_KEY);
      setIsBiometricEnabled(isSupported ? savedPref === 'true' : false);
    } catch (e) {
      console.log("Biometric check error", e);
    }
  }

  async function toggleBiometric(val) {
    if (val && !isBiometricSupported) {
      Alert.alert("Not Supported", "Your device does not have a fingerprint or face scanner set up.");
      return;
    }
    setIsBiometricEnabled(val);
    await SecureStore.setItemAsync(BIO_KEY, val ? 'true' : 'false');
  }

  async function handleUpdateLoginPin() {
    if (currentMasterForPin.length !== 6) return Alert.alert("Error", "Enter your 6-digit Master Code first.");
    if (newPin.length < 4) return Alert.alert("Error", "New PIN must be at least 4 digits.");
    if (newPin !== confirmNewPin) return Alert.alert("Error", "New PINs do not match.");
    const savedMaster = await SecureStore.getItemAsync(BACKUP_KEY);
    if (await hashPin(currentMasterForPin) !== savedMaster) return Alert.alert("Unauthorized", "Incorrect Master Code.");
    await SecureStore.setItemAsync(LOGIN_KEY, await hashPin(newPin));
    Alert.alert("Success", "Login PIN updated!");
    setCurrentMasterForPin(''); setNewPin(''); setConfirmNewPin('');
  }

  async function handleUpdateMasterCode() {
    if (currentMaster.length !== 6) return Alert.alert("Error", "Enter your current 6-digit Master Code.");
    if (newMaster.length !== 6) return Alert.alert("Error", "New Master Code must be exactly 6 digits.");
    if (newMaster !== confirmNewMaster) return Alert.alert("Error", "New codes do not match.");
    const savedMaster = await SecureStore.getItemAsync(BACKUP_KEY);
    if (await hashPin(currentMaster) !== savedMaster) return Alert.alert("Unauthorized", "Incorrect current Master Code.");
    await SecureStore.setItemAsync(BACKUP_KEY, await hashPin(newMaster));
    Alert.alert("Success", "Master Code updated! Don't forget this one.");
    setCurrentMaster(''); setNewMaster(''); setConfirmNewMaster('');
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}><ArrowLeft size={24} color={colors.bodyText} /></TouchableOpacity>
        <Text style={styles.headerTitle}>Security Settings</Text>
        <View style={{ width: 24 }} />
      </View>

      <TouchableOpacity style={styles.bioCard} onPress={() => navigation.navigate('ProfileSettings')}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <User size={22} color={colors.coffee} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bioTitle}>Profile Settings</Text>
              <Text style={styles.bioSubtext}>Add or edit the people using this till</Text>
            </View>
          </View>
          <Text style={{ fontSize: 20, color: colors.mutedText }}>›</Text>
        </View>
      </TouchableOpacity>

      <View style={styles.bioCard}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <Fingerprint size={22} color={isBiometricSupported ? colors.coffee : colors.mutedText} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bioTitle}>Fingerprint / Face Unlock</Text>
              <Text style={styles.bioSubtext}>
                {isBiometricSupported ? "Log in quickly without typing your PIN" : "Not available or not set up on this device"}
              </Text>
            </View>
          </View>
          <Switch
            trackColor={{ false: "#E0E0E0", true: colors.coffee }}
            thumbColor="#FFFFFF"
            ios_backgroundColor="#E0E0E0"
            onValueChange={toggleBiometric}
            value={isBiometricEnabled}
            disabled={!isBiometricSupported}
          />
        </View>
      </View>

      <TouchableOpacity style={styles.bioCard} onPress={() => navigation.navigate('HostSession')}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 }}>
            <Wifi size={22} color={colors.coffee} />
            <View style={{ flex: 1 }}>
              <Text style={styles.bioTitle}>Multi-Terminal Connection</Text>
              <Text style={styles.bioSubtext}>Host a session to connect another device</Text>
            </View>
          </View>
          <Text style={{ fontSize: 20, color: colors.mutedText }}>›</Text>
        </View>
      </TouchableOpacity>

      <View style={styles.tabRow}>
        <TouchableOpacity style={[styles.tab, activeTab === 'pin' && styles.tabActive]} onPress={() => setActiveTab('pin')}>
          <KeyRound size={16} color={activeTab === 'pin' ? colors.gradientBottom : colors.mutedText} />
          <Text style={[styles.tabText, activeTab === 'pin' && styles.tabTextActive]}>Login PIN</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.tab, activeTab === 'master' && styles.tabActive]} onPress={() => setActiveTab('master')}>
          <ShieldCheck size={16} color={activeTab === 'master' ? colors.gradientBottom : colors.mutedText} />
          <Text style={[styles.tabText, activeTab === 'master' && styles.tabTextActive]}>Master Code</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {activeTab === 'pin' ? (
          <>
            <Text style={styles.label}>Verify Master Code</Text>
            <TextInput style={styles.input} value={currentMasterForPin} onChangeText={setCurrentMasterForPin} keyboardType="numeric" maxLength={6} placeholder="6-digit Master Code" secureTextEntry />
            <Text style={styles.label}>New Login PIN</Text>
            <TextInput style={styles.input} value={newPin} onChangeText={setNewPin} keyboardType="numeric" maxLength={6} placeholder="New 4-6 digit PIN" secureTextEntry />
            <Text style={styles.label}>Confirm New PIN</Text>
            <TextInput style={styles.input} value={confirmNewPin} onChangeText={setConfirmNewPin} keyboardType="numeric" maxLength={6} placeholder="Confirm new PIN" secureTextEntry onSubmitEditing={handleUpdateLoginPin} />
            <TouchableOpacity style={styles.saveBtn} onPress={handleUpdateLoginPin}><Text style={styles.saveBtnText}>Update Login PIN</Text></TouchableOpacity>
          </>
        ) : (
          <>
            <Text style={styles.label}>Current Master Code</Text>
            <TextInput style={styles.input} value={currentMaster} onChangeText={setCurrentMaster} keyboardType="numeric" maxLength={6} placeholder="Current 6-digit code" secureTextEntry />
            <Text style={styles.label}>New Master Code</Text>
            <TextInput style={styles.input} value={newMaster} onChangeText={setNewMaster} keyboardType="numeric" maxLength={6} placeholder="New 6-digit code" secureTextEntry />
            <Text style={styles.label}>Confirm New Master Code</Text>
            <TextInput style={styles.input} value={confirmNewMaster} onChangeText={setConfirmNewMaster} keyboardType="numeric" maxLength={6} placeholder="Confirm new code" secureTextEntry onSubmitEditing={handleUpdateMasterCode} />
            <TouchableOpacity style={styles.saveBtn} onPress={handleUpdateMasterCode}><Text style={styles.saveBtnText}>Update Master Code</Text></TouchableOpacity>
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.gradientBottom },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 16, paddingBottom: 12 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: colors.bodyText },
  bioCard: { backgroundColor: colors.cardBg, marginHorizontal: 20, borderRadius: 16, padding: 16, marginBottom: 16, borderWidth: 1, borderColor: colors.cardBorder },
  bioTitle: { fontSize: 15, fontWeight: '600', color: colors.ink },
  bioSubtext: { fontSize: 12, color: colors.mutedText, marginTop: 2 },
  tabRow: { flexDirection: 'row', backgroundColor: colors.cardBg, marginHorizontal: 20, borderRadius: 16, padding: 4, marginBottom: 20, borderWidth: 1, borderColor: colors.cardBorder },
  tab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingVertical: 12, borderRadius: 12 },
  tabActive: { backgroundColor: colors.forest },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.mutedText },
  tabTextActive: { color: colors.gradientBottom },
  content: { paddingHorizontal: 20 },
  label: { fontSize: 12, fontWeight: '600', color: colors.mutedText, marginTop: 16, marginBottom: 6, textTransform: 'uppercase' },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, textAlign: 'center', letterSpacing: 4, color: colors.ink },
  saveBtn: { backgroundColor: colors.coffee, paddingVertical: 16, borderRadius: 16, alignItems: 'center', marginTop: 30, marginBottom: 40 },
  saveBtnText: { color: colors.gradientBottom, fontSize: 16, fontWeight: '700' }
});