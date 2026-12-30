import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Modal, Alert, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Search, Plus, ScanLine, FileUp, FileDown, Trash2, X, Save, History, Calendar } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import * as DocumentPicker from 'expo-document-picker';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import {
  getProducts, addProduct, deleteProduct, getCategories, addCategory, deleteCategory,
  addStock, getStockHistory, getOrders,
} from '../db/database';
import { exportSalesToExcel, exportStockToExcel, importStockFromExcel } from '../utils/excel';
import { setScanHandler } from '../utils/scanBridge';

function periodCutoffDate(period) {
  const now = new Date();
  const cutoff = new Date(now);
  if (period === 'Daily') cutoff.setHours(0, 0, 0, 0);
  else if (period === 'Weekly') cutoff.setDate(now.getDate() - 7);
  else if (period === 'Monthly') cutoff.setMonth(now.getMonth() - 1);
  else if (period === 'Yearly') cutoff.setFullYear(now.getFullYear() - 1);
  else cutoff.setTime(0);
  return cutoff;
}

export default function InventoryScreen({ navigation }) {
  const { colors, formatKsh } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('All');
  const [showAddForm, setShowAddForm] = useState(false);
  const [prefillCode, setPrefillCode] = useState('');
  const [stockModalProduct, setStockModalProduct] = useState(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [showExportPeriodPicker, setShowExportPeriodPicker] = useState(false);
  const [exportType, setExportType] = useState(null);
  const [isImporting, setIsImporting] = useState(false);

  const refresh = useCallback(() => {
    getProducts().then(setProducts);
    getCategories().then(setCategories);
  }, []);

  useFocusEffect(refresh);

  const filtered = products.filter((p) => {
    const matchesCategory = activeCategory === 'All' || p.category === activeCategory;
    const matchesQuery =
      p.name.toLowerCase().includes(query.toLowerCase()) || p.code.toLowerCase().includes(query.toLowerCase());
    return matchesCategory && matchesQuery;
  });

  function handleScanToAdd() {
    setScanHandler((code, product) => {
      if (product) {
        setStockModalProduct(product);
      } else {
        setPrefillCode(code);
        setShowAddForm(true);
      }
    });
    navigation.navigate('BarcodeScan', { mode: 'inventory' });
  }

  function handleDeleteCategory(category) {
    if (category === 'All') return;
    Alert.alert(
      "Delete Category",
      `Are you sure you want to delete the category "${category}"?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteCategory(category);
              if (activeCategory === category) setActiveCategory('All');
              refresh();
            } catch (e) {
              Alert.alert("Error", "Could not delete category.");
            }
          }
        }
      ]
    );
  }

  async function handleExport(period) {
    setShowExportPeriodPicker(false);
    try {
      if (exportType === 'sales') {
        const orders = await getOrders();
        const cutoff = periodCutoffDate(period);
        const salesInRange = orders.filter((o) => new Date(o.created_at) >= cutoff);

        let salesData = [];
        salesInRange.forEach(order => {
          order.items.forEach(item => {
            salesData.push({
              name: item.product_name || item.name,
              category: item.category || 'Uncategorized',
              price: item.price,
              quantity: item.qty,
              total: item.price * item.qty,
              date: new Date(order.created_at).toLocaleDateString()
            });
          });
        });

        await exportSalesToExcel(salesData, period);
      }
      else if (exportType === 'stock') {
        const stockData = products.map(p => ({
          name: p.name,
          code: p.code,
          current_stock: p.stock,
          price: p.price,
          total_price: p.stock * p.price
        }));

        await exportStockToExcel(stockData, period);
      }
    } catch (e) {
      Alert.alert('Export failed', e.message);
    }
  }

  async function handleImport() {
    setIsImporting(true);
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'application/vnd.ms-excel'],
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const fileUri = result.assets ? result.assets[0].uri : result.uri;
      const rows = await importStockFromExcel(fileUri);

      for (const row of rows) {
        await addProduct(row);
        if (row.category) await addCategory(row.category);
      }
      refresh();
      Alert.alert('Imported', `${rows.length} products imported successfully.`);
    } catch (e) {
      Alert.alert('Import failed', e.message);
    } finally {
      setIsImporting(false);
    }
  }

  function handleDeleteProduct(product) {
    Alert.alert(
      "Delete Product",
      `Are you sure you want to delete ${product.name}?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteProduct(product.id);
            refresh();
          }
        }
      ]
    );
  }

  return (
    <LinearGradient
      colors={[colors.gradientTop, colors.gradientMid1, colors.gradientMid2, colors.gradientBottom]}
      locations={[0, 0.22, 0.45, 1]}
      style={styles.container}
    >
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Inventory</Text>
          <Text style={styles.subtitle}>{products.length} products</Text>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.primaryAction} onPress={() => { setPrefillCode(''); setShowAddForm(true); }}>
          <Plus size={15} color={colors.gradientBottom} />
          <Text style={styles.primaryActionText}>Add Product</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryDarkAction} onPress={handleScanToAdd}>
          <ScanLine size={15} color={colors.gradientBottom} />
          <Text style={styles.primaryActionText}>Scan to Add</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity style={styles.outlineAction} onPress={handleImport} disabled={isImporting}>
          {isImporting ? (
            <ActivityIndicator size="small" color={colors.bodyText} />
          ) : (
            <>
              <FileUp size={14} color={colors.bodyText} />
              <Text style={styles.outlineActionText}>Import</Text>
            </>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.outlineAction} onPress={() => { setExportType('sales'); setShowExportPeriodPicker(true); }}>
          <FileDown size={14} color={colors.bodyText} />
          <Text style={styles.outlineActionText}>Export Sales</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.outlineAction} onPress={() => { setExportType('stock'); setShowExportPeriodPicker(true); }}>
          <FileDown size={14} color={colors.bodyText} />
          <Text style={styles.outlineActionText}>Export Stock</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.searchBar}>
        <Search size={15} color={colors.coffee} />
        <TextInput
          style={styles.searchInput}
          placeholder="Search inventory..."
          placeholderTextColor={colors.placeholderText}
          value={query}
          onChangeText={setQuery}
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipRow} contentContainerStyle={{ paddingHorizontal: 20, gap: 8 }}>
        {['All', ...categories].map((cat) => {
          const active = activeCategory === cat;
          return (
            <TouchableOpacity
              key={cat}
              onPress={() => setActiveCategory(cat)}
              onLongPress={() => handleDeleteCategory(cat)}
              delayLongPress={500}
              style={[styles.chip, active ? styles.chipActive : styles.chipInactive]}
            >
              <Text style={active ? styles.chipTextActive : styles.chipTextInactive}>{cat}</Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity onPress={() => setShowAddCategory(true)} style={styles.addCategoryChip}>
          <Plus size={13} color={colors.gradientBottom} />
        </TouchableOpacity>
      </ScrollView>

      <FlatList
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 16 }}
        data={filtered}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.emptyText}>No products match this search.</Text>}
        renderItem={({ item }) => {
          const isLow = item.stock <= (item.low_stock_threshold ?? 10);
          return (
            <TouchableOpacity style={styles.productRow} onPress={() => setStockModalProduct(item)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>{item.name}</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <Text style={styles.productMeta}>Code: {item.code} · Stock: {item.stock}</Text>
                  {isLow && (
                    <View style={styles.lowStockBadge}>
                      <Text style={styles.lowStockText}>LOW</Text>
                    </View>
                  )}
                </View>
              </View>
              <Text style={styles.productPrice}>{formatKsh(item.price)}</Text>
              <TouchableOpacity style={styles.deleteButton} onPress={() => handleDeleteProduct(item)}>
                <Trash2 size={14} color={colors.clay} />
              </TouchableOpacity>
            </TouchableOpacity>
          );
        }}
      />

      <Modal visible={showAddForm} animationType="slide" transparent>
        <AddProductForm
          prefillCode={prefillCode}
          categories={categories}
          onCancel={() => setShowAddForm(false)}
          onSaved={() => { setShowAddForm(false); refresh(); }}
        />
      </Modal>

      <Modal visible={!!stockModalProduct} animationType="slide" transparent>
        {stockModalProduct && (
          <AddStockModal
            product={stockModalProduct}
            onCancel={() => setStockModalProduct(null)}
            onSaved={() => { setStockModalProduct(null); refresh(); }}
          />
        )}
      </Modal>

      <Modal visible={showAddCategory} animationType="fade" transparent>
        <AddCategoryModal
          onCancel={() => setShowAddCategory(false)}
          onSaved={() => { setShowAddCategory(false); refresh(); }}
        />
      </Modal>

      <Modal visible={showExportPeriodPicker} animationType="fade" transparent>
        <View style={styles.modalBackdrop}>
          <View style={styles.periodPickerSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>{exportType === 'sales' ? 'Export Sales' : 'Export Stock'}</Text>
              <TouchableOpacity onPress={() => setShowExportPeriodPicker(false)}><X size={18} color={colors.mutedText} /></TouchableOpacity>
            </View>
            <Text style={styles.label}>How far back should data go?</Text>
            {['Daily', 'Weekly', 'Monthly', 'Yearly', 'All time'].map((p) => (
              <TouchableOpacity key={p} style={styles.periodOption} onPress={() => handleExport(p)}>
                <Calendar size={14} color={colors.coffee} />
                <Text style={styles.periodOptionText}>{p}</Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

function AddCategoryModal({ onCancel, onSaved }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [name, setName] = useState('');
  async function handleSave() {
    if (!name.trim()) return;
    await addCategory(name.trim());
    onSaved();
  }
  return (
    <View style={styles.centerBackdrop}>
      <View style={styles.centerCard}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>New Category</Text>
          <TouchableOpacity onPress={onCancel}><X size={18} color={colors.mutedText} /></TouchableOpacity>
        </View>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="e.g. Beverages" autoFocus />
        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Text style={styles.saveButtonText}>Add Category</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function AddStockModal({ product, onCancel, onSaved }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [qty, setQty] = useState('');
  const [history, setHistory] = useState([]);
  const [currentStock, setCurrentStock] = useState(product.stock);

  const loadHistory = useCallback(async () => {
    const h = await getStockHistory(product.id);
    setHistory(h.slice(0, 5));
  }, [product.id]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  async function handleAdd() {
    const n = Math.abs(Number(qty));
    if (!n || n <= 0) {
      Alert.alert('Enter a quantity', 'How many units are you adding?');
      return;
    }
    try {
      await addStock(product.id, n, 'Manual/scan restock');
      setCurrentStock(prev => prev + n);
      setQty('');
      loadHistory();
    } catch (e) {
      Alert.alert('Could not save stock update', e.message || 'Please try again.');
    }
  }

  return (
    <View style={styles.modalBackdrop}>
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{product.name}</Text>
          <TouchableOpacity onPress={onCancel}><X size={18} color={colors.mutedText} /></TouchableOpacity>
        </View>
        <Text style={styles.remainingLabel}>Remaining stock</Text>
        <Text style={styles.remainingValue}>{currentStock}</Text>

        <Text style={styles.label}>Add Quantity</Text>
        <TextInput
          style={styles.input}
          value={qty}
          onChangeText={setQty}
          keyboardType="numeric"
          placeholder="0"
        />

        <TouchableOpacity style={styles.saveButton} onPress={handleAdd}>
          <Save size={14} color={colors.gradientBottom} />
          <Text style={styles.saveButtonText}>Add to Stock</Text>
        </TouchableOpacity>

        <View style={styles.historyLabelRow}>
          <History size={12} color={colors.mutedText} />
          <Text style={styles.historyLabel}>Last 5 Transactions</Text>
        </View>
        <ScrollView style={{ maxHeight: 160 }} keyboardShouldPersistTaps="handled">
          {history.length === 0 && <Text style={{ fontSize: 12, color: colors.mutedText }}>No additions recorded yet.</Text>}
          {history.map((h) => (
            <View key={h.id} style={styles.historyRow}>
              <View>
                <Text style={styles.historyNote}>{h.note}</Text>
                <Text style={styles.historyDate}>{h.date}</Text>
              </View>
              <Text style={styles.historyChange}>+{h.change_qty} → {h.resulting_stock}</Text>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
  );
}

function AddProductForm({ prefillCode, categories, onCancel, onSaved }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [name, setName] = useState('');
  const [code, setCode] = useState(prefillCode || '');
  const [category, setCategory] = useState('');
  const [price, setPrice] = useState('');
  const [stock, setStock] = useState('');
  const [lowStock, setLowStock] = useState('10');
  // ⬇️ ADDED: Category search state
  const [catSearch, setCatSearch] = useState('');

  // ⬇️ ADDED: Filter categories based on search
  const filteredCategories = categories.filter(c => 
    c.toLowerCase().includes(catSearch.toLowerCase())
  );

  async function handleSave() {
    if (!name || !code || !category) {
      Alert.alert('Missing info', 'Name, code, and category are required.');
      return;
    }
    try {
      await addProduct({
        name,
        code,
        category,
        price: Math.abs(Number(price) || 0),
        stock: Math.abs(Number(stock) || 0),
        low_stock_threshold: Math.abs(Number(lowStock) || 10)
      });
      onSaved();
    } catch (e) {
      Alert.alert('Could not save', e.message);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.modalBackdrop}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 40 : 0}
    >
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Add Product</Text>
          <TouchableOpacity onPress={onCancel}><X size={18} color={colors.mutedText} /></TouchableOpacity>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <Text style={styles.label}>Name</Text>
          <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Product name" />

          <Text style={styles.label}>Code</Text>
          <TextInput style={styles.input} value={code} onChangeText={setCode} placeholder="Barcode / SKU" />

          <Text style={styles.label}>Category</Text>
          {categories.length === 0 ? (
            <Text style={{ color: colors.clay, fontSize: 12, marginTop: 4 }}>No categories yet. Please add one first.</Text>
          ) : (
            <>
              {/* ⬇️ ADDED: Category Search Bar */}
              <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceInput, borderWidth: 1, borderColor: colors.cardBorder, borderRadius: 12, paddingHorizontal: 10, marginTop: 8, marginBottom: 8 }}>
                <Search size={14} color={colors.mutedText} />
                <TextInput 
                  style={{ flex: 1, paddingVertical: 8, paddingHorizontal: 8, fontSize: 13 }} 
                  placeholder="Search categories..." 
                  placeholderTextColor={colors.mutedText}
                  value={catSearch}
                  onChangeText={setCatSearch}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
              >
                {/* ⬇️ UPDATED: Map over filteredCategories instead of categories */}
                {filteredCategories.map((cat) => (
                  <TouchableOpacity
                    key={cat}
                    onPress={() => setCategory(cat)}
                    style={[styles.largeChip, category === cat ? styles.chipActive : styles.chipInactive, { marginRight: 10 }]}
                  >
                    <Text style={category === cat ? styles.largeChipTextActive : styles.largeChipTextInactive}>{cat}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}

          <View style={{ flexDirection: 'row', gap: 12, marginTop: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Price (KSh)</Text>
              <TextInput style={styles.input} value={price} onChangeText={setPrice} keyboardType="numeric" placeholder="0" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Stock</Text>
              <TextInput style={styles.input} value={stock} onChangeText={setStock} keyboardType="numeric" placeholder="0" />
            </View>
          </View>

          <Text style={styles.label}>Low Stock Alert Level</Text>
          <TextInput style={styles.input} value={lowStock} onChangeText={setLowStock} keyboardType="numeric" placeholder="10" />

          <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
            <Save size={14} color={colors.gradientBottom} />
            <Text style={styles.saveButtonText}>Save Product</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const createStyles = (c) => StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: c.bodyText },
  subtitle: { fontSize: 12, color: c.mutedText, marginTop: 2 },
  actionsRow: { flexDirection: 'row', gap: 8, paddingHorizontal: 20, marginBottom: 8 },
  primaryAction: { flex: 1, backgroundColor: c.coffee, borderRadius: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  secondaryDarkAction: { flex: 1, backgroundColor: c.forest, borderRadius: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  primaryActionText: { color: c.gradientBottom, fontSize: 12, fontWeight: '600' },
  outlineAction: { flex: 1, backgroundColor: c.cardBg, borderWidth: 1, borderColor: c.surfaceInput, borderRadius: 16, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  outlineActionText: { color: c.bodyText, fontSize: 11, fontWeight: '600' },
  searchBar: { marginHorizontal: 20, marginBottom: 10, backgroundColor: c.surfaceGlassStrong, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.surfaceInput },
  searchInput: { flex: 1, fontSize: 14, color: c.ink },
  chipRow: { flexGrow: 0, marginBottom: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20 },
  largeChip: { paddingHorizontal: 18, paddingVertical: 12, borderRadius: 24 },
  chipActive: { backgroundColor: c.coffee },
  chipInactive: { backgroundColor: c.surfaceGlass, borderWidth: 1, borderColor: c.cardBorder },
  chipTextActive: { fontSize: 11, fontWeight: '600', color: c.gradientBottom },
  chipTextInactive: { fontSize: 11, fontWeight: '600', color: c.mutedText },
  largeChipTextActive: { fontSize: 14, fontWeight: '600', color: c.gradientBottom },
  largeChipTextInactive: { fontSize: 14, fontWeight: '600', color: c.mutedText },
  addCategoryChip: { width: 28, height: 28, borderRadius: 14, backgroundColor: c.forest, alignItems: 'center', justifyContent: 'center' },
  emptyText: { fontSize: 13, color: c.mutedText, textAlign: 'center', marginTop: 24 },
  productRow: { backgroundColor: c.cardBg, borderRadius: 16, paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', marginBottom: 10, borderWidth: 1, borderColor: c.borderGlass },
  productName: { fontSize: 14, color: c.ink, fontWeight: '600' },
  productMeta: { fontSize: 12, color: c.mutedText },
  lowStockBadge: { backgroundColor: c.error, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  lowStockText: { color: c.textInverse, fontSize: 9, fontWeight: '700' },
  productPrice: { fontSize: 14, color: c.bodyText, fontWeight: '600', marginRight: 10 },
  deleteButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: c.deleteChipBg, alignItems: 'center', justifyContent: 'center' },
  modalBackdrop: { flex: 1, backgroundColor: c.overlayStrong, justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: c.gradientBottom, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, maxHeight: '85%' },
  centerBackdrop: { flex: 1, backgroundColor: c.overlayStrong, alignItems: 'center', justifyContent: 'center', padding: 24 },
  centerCard: { width: '100%', backgroundColor: c.gradientBottom, borderRadius: 20, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: c.bodyText },
  periodPickerSheet: { backgroundColor: c.gradientBottom, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  periodOption: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: c.cardBorder },
  periodOptionText: { fontSize: 14, color: c.ink, fontWeight: '500' },
  label: { fontSize: 10, textTransform: 'uppercase', color: c.mutedText, fontWeight: '600', marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: c.surfaceInput, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, borderWidth: 1, borderColor: c.cardBorder },
  saveButton: { backgroundColor: c.coffee, borderRadius: 16, paddingVertical: 14, marginTop: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  saveButtonText: { color: c.gradientBottom, fontSize: 14, fontWeight: '700' },
  remainingLabel: { fontSize: 11, textTransform: 'uppercase', color: c.mutedText, fontWeight: '600' },
  remainingValue: { fontSize: 32, color: c.bodyText, fontWeight: '700', marginBottom: 4 },
  historyLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 18, marginBottom: 8 },
  historyLabel: { fontSize: 10, textTransform: 'uppercase', color: c.mutedText, fontWeight: '700' },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: c.cardBorder },
  historyNote: { fontSize: 12, color: c.ink },
  historyDate: { fontSize: 10, color: c.mutedText, marginTop: 1 },
  historyChange: { fontSize: 12, color: c.forest, fontWeight: '700' },
});
