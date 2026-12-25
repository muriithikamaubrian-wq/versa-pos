import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, Alert, ScrollView, Image } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import { ArrowLeft, User, Camera, Trash2, Plus } from 'lucide-react-native';

import { colors, fonts } from '../theme/theme';
import { getProfiles, addProfile, updateProfile, deleteProfile } from '../db/database';

// REMOVED FileSystem. We now use Base64 strings instead.

async function pickPhotoBase64() {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
        Alert.alert('Permission needed', 'Allow access to your photos to set a profile picture.');
        return null;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4, // Compressed to prevent SQLite from crashing
        base64: true, // Returns base64 string instead of file URI
    });
    if (result.canceled) return null;

    return `data:image/jpeg;base64,${result.assets[0].base64}`;
}

function initials(name) {
    return (name || '?')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((w) => w[0]?.toUpperCase())
        .join('');
}

function Avatar({ name, photoUri, colorHex, size = 48 }) {
    const dim = { width: size, height: size, borderRadius: size / 2 };
    if (photoUri) {
        return <Image source={{ uri: photoUri }} style={[dim, { borderWidth: 2, borderColor: colorHex }]} />;
    }
    return (
        <View style={[dim, styles.avatarFallback, { backgroundColor: colorHex }]}>
            <Text style={[styles.avatarInitials, { fontSize: size * 0.36 }]}>{initials(name)}</Text>
        </View>
    );
}

export default function ProfileSettingsScreen({ navigation }) {
    const [profiles, setProfiles] = useState([]);
    const [mode, setMode] = useState('list'); // 'list' | 'form'
    const [editingId, setEditingId] = useState(null);
    const [formName, setFormName] = useState('');
    const [formPhoto, setFormPhoto] = useState(null);

    const loadProfiles = useCallback(async () => {
        const rows = await getProfiles();
        setProfiles(rows);
    }, []);

    useFocusEffect(
        useCallback(() => {
            loadProfiles();
        }, [loadProfiles])
    );

    function openAddForm() {
        setEditingId(null);
        setFormName('');
        setFormPhoto(null);
        setMode('form');
    }

    function openEditForm(profile) {
        setEditingId(profile.id);
        setFormName(profile.name);
        setFormPhoto(profile.photo_uri);
        setMode('form');
    }

    async function handlePickPhoto() {
        const base64Uri = await pickPhotoBase64();
        if (base64Uri) setFormPhoto(base64Uri);
    }

    async function handleSave() {
        const trimmed = formName.trim();
        if (!trimmed) return Alert.alert('Error', 'Enter a name for this profile.');

        if (editingId) {
            await updateProfile(editingId, { name: trimmed, photo_uri: formPhoto });
        } else {
            await addProfile({ name: trimmed, photo_uri: formPhoto });
        }
        await loadProfiles();
        setMode('list');
    }

    function handleDelete(profile) {
        Alert.alert(
            'Delete profile',
            `Remove ${profile.name}? Sales already recorded under this profile are kept.`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Delete',
                    style: 'destructive',
                    onPress: async () => {
                        await deleteProfile(profile.id);
                        await loadProfiles();
                    },
                },
            ]
        );
    }

    if (mode === 'form') {
        return (
            <View style={styles.container}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={() => setMode('list')}>
                        <ArrowLeft size={24} color={colors.bodyText} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{editingId ? 'Edit Profile' : 'Add Profile'}</Text>
                    <View style={{ width: 24 }} />
                </View>

                <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                    <View style={styles.photoPickerWrap}>
                        <TouchableOpacity onPress={handlePickPhoto} style={styles.photoPickerBtn}>
                            {formPhoto ? (
                                <Image source={{ uri: formPhoto }} style={styles.photoPreview} />
                            ) : (
                                <View style={[styles.photoPreview, styles.avatarFallback, { backgroundColor: colors.sage }]}>
                                    <Camera size={26} color="#FFF" />
                                </View>
                            )}
                            <View style={styles.photoBadge}>
                                <Camera size={13} color="#FFF" />
                            </View>
                        </TouchableOpacity>
                        <Text style={styles.photoHint}>Tap to choose from gallery</Text>
                    </View>

                    <Text style={styles.label}>Name</Text>
                    <TextInput
                        style={styles.input}
                        value={formName}
                        onChangeText={setFormName}
                        placeholder="e.g. Brian"
                        placeholderTextColor={colors.placeholderText}
                        autoFocus
                    />

                    <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
                        <Text style={styles.saveBtnText}>{editingId ? 'Save Changes' : 'Add Profile'}</Text>
                    </TouchableOpacity>

                    {editingId && (
                        <TouchableOpacity
                            style={styles.deleteBtn}
                            onPress={() => {
                                const profile = profiles.find((p) => p.id === editingId);
                                if (profile) handleDelete(profile);
                            }}
                        >
                            <Trash2 size={16} color={colors.clay} />
                            <Text style={styles.deleteBtnText}>Delete Profile</Text>
                        </TouchableOpacity>
                    )}
                </ScrollView>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()}>
                    <ArrowLeft size={24} color={colors.bodyText} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>Profile Settings</Text>
                <View style={{ width: 24 }} />
            </View>

            <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
                {profiles.length === 0 ? (
                    <View style={styles.emptyState}>
                        <User size={32} color={colors.mutedText} />
                        <Text style={styles.emptyText}>No profiles yet. Add one for each person using this till.</Text>
                    </View>
                ) : (
                    profiles.map((profile) => (
                        <TouchableOpacity key={profile.id} style={styles.profileCard} onPress={() => openEditForm(profile)}>
                            <Avatar name={profile.name} photoUri={profile.photo_uri} colorHex={profile.color_hex} />
                            <View style={{ flex: 1, marginLeft: 14 }}>
                                <Text style={styles.profileName}>{profile.name}</Text>
                                <View style={styles.colorRow}>
                                    <View style={[styles.colorDot, { backgroundColor: profile.color_hex }]} />
                                    <Text style={styles.profileRole}>{profile.role === 'host' ? 'Host' : 'Cashier'}</Text>
                                </View>
                            </View>
                            <Text style={styles.chevron}>›</Text>
                        </TouchableOpacity>
                    ))
                )}

                <TouchableOpacity style={styles.addBtn} onPress={openAddForm}>
                    <Plus size={18} color={colors.gradientBottom} />
                    <Text style={styles.addBtnText}>Add Profile</Text>
                </TouchableOpacity>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.gradientBottom },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 12,
    },
    headerTitle: { fontSize: 18, fontFamily: fonts.headingMedium, color: colors.bodyText },
    content: { paddingHorizontal: 20 },

    emptyState: { alignItems: 'center', paddingVertical: 48, gap: 12 },
    emptyText: {
        fontFamily: fonts.body,
        color: colors.mutedText,
        textAlign: 'center',
        paddingHorizontal: 24,
        fontSize: 14,
    },

    profileCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.cardBgSolid,
        borderRadius: 16,
        padding: 14,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: colors.cardBorder,
    },
    profileName: { fontSize: 15, fontFamily: fonts.bodySemibold, color: colors.bodyText },
    colorRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
    colorDot: { width: 9, height: 9, borderRadius: 5 },
    profileRole: { fontSize: 12, fontFamily: fonts.body, color: colors.mutedText },
    chevron: { fontSize: 20, color: colors.mutedText },

    avatarFallback: { alignItems: 'center', justifyContent: 'center' },
    avatarInitials: { color: '#FFF', fontFamily: fonts.bodySemibold },

    addBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        backgroundColor: colors.forest,
        paddingVertical: 16,
        borderRadius: 16,
        marginTop: 8,
        marginBottom: 40,
    },
    addBtnText: { color: colors.gradientBottom, fontSize: 15, fontFamily: fonts.bodySemibold },

    photoPickerWrap: { alignItems: 'center', marginTop: 12, marginBottom: 8 },
    photoPickerBtn: { position: 'relative' },
    photoPreview: { width: 92, height: 92, borderRadius: 46 },
    photoBadge: {
        position: 'absolute',
        bottom: 0,
        right: 0,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: colors.coffee,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: colors.gradientBottom,
    },
    photoHint: { fontSize: 12, fontFamily: fonts.body, color: colors.mutedText, marginTop: 10 },

    label: {
        fontSize: 12,
        fontFamily: fonts.bodySemibold,
        color: colors.mutedText,
        marginTop: 20,
        marginBottom: 6,
        textTransform: 'uppercase',
    },
    input: {
        backgroundColor: colors.cardBgSolid,
        borderWidth: 1,
        borderColor: colors.cardBorder,
        borderRadius: 12,
        paddingHorizontal: 16,
        paddingVertical: 14,
        fontSize: 16,
        fontFamily: fonts.body,
        color: colors.bodyText,
    },

    saveBtn: {
        backgroundColor: colors.forest,
        paddingVertical: 16,
        borderRadius: 16,
        alignItems: 'center',
        marginTop: 30,
    },
    saveBtnText: { color: colors.gradientBottom, fontSize: 16, fontFamily: fonts.bodySemibold },

    deleteBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 16,
        marginTop: 12,
        marginBottom: 40,
    },
    deleteBtnText: { color: colors.clay, fontSize: 14, fontFamily: fonts.bodySemibold },
});// Add these to your imports at the top of ProfileSettingsScreen.js:
import { ScanLine } from 'lucide-react-native';
import { setScanHandler } from '../utils/scanBridge';

// Add this function inside the ProfileSettingsScreen component (above the return):
function handleJoinScan() {
    setScanHandler((data) => {
        try {
            const parsed = JSON.parse(data);
            if (parsed.app === 'versa' && parsed.ip) {
                Alert.alert('Joining Session', `Connecting to ${parsed.hostName} at ${parsed.ip}...`);
                // TODO: Initialize WebSocket client here using parsed.ip and parsed.port
                navigation.goBack();
            } else {
                Alert.alert('Invalid QR', 'This is not a Versa host QR code.');
            }
        } catch (e) {
            Alert.alert('Invalid QR', 'Could not read the session code.');
        }
    });
    navigation.navigate('BarcodeScan', { mode: 'join_session' });
}

// Add this button INSIDE the ScrollView, just below the "Add Profile" TouchableOpacity:
<TouchableOpacity style={[styles.addBtn, { backgroundColor: colors.coffee, marginTop: 12 }]} onPress={handleJoinScan}>
    <ScanLine size={18} color={colors.gradientBottom} />
    <Text style={styles.addBtnText}>Scan to Join Session</Text>
</TouchableOpacity>