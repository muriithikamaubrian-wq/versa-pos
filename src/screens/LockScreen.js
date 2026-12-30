import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';
import { Fingerprint } from 'lucide-react-native'; // ⬅️ Added for the scanning icon
import { useTheme, useThemeStyles } from '../theme/ThemeContext';

// Keys for Secure Storage
const BACKUP_KEY = 'versa_backup_hash';
const LOGIN_KEY = 'versa_login_hash';
const BIO_KEY = 'versa_bio_enabled';

// Helper Component: Manual Fingerprint button (only shows if PIN is visible)
function BioButton({ triggerBiometric }) {
  const styles = useThemeStyles(createStyles);
  const [show, setShow] = useState(false);

  useEffect(() => {
    SecureStore.getItemAsync(BIO_KEY).then(val => {
      setShow(val === 'true');
    });
  }, []);

  if (!show) return null;

  return (
    <TouchableOpacity onPress={triggerBiometric} style={{ marginTop: 20 }}>
      <Text style={styles.linkText}>Use Fingerprint / FaceID</Text>
    </TouchableOpacity>
  );
}

export default function LockScreen({ onUnlock }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);

  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [screenState, setScreenState] = useState('loading');
  const [showPinInput, setShowPinInput] = useState(true); // ⬅️ ADDED: Controls PIN visibility

  useEffect(() => {
    checkSetup();
  }, []);

  async function checkSetup() {
    const backup = await SecureStore.getItemAsync(BACKUP_KEY);
    const login = await SecureStore.getItemAsync(LOGIN_KEY);

    if (!backup) {
      setScreenState('setup_backup');
      setShowPinInput(true);
    } else if (!login) {
      setScreenState('setup_login');
      setShowPinInput(true);
    } else {
      setScreenState('login');

      const bioEnabled = await SecureStore.getItemAsync(BIO_KEY);
      if (bioEnabled === 'true') {
        setShowPinInput(false); // ⬅️ ADDED: Hide PIN initially
        triggerBiometric();     // ⬅️ ADDED: Start scanner immediately
      } else {
        setShowPinInput(true);  // Show PIN if fingerprint is turned off
      }
    }
  }

  async function triggerBiometric() {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (hasHardware && isEnrolled) {
        const result = await LocalAuthentication.authenticateAsync({
          promptMessage: 'Verify to open Versa POS',
          cancelLabel: 'Use PIN',
          disableDeviceFallback: false,
        });

        if (result.success) {
          onUnlock();
        } else {
          setShowPinInput(true); // ⬅️ ADDED: If canceled, show the PIN pad
        }
      } else {
        setShowPinInput(true); // ⬅️ ADDED: If hardware missing, show PIN pad
      }
    } catch (e) {
      console.log(e);
      setShowPinInput(true); // ⬅️ ADDED: On error, show PIN pad
    }
  }

  async function hashPin(str) {
    return await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, str);
  }

  async function handleNext() {
    if (screenState === 'setup_backup') {
      if (pin.length !== 6) return Alert.alert("Invalid", "Master code must be exactly 6 digits.");
      if (confirmPin === '') { setConfirmPin(pin); setPin(''); return; }
      if (pin !== confirmPin) { Alert.alert("Mismatch", "Codes do not match."); setPin(''); setConfirmPin(''); return; }
      await SecureStore.setItemAsync(BACKUP_KEY, await hashPin(pin));
      setPin(''); setConfirmPin('');
      setScreenState('setup_login');
    }
    else if (screenState === 'setup_login') {
      if (pin.length < 4) return Alert.alert("Too short", "PIN must be at least 4 digits.");
      if (confirmPin === '') { setConfirmPin(pin); setPin(''); return; }
      if (pin !== confirmPin) { Alert.alert("Mismatch", "PINs do not match."); setPin(''); setConfirmPin(''); return; }
      await SecureStore.setItemAsync(LOGIN_KEY, await hashPin(pin));
      onUnlock();
    }
  }

  async function handleLogin(pinValue) {
    const currentPin = pinValue || pin;
    if (currentPin.length < 4) return;

    if (await hashPin(currentPin) === await SecureStore.getItemAsync(LOGIN_KEY)) {
      onUnlock();
    } else {
      Alert.alert("Incorrect", "Wrong PIN.");
      setPin('');
    }
  }

  async function handleMasterReset() {
    if (pin.length !== 6) return Alert.alert("Invalid", "Enter your 6-digit Master Code.");
    if (await hashPin(pin) === await SecureStore.getItemAsync(BACKUP_KEY)) {
      setScreenState('setup_login');
      setPin(''); setConfirmPin('');
    } else {
      Alert.alert("Incorrect", "Wrong Master Code.");
      setPin('');
    }
  }

  const getTitle = () => {
    if (screenState === 'setup_backup') return confirmPin === '' ? 'Create Master Code' : 'Confirm Master Code';
    if (screenState === 'setup_login') return confirmPin === '' ? 'Create Login PIN' : 'Confirm Login PIN';
    if (screenState === 'forgot_pin') return 'Enter Master Code to Reset';
    return 'Versa'; // ⬅️ UPDATED: Just show logo name if waiting for fingerprint
  };

  const getSub = () => {
    if (screenState === 'setup_backup') return 'Use an unforgettable 6-digit number (e.g., ID, License). This is your ultimate backup.';
    if (screenState === 'setup_login') return 'Create a quick 4-digit PIN for daily use.';
    if (screenState === 'forgot_pin') return 'This will let you set a new Login PIN.';
    return '';
  };

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>Versa</Text>
      <Text style={styles.subtitle}>{getTitle()}</Text>
      {getSub() !== '' && <Text style={styles.subtext}>{getSub()}</Text>}

      {/* ⬅️ ADDED: Fingerprint Scanning UI (Shows when PIN is hidden) */}
      {screenState === 'login' && !showPinInput && (
        <View style={styles.bioWaitingContainer}>
          <Fingerprint size={60} color={colors.forest} />
          <Text style={styles.bioWaitingText}>Waiting for biometrics...</Text>
        </View>
      )}

      {/* ⬅️ UPDATED: PIN Pad (Only renders if showPinInput is true) */}
      {(screenState !== 'login' || showPinInput) && (
        <>
          {screenState === 'login' && (
            <Text style={{ fontSize: 14, color: colors.mutedText, marginBottom: 20 }}>Enter PIN</Text>
          )}

          <TextInput
            style={styles.pinInput}
            value={pin}
            onChangeText={(text) => {
              setPin(text);
              if (screenState === 'login' && text.length === 4) {
                handleLogin(text);
              }
            }}
            keyboardType="numeric"
            secureTextEntry
            maxLength={6}
            autoFocus={showPinInput} // Only focus if visible
            onSubmitEditing={screenState === 'login' ? () => handleLogin(pin) : screenState === 'forgot_pin' ? handleMasterReset : handleNext}
          />

          <TouchableOpacity style={styles.button} onPress={screenState === 'login' ? () => handleLogin(pin) : screenState === 'forgot_pin' ? handleMasterReset : handleNext}>
            <Text style={styles.buttonText}>
              {screenState === 'login' ? 'Unlock' : screenState === 'forgot_pin' ? 'Verify & Reset' : (confirmPin === '' ? 'Next' : 'Save')}
            </Text>
          </TouchableOpacity>
        </>
      )}

      {screenState === 'login' && showPinInput && (
        <>
          <BioButton triggerBiometric={triggerBiometric} />
          <TouchableOpacity onPress={() => { setPin(''); setScreenState('forgot_pin'); }} style={{ marginTop: 15 }}>
            <Text style={styles.linkTextSecondary}>Forgot PIN? Use Master Code</Text>
          </TouchableOpacity>
        </>
      )}

      {screenState === 'forgot_pin' && (
        <TouchableOpacity onPress={() => { setPin(''); setScreenState('login'); }} style={{ marginTop: 15 }}>
          <Text style={styles.linkTextSecondary}>Go Back</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

const createStyles = (c) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.gradientBottom, justifyContent: 'center', alignItems: 'center', padding: 30 },
  logo: { fontSize: 48, fontWeight: '800', color: c.forest, marginBottom: 10 },
  subtitle: { fontSize: 18, color: c.bodyText, fontWeight: '600', marginBottom: 5, textAlign: 'center' },
  subtext: { fontSize: 13, color: c.mutedText, marginBottom: 30, textAlign: 'center', paddingHorizontal: 20, lineHeight: 18 },
  pinInput: { width: '100%', height: 60, backgroundColor: c.surfaceInput, borderRadius: 16, textAlign: 'center', fontSize: 28, fontWeight: '700', borderWidth: 2, borderColor: c.forest, color: c.ink, letterSpacing: 10 },
  button: { width: '100%', backgroundColor: c.forest, paddingVertical: 16, borderRadius: 16, marginTop: 30, alignItems: 'center' },
  buttonText: { color: c.onPrimary, fontSize: 16, fontWeight: '700' },
  linkText: { color: c.forest, fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  linkTextSecondary: { color: c.mutedText, fontSize: 12, textDecorationLine: 'underline' },
  // ⬅️ ADDED: Styles for the fingerprint waiting screen
  bioWaitingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: -40
  },
  bioWaitingText: {
    color: c.mutedText,
    fontSize: 14,
    marginTop: 20,
    fontWeight: '500'
  }
});
