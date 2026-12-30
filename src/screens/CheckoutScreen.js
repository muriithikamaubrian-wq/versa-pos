import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Alert, Modal, ScrollView } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, ScanLine, Minus, Plus, X, Banknote, Smartphone, Clock3, Settings } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { getProducts, findProductByCode, createOrder, getCustomers } from '../db/database';
import NotificationBell from '../components/NotificationBell';
import { handleReceipt } from '../utils/labels';
import { setScanHandler } from '../utils/scanBridge';

let nextTabId = 1;
function newTab() {
    return { id: nextTabId++, items: [] };
}

export default function CheckoutScreen({ navigation }) {
    const { colors, formatKsh, paymentTypeInfo } = useTheme();
    const styles = useThemeStyles(createStyles);

    const [query, setQuery] = useState('');
    const [products, setProducts] = useState([]);
    const [tabs, setTabs] = useState([newTab()]);
    const [activeTabId, setActiveTabId] = useState(tabs[0].id);
    const [showPaymentModal, setShowPaymentModal] = useState(false);

    // --- MOCK PROFILE DATA ---
    // In the real app, this will be fetched from the local database based on who is logged in
    const [currentUser] = useState({
        id: 1,
        name: 'John Doe',
        color: colors.coffee
    });

    useFocusEffect(
        useCallback(() => {
            getProducts().then(setProducts);
        }, [])
    );

    const activeTabIndex = tabs.findIndex((t) => t.id === activeTabId);
    const activeTab = tabs[activeTabIndex] || tabs[0];
    const cart = activeTab.items;

    const matches = query.length > 0
        ? products.filter(
            (p) => p.name.toLowerCase().includes(query.toLowerCase()) || p.code.includes(query)
        ).slice(0, 5)
        : [];

    function updateCart(updater) {
        setTabs((prev) => prev.map((t) => (t.id === activeTabId ? { ...t, items: updater(t.items) } : t)));
    }

    function addToCart(product) {
        updateCart((items) => {
            const existing = items.find((i) => i.productId === product.id);
            if (existing) {
                return items.map((i) => (i.productId === product.id ? { ...i, qty: i.qty + 1 } : i));
            }
            return [...items, { productId: product.id, name: product.name, price: product.price, qty: 1 }];
        });
        setQuery('');
    }

    async function handleScanSubmit() {
        const product = await findProductByCode(query.trim());
        if (product) {
            addToCart(product);
        } else {
            Alert.alert('Not found', `No product with code "${query}"`);
        }
    }

    function updateQty(productId, delta) {
        updateCart((items) =>
            items.map((i) => (i.productId === productId ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0)
        );
    }

    function setQty(productId, rawValue) {
        const n = parseInt(rawValue, 10);
        updateCart((items) =>
            items.map((i) => (i.productId === productId ? { ...i, qty: Number.isFinite(n) && n > 0 ? n : i.qty } : i))
        );
    }

    function addSaleTab() {
        const tab = newTab();
        setTabs((prev) => [...prev, tab]);
        setActiveTabId(tab.id);
    }

    function closeSaleTab(tabId) {
        if (tabs.length === 1) return;
        const tab = tabs.find((t) => t.id === tabId);

        const doClose = () => {
            setTabs((prev) => prev.filter((t) => t.id !== tabId));
            if (activeTabId === tabId) {
                const remaining = tabs.filter((t) => t.id !== tabId);
                setActiveTabId(remaining[0].id);
            }
        };

        if (tab && tab.items.length > 0) {
            Alert.alert(
                'Close this sale?',
                'This order still has items in it — closing will discard them.',
                [
                    { text: 'Keep it', style: 'cancel' },
                    { text: 'Close', style: 'destructive', onPress: doClose },
                ]
            );
        } else {
            doClose();
        }
    }

    const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);

    async function finalizeCharge(paymentType, customerId) {
        if (cart.length === 0) return;
        try {
            await createOrder(cart, paymentType, customerId, currentUser.id, currentUser.color);
            updateCart(() => []);
            getProducts().then(setProducts);
            setShowPaymentModal(false);
            await handleReceipt(cart, total, paymentTypeInfo(paymentType).label);
        } catch (e) {
            Alert.alert('Could not save transaction', e.message || 'Please try again.');
        }
    }

    return (
        <LinearGradient
            colors={[colors.gradientTop, colors.gradientMid1, colors.gradientMid2, colors.gradientBottom]}
            locations={[0, 0.22, 0.45, 1]}
            style={styles.container}
        >
            <View style={styles.header}>
                <View>
                    <Text style={styles.title}>Versa</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                        <View style={[styles.profileDot, { backgroundColor: currentUser.color }]} />
                        <Text style={styles.subtitle}>{cart.length} items in Sale {activeTabIndex + 1}</Text>
                    </View>
                </View>

                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <TouchableOpacity onPress={() => navigation.navigate('Settings')}>
                        <Settings size={24} color={colors.bodyText} />
                    </TouchableOpacity>
                    <NotificationBell />
                </View>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tabRow} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
                {tabs.map((tab, index) => {
                    const active = tab.id === activeTabId;
                    return (
                        <View key={tab.id} style={[styles.tabChip, active ? styles.tabChipActive : styles.tabChipInactive]}>
                            <TouchableOpacity
                                onPress={() => setActiveTabId(tab.id)}
                                style={styles.tabChipLabelArea}
                                activeOpacity={0.7}
                            >
                                <Text style={active ? styles.tabTextActive : styles.tabTextInactive}>
                                    Sale {index + 1} {tab.items.length > 0 ? `(${tab.items.length})` : ''}
                                </Text>
                            </TouchableOpacity>
                            {tabs.length > 1 && (
                                <TouchableOpacity
                                    onPress={() => closeSaleTab(tab.id)}
                                    style={[styles.tabCloseButton, { borderLeftColor: active ? 'rgba(255,255,255,0.35)' : colors.cardBorder }]}
                                    hitSlop={{ top: 8, bottom: 8, left: 2, right: 8 }}
                                >
                                    <X size={12} color={active ? colors.gradientBottom : colors.mutedText} />
                                </TouchableOpacity>
                            )}
                        </View>
                    );
                })}
                <TouchableOpacity onPress={addSaleTab} style={styles.addTabButton}>
                    <Plus size={14} color={colors.gradientBottom} />
                </TouchableOpacity>
            </ScrollView>

            <View style={styles.searchRow}>
                <View style={styles.searchBar}>
                    <Search size={16} color={colors.coffee} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search or enter product code…"
                        placeholderTextColor={colors.placeholderText}
                        value={query}
                        onChangeText={setQuery}
                        onSubmitEditing={handleScanSubmit}
                    />
                </View>
                <TouchableOpacity
                    style={styles.scanButton}
                    onPress={() => { setScanHandler(addToCart); navigation.navigate('BarcodeScan', { mode: 'checkout' }); }}
                >
                    <ScanLine size={20} color={colors.gradientBottom} />
                </TouchableOpacity>
            </View>
            <Text style={styles.scanHint}>Scan button reads barcodes and QR codes</Text>

            {matches.length > 0 && (
                <View style={styles.suggestions}>
                    {matches.map((p) => (
                        <TouchableOpacity key={p.id} style={styles.suggestionRow} onPress={() => addToCart(p)}>
                            <Text style={styles.suggestionName}>{p.name}</Text>
                            <Text style={styles.suggestionPrice}>{formatKsh(p.price)}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            )}

            <FlatList
                style={styles.cartList}
                contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 }}
                data={cart}
                keyExtractor={(item) => String(item.productId)}
                ListHeaderComponent={<Text style={styles.sectionLabel}>SALE {activeTabIndex + 1} ({cart.length} items)</Text>}
                ListEmptyComponent={<Text style={styles.emptyText}>Order is empty — search or scan a product above to add it</Text>}
                renderItem={({ item }) => (
                    <View style={styles.cartRow}>
                        <View>
                            <Text style={styles.cartItemName}>{item.name}</Text>
                            <Text style={styles.cartItemPrice}>{formatKsh(item.price)} each</Text>
                        </View>
                        <View style={styles.stepper}>
                            <TouchableOpacity style={styles.stepperMinus} onPress={() => updateQty(item.productId, -1)}>
                                <Minus size={12} color={colors.textInverse} />
                            </TouchableOpacity>
                            <TextInput
                                style={styles.stepperQtyInput}
                                value={String(item.qty)}
                                onChangeText={(text) => setQty(item.productId, text)}
                                onEndEditing={() => setQty(item.productId, item.qty)}
                                keyboardType="number-pad"
                                selectTextOnFocus
                            />
                            <TouchableOpacity style={styles.stepperPlus} onPress={() => updateQty(item.productId, 1)}>
                                <Plus size={12} color={colors.textInverse} />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            />

            <View style={styles.footer}>
                <View style={styles.totalRow}>
                    <Text style={styles.totalLabel}>Total</Text>
                    <Text style={styles.totalValue}>{formatKsh(total)}</Text>
                </View>
                {/* Charge button uses the currentUser's profile color */}
                <TouchableOpacity
                    style={[styles.chargeButton, { backgroundColor: currentUser.color }, cart.length === 0 && { opacity: 0.5 }]}
                    disabled={cart.length === 0}
                    onPress={() => setShowPaymentModal(true)}
                >
                    <Text style={styles.chargeButtonText}>Charge {formatKsh(total)}</Text>
                </TouchableOpacity>
            </View>

            <Modal visible={showPaymentModal} animationType="slide" transparent>
                <PaymentTypeModal
                    total={total}
                    onCancel={() => setShowPaymentModal(false)}
                    onConfirm={finalizeCharge}
                />
            </Modal>
        </LinearGradient>
    );
}

function PaymentTypeModal({ total, onCancel, onConfirm }) {
    const { colors, formatKsh, PAYMENT_TYPES } = useTheme();
    const styles = useThemeStyles(createStyles);

    const [selected, setSelected] = useState(null);
    const [customers, setCustomers] = useState([]);
    const [customerQuery, setCustomerQuery] = useState('');
    const [selectedCustomer, setSelectedCustomer] = useState(null);

    useFocusEffect(
        useCallback(() => {
            getCustomers().then(setCustomers);
        }, [])
    );

    const icons = { cash: Banknote, mobile_money: Smartphone, debt: Clock3 };
    const filteredCustomers = customers.filter((c) => c.name.toLowerCase().includes(customerQuery.toLowerCase()));

    function handleConfirm() {
        if (selected === 'debt' && !selectedCustomer) {
            Alert.alert('Pick a customer', 'Debt sales need a customer to bill this to.');
            return;
        }
        onConfirm(selected, selected === 'debt' ? selectedCustomer.id : null);
    }

    return (
        <View style={styles.modalBackdrop}>
            <View style={styles.modalSheet}>
                <View style={styles.modalHeader}>
                    <Text style={styles.modalTitle}>How was this paid?</Text>
                    <TouchableOpacity onPress={onCancel}><X size={18} color={colors.mutedText} /></TouchableOpacity>
                </View>
                <Text style={styles.modalTotal}>{formatKsh(total)}</Text>

                <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                    {PAYMENT_TYPES.map((pt) => {
                        const Icon = icons[pt.key];
                        const active = selected === pt.key;
                        return (
                            <TouchableOpacity
                                key={pt.key}
                                onPress={() => setSelected(pt.key)}
                                style={[styles.paymentOption, { borderColor: pt.color }, active && { backgroundColor: pt.color }]}
                            >
                                <Icon size={18} color={active ? colors.gradientBottom : pt.color} />
                                <Text style={[styles.paymentOptionText, { color: active ? colors.gradientBottom : pt.color }]}>{pt.label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                {selected === 'debt' && (
                    <View style={{ marginTop: 16 }}>
                        <Text style={styles.label}>Bill to which customer?</Text>
                        <TextInput
                            style={styles.input}
                            value={customerQuery}
                            onChangeText={setCustomerQuery}
                            placeholder="Search customers…"
                        />
                        <ScrollView style={{ maxHeight: 140, marginTop: 8 }}>
                            {filteredCustomers.map((c) => (
                                <TouchableOpacity
                                    key={c.id}
                                    onPress={() => setSelectedCustomer(c)}
                                    style={[styles.customerPickRow, selectedCustomer?.id === c.id && { backgroundColor: colors.chipBg }]}
                                >
                                    <Text style={styles.customerPickName}>{c.name}</Text>
                                    <Text style={styles.customerPickOwed}>Owes {formatKsh(c.owed)}</Text>
                                </TouchableOpacity>
                            ))}
                            {filteredCustomers.length === 0 && (
                                <Text style={{ fontSize: 12, color: colors.mutedText, paddingVertical: 8 }}>
                                    No matching customer — add them from the Customers tab first.
                                </Text>
                            )}
                        </ScrollView>
                    </View>
                )}

                <TouchableOpacity
                    style={[styles.saveButton, !selected && { opacity: 0.5 }]}
                    disabled={!selected}
                    onPress={handleConfirm}
                >
                    <Text style={styles.saveButtonText}>Save Transaction</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const createStyles = (c) => StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: 20, paddingTop: 12, paddingBottom: 10 },
    title: { fontSize: 24, fontWeight: '700', color: c.bodyText },
    subtitle: { fontSize: 12, color: c.mutedText },
    profileDot: { width: 8, height: 8, borderRadius: 4 },
    tabRow: { flexGrow: 0, marginBottom: 10 },
    tabChip: { flexDirection: 'row', alignItems: 'center', borderRadius: 20, overflow: 'hidden' },
    tabChipActive: { backgroundColor: c.coffee },
    tabChipInactive: { backgroundColor: c.surfaceGlass, borderWidth: 1, borderColor: c.cardBorder },
    tabChipLabelArea: { paddingHorizontal: 12, paddingVertical: 7 },
    tabCloseButton: { paddingHorizontal: 10, paddingVertical: 7, borderLeftWidth: 1 },
    tabTextActive: { fontSize: 12, fontWeight: '600', color: c.gradientBottom },
    tabTextInactive: { fontSize: 12, fontWeight: '600', color: c.mutedText },
    addTabButton: { width: 30, height: 30, borderRadius: 15, backgroundColor: c.forest, alignItems: 'center', justifyContent: 'center' },
    searchRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 20 },
    searchBar: { flex: 1, backgroundColor: c.surfaceGlassStrong, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.cardBgSolid },
    searchInput: { flex: 1, fontSize: 14, color: c.ink },
    scanButton: { width: 48, height: 48, borderRadius: 16, backgroundColor: c.coffee, alignItems: 'center', justifyContent: 'center' },
    scanHint: { fontSize: 10, color: c.mutedText, paddingHorizontal: 20, marginTop: 4 },
    suggestions: { marginHorizontal: 20, marginTop: 6, backgroundColor: c.cardBgSolid, borderRadius: 16, overflow: 'hidden' },
    suggestionRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: c.cardBorder },
    suggestionName: { fontSize: 13, color: c.ink, fontWeight: '600' },
    suggestionPrice: { fontSize: 13, color: c.coffee, fontWeight: '600' },
    cartList: { flex: 1 },
    sectionLabel: { fontSize: 11, letterSpacing: 1, color: c.mutedText, fontWeight: '600', marginBottom: 10 },
    emptyText: { fontSize: 13, color: c.mutedText, textAlign: 'center', marginTop: 24 },
    cartRow: { backgroundColor: c.cardBg, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: c.surfaceGlass },
    cartItemName: { fontSize: 14, color: c.ink, fontWeight: '600' },
    cartItemPrice: { fontSize: 12, color: c.coffee, fontWeight: '600', marginTop: 2 },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: c.chipBg, borderRadius: 20, paddingHorizontal: 8, paddingVertical: 4 },
    stepperMinus: { width: 24, height: 24, borderRadius: 12, backgroundColor: c.sage, alignItems: 'center', justifyContent: 'center' },
    stepperPlus: { width: 24, height: 24, borderRadius: 12, backgroundColor: c.coffee, alignItems: 'center', justifyContent: 'center' },
    stepperQty: { fontSize: 14, fontWeight: '600', color: c.ink, width: 16, textAlign: 'center' },
    stepperQtyInput: { fontSize: 14, fontWeight: '600', color: c.ink, width: 36, textAlign: 'center', padding: 0 },
    footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8, backgroundColor: c.surfaceGlass, borderTopWidth: 1, borderTopColor: c.surfaceGlass },
    totalRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    totalLabel: { fontSize: 14, color: c.mutedText },
    totalValue: { fontSize: 24, fontWeight: '700', color: c.bodyText },
    chargeButton: { borderRadius: 16, paddingVertical: 14, alignItems: 'center' },
    chargeButtonText: { color: c.gradientBottom, fontSize: 15, fontWeight: '700' },
    modalBackdrop: { flex: 1, backgroundColor: c.overlayStrong, justifyContent: 'flex-end' },
    modalSheet: { backgroundColor: c.gradientBottom, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '80%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    modalTitle: { fontSize: 16, fontWeight: '700', color: c.bodyText },
    modalTotal: { fontSize: 28, fontWeight: '700', color: c.bodyText, marginTop: 4 },
    paymentOption: { flex: 1, borderWidth: 1.5, borderRadius: 16, paddingVertical: 14, alignItems: 'center', gap: 6 },
    paymentOptionText: { fontSize: 11, fontWeight: '700' },
    label: { fontSize: 10, textTransform: 'uppercase', color: c.mutedText, fontWeight: '600', marginTop: 10, marginBottom: 4 },
    input: { backgroundColor: c.cardBgSolid, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, borderWidth: 1, borderColor: c.cardBorder },
    customerPickRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, paddingHorizontal: 8, borderRadius: 10 },
    customerPickName: { fontSize: 13, color: c.ink, fontWeight: '600' },
    customerPickOwed: { fontSize: 12, color: c.clay },
    saveButton: { backgroundColor: c.coffee, borderRadius: 16, paddingVertical: 14, marginTop: 18, alignItems: 'center' },
    saveButtonText: { color: c.gradientBottom, fontSize: 14, fontWeight: '700' },
});
