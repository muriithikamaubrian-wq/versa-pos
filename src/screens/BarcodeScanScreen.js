import React, { useState, useRef, useCallback, useEffect } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  TouchableOpacity, 
  TextInput, 
  Alert,
  KeyboardAvoidingView, 
  Platform, 
  Keyboard,
  ActivityIndicator 
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useIsFocused, useFocusEffect } from '@react-navigation/native';
import { findProductByCode } from '../db/database';
import { consumeScanHandler } from '../utils/scanBridge';

export default function BarcodeScanScreen({ navigation, route }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [cameraError, setCameraError] = useState(false);
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualCode, setManualCode] = useState('');
  
  const isFocused = useIsFocused();
  const mode = route.params?.mode || 'checkout';

  const handledRef = useRef(false);

  useEffect(() => {
    if (permission && !permission.granted && permission.canAskAgain) {
      requestPermission();
    }
  }, [permission]);

  useFocusEffect(
    useCallback(() => {
      handledRef.current = false;
      setManualCode('');
      setShowManualEntry(false);
      setCameraError(false);
    }, [])
  );

  if (!permission) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#E4F0A8" />
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.permissionContainer}>
        <Text style={styles.permissionText}>Camera access is needed to scan barcodes.</Text>
        <TouchableOpacity style={styles.permissionButton} onPress={requestPermission}>
          <Text style={styles.permissionButtonText}>Grant Permission</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.cancelButton, { marginTop: 16 }]} onPress={() => navigation.goBack()}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>
    );
  }

  async function processCode(data) {
    let product = null;
    try {
      product = await findProductByCode(data);
    } catch (e) {
      console.warn('Product lookup failed:', e);
    }

    const handler = consumeScanHandler();

    if (mode === 'checkout') {
      if (handler && product) handler(product);
      else if (!product) Alert.alert('Not found', `No product with code "${data}"`);
      navigation.goBack();
      return;
    }
    
    if (mode === 'inventory') {
      if (handler) handler(data, product);
      navigation.goBack();
      return;
    }

    navigation.goBack();
  }

  async function handleBarcodeScanned({ data }) {
    if (handledRef.current) return;
    handledRef.current = true;
    await processCode(data.trim());
  }

  function handleManualSubmit() {
    const code = manualCode.trim();
    if (!code) return;
    
    Keyboard.dismiss();
    handledRef.current = true;
    processCode(code);
  }

  return (
    <View style={styles.container}>
      {/* 1. Live Camera Feed using flex: 1 */}
      {isFocused && !showManualEntry && !cameraError && (
        <CameraView
          style={styles.cameraStyle}
          facing="back"
          barcodeScannerSettings={{ barcodeTypes: ['qr', 'ean13', 'ean8', 'upc_a', 'upc_e', 'code128', 'code39', 'code93', 'itf14', 'codabar'] }}
          onBarcodeScanned={handleBarcodeScanned}
          onMountError={() => setCameraError(true)}
        />
      )}

      {/* 2. Overlay Sibling placed absolutely on top */}
      {!showManualEntry && !cameraError && (
        <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
          
          <View style={styles.targetContainer}>
            <View style={styles.scanFrame}>
              <View style={[styles.corner, styles.topLeft]} />
              <View style={[styles.corner, styles.topRight]} />
              <View style={[styles.corner, styles.bottomLeft]} />
              <View style={[styles.corner, styles.bottomRight]} />
            </View>
            <Text style={styles.hint}>Point camera at a barcode or QR code</Text>
          </View>

          <View style={styles.floatingUI}>
            <Text style={styles.subHint}>
              Preview color looks off on some phones — scanning still works fine.
            </Text>
            <TouchableOpacity style={styles.manualLink} onPress={() => setShowManualEntry(true)}>
              <Text style={styles.manualLinkText}>Can't scan it? Enter code manually</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelButton} onPress={() => navigation.goBack()}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 3. Error Overlay */}
      {cameraError && (
        <View style={[StyleSheet.absoluteFill, styles.permissionContainer]}>
          <Text style={styles.permissionText}>
            The camera couldn't start. Try closing and reopening the scanner, or
            restart the app if this keeps happening.
          </Text>
          <TouchableOpacity style={styles.permissionButton} onPress={() => setCameraError(false)}>
            <Text style={styles.permissionButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 4. Manual Entry Overlay */}
      {showManualEntry && (
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.manualContainer}
        >
          <Text style={styles.manualTitle}>Enter Product Code</Text>
          <TextInput
            style={styles.manualInput}
            value={manualCode}
            onChangeText={setManualCode}
            placeholder="Type or paste the barcode number"
            placeholderTextColor="#8FAE93"
            autoFocus
            keyboardType="default"
            returnKeyType="search"
            onSubmitEditing={handleManualSubmit}
          />
          <TouchableOpacity style={styles.manualSubmit} onPress={handleManualSubmit}>
            <Text style={styles.manualSubmitText}>Look Up</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.manualBack} onPress={() => setShowManualEntry(false)}>
            <Text style={styles.manualBackText}>Back to camera</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.cancelButton} onPress={() => navigation.goBack()}>
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  cameraStyle: { flex: 1 }, // Changed to flex: 1 to ensure the native view expands properly
  
  targetContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scanFrame: {
    width: 280,
    height: 280,
    backgroundColor: 'transparent',
  },
  corner: {
    position: 'absolute',
    width: 35,
    height: 35,
    borderColor: '#E4F0A8', 
    borderWidth: 5,
  },
  topLeft: { top: 0, left: 0, borderBottomWidth: 0, borderRightWidth: 0, borderTopLeftRadius: 12 },
  topRight: { top: 0, right: 0, borderBottomWidth: 0, borderLeftWidth: 0, borderTopRightRadius: 12 },
  bottomLeft: { bottom: 0, left: 0, borderTopWidth: 0, borderRightWidth: 0, borderBottomLeftRadius: 12 },
  bottomRight: { bottom: 0, right: 0, borderTopWidth: 0, borderLeftWidth: 0, borderBottomRightRadius: 12 },
  
  hint: { color: '#F7F1E3', fontSize: 16, fontWeight: '700', marginTop: 24, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 4 },
  
  floatingUI: {
    position: 'absolute',
    bottom: 50,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  subHint: { color: '#F7F1E3', fontSize: 12, marginBottom: 24, textAlign: 'center', textShadowColor: 'rgba(0,0,0,0.7)', textShadowOffset: {width: 0, height: 1}, textShadowRadius: 4 },
  manualLink: { marginBottom: 24 },
  manualLinkText: { color: '#E4F0A8', fontSize: 14, fontWeight: '600', textDecorationLine: 'underline' },
  cancelButton: { backgroundColor: '#8B5E34', paddingHorizontal: 32, paddingVertical: 12, borderRadius: 24 },
  cancelText: { color: '#F7F1E3', fontSize: 14, fontWeight: '600' },
  
  permissionContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, backgroundColor: '#0d1a14' },
  permissionText: { color: '#F7F1E3', fontSize: 14, textAlign: 'center', marginBottom: 16 },
  permissionButton: { backgroundColor: '#8B5E34', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24 },
  permissionButtonText: { color: '#F7F1E3', fontSize: 14, fontWeight: '600' },
  
  manualContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, backgroundColor: '#0d1a14' },
  manualTitle: { color: '#F7F1E3', fontSize: 16, fontWeight: '700', marginBottom: 16 },
  manualInput: {
    width: '100%', backgroundColor: '#1B2E22', color: '#F7F1E3', fontSize: 16,
    borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 14,
    borderWidth: 1, borderColor: '#3D5A46', textAlign: 'center',
  },
  manualSubmit: { backgroundColor: '#8B5E34', paddingHorizontal: 32, paddingVertical: 12, borderRadius: 24, marginBottom: 14 },
  manualSubmitText: { color: '#F7F1E3', fontSize: 14, fontWeight: '700' },
  manualBack: { marginBottom: 18 },
  manualBackText: { color: '#E4F0A8', fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
});