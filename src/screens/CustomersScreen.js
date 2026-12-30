import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, StyleSheet, Modal, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { UserPlus, Phone, ChevronDown, ChevronUp, X, Save, History, PlusCircle, Search, Trash2 } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { getCustomers, addCustomer, addCustomerTransaction, deleteCustomer } from '../db/database';
import DueDatePicker from '../components/DueDatePicker';

const TRANSACTION_TYPES = [
  { key: 'deposit', label: 'Deposit', color: colors => colors.coffee },
  { key: 'debt', label: 'Debt', color: colors => colors.clay },
  { key: 'payment', label: 'Payment', color: colors => colors.forest },
];

// Very small YYYY-MM-DD sanity check — no external date-picker dependency needed.
function isValidDateString(s) {
  if (!s) return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s);
  return !Number.isNaN(d.getTime());
}

function isOverdue(dueDate) {
  if (!dueDate || !isValidDateString(dueDate)) return false;
  const due = new Date(dueDate);
  due.setHours(23, 59, 59, 999);
  return due.getTime() < Date.now();
}

export default function CustomersScreen() {
  const { colors, formatKsh } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [customers, setCustomers] = useState([]);
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [transactionCustomer, setTransactionCustomer] = useState(null);

  const refresh = useCallback(() => {
    getCustomers().then(setCustomers);
  }, []);

  useFocusEffect(refresh);

  const filteredCustomers = customers.filter(
    (c) => c.name.toLowerCase().includes(query.toLowerCase()) || (c.phone || '').includes(query)
  );

  function handleDeleteCustomer(customer) {
    Alert.alert(
      'Delete Customer',
      `Delete ${customer.name}? Their transaction history will be removed. Past sales stay in Reports but will no longer be linked to them.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCustomer(customer.id);
              if (expandedId === customer.id) setExpandedId(null);
              refresh();
            } catch (e) {
              Alert.alert('Error', 'Could not delete customer.');
            }
          },
        },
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
        <Text style={styles.title}>Customers</Text>
        <Text style={styles.subtitle}>{customers.length} customers</Text>
      </View>

      <View style={{ paddingHorizontal: 20, marginBottom: 10 }}>
        <View style={styles.searchBar}>
          <Search size={15} color={colors.coffee} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search by name or phone…"
            placeholderTextColor={colors.placeholderText}
            value={query}
            onChangeText={setQuery}
          />
        </View>
      </View>

      <View style={{ paddingHorizontal: 20, marginBottom: 12 }}>
        <TouchableOpacity style={styles.addButton} onPress={() => setShowForm(true)}>
          <UserPlus size={15} color={colors.gradientBottom} />
          <Text style={styles.addButtonText}>Add Customer</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 16 }}
        data={filteredCustomers}
        keyExtractor={(item) => String(item.id)}
        ListEmptyComponent={<Text style={styles.emptyText}>No customers match that search.</Text>}
        renderItem={({ item }) => {
          const expanded = expandedId === item.id;
          return (
            <View style={styles.customerCard}>
              <TouchableOpacity
                style={styles.customerHeader}
                onPress={() => setExpandedId(expanded ? null : item.id)}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.customerName}>{item.name}</Text>
                  <View style={styles.phoneRow}>
                    <Phone size={11} color={colors.mutedText} />
                    <Text style={styles.customerPhone}>{item.phone}</Text>
                  </View>
                </View>
                <View style={styles.customerFigures}>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.depositLabel}>Deposit {formatKsh(item.deposit)}</Text>
                    <Text style={styles.owedLabel}>Owed {formatKsh(item.owed)}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.deleteButton}
                    onPress={(e) => { e.stopPropagation && e.stopPropagation(); handleDeleteCustomer(item); }}
                  >
                    <Trash2 size={14} color={colors.clay} />
                  </TouchableOpacity>
                  {expanded ? <ChevronUp size={14} color={colors.mutedText} /> : <ChevronDown size={14} color={colors.mutedText} />}
                </View>
              </TouchableOpacity>

              {expanded && (
                <View style={styles.historySection}>
                  <View style={styles.historyTopRow}>
                    <View style={styles.historyLabelRow}>
                      <History size={11} color={colors.mutedText} />
                      <Text style={styles.historyLabel}>History</Text>
                    </View>
                    <TouchableOpacity style={styles.addTransactionButton} onPress={() => setTransactionCustomer(item)}>
                      <PlusCircle size={12} color={colors.gradientBottom} />
                      <Text style={styles.addTransactionText}>Add Transaction</Text>
                    </TouchableOpacity>
                  </View>
                  {item.history.length === 0 ? (
                    <Text style={styles.noHistory}>No activity yet.</Text>
                  ) : (
                    item.history.map((h) => {
                      const overdue = h.type === 'debt' && isOverdue(h.due_date) && item.owed > 0;
                      return (
                        <View key={h.id} style={styles.historyRow}>
                          <View style={{ flex: 1 }}>
                            <Text style={styles.historyDesc}>{h.description}</Text>
                            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                              <Text style={styles.historyDate}>{h.date}</Text>
                              {h.due_date ? (
                                <Text style={[styles.historyDueDate, overdue && styles.historyDueDateOverdue]}>
                                  {overdue ? `OVERDUE — was due ${h.due_date}` : `Due ${h.due_date}`}
                                </Text>
                              ) : null}
                            </View>
                          </View>
                          <Text
                            style={[
                              styles.historyAmount,
                              { color: h.type === 'debt' ? colors.clay : h.type === 'payment' ? colors.forest : colors.coffee },
                            ]}
                          >
                            {h.type === 'payment' ? '+' : ''}{formatKsh(h.amount)}
                          </Text>
                        </View>
                      );
                    })
                  )}
                </View>
              )}
            </View>
          );
        }}
      />

      <Modal visible={showForm} animationType="slide" transparent>
        <AddCustomerForm onCancel={() => setShowForm(false)} onSaved={() => { setShowForm(false); refresh(); }} />
      </Modal>

      <Modal visible={!!transactionCustomer} animationType="slide" transparent>
        {transactionCustomer && (
          <AddTransactionModal
            customer={transactionCustomer}
            onCancel={() => setTransactionCustomer(null)}
            onSaved={() => { setTransactionCustomer(null); refresh(); }}
          />
        )}
      </Modal>
    </LinearGradient>
  );
}

function AddTransactionModal({ customer, onCancel, onSaved }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [type, setType] = useState('deposit');
  const [amount, setAmount] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState(null);

  async function handleSave() {
    const n = Number(amount);
    if (!n || n <= 0) {
      Alert.alert('Enter an amount', 'How much was this transaction for?');
      return;
    }
    try {
      await addCustomerTransaction(customer.id, type, n, description, type === 'debt' ? dueDate : null);
      onSaved();
    } catch (e) {
      Alert.alert('Could not save transaction', e.message || 'Please try again.');
    }
  }

  return (
    <View style={styles.modalBackdrop}>
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>{customer.name}</Text>
          <TouchableOpacity onPress={onCancel}><X size={18} color={colors.mutedText} /></TouchableOpacity>
        </View>

        <Text style={styles.label}>Transaction Type</Text>
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
          {TRANSACTION_TYPES.map((t) => {
            const active = type === t.key;
            const c = t.color(colors);
            return (
              <TouchableOpacity
                key={t.key}
                onPress={() => setType(t.key)}
                style={[styles.typeOption, { borderColor: c }, active && { backgroundColor: c }]}
              >
                <Text style={{ fontSize: 12, fontWeight: '700', color: active ? colors.gradientBottom : c }}>{t.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <Text style={styles.label}>Amount (KSh)</Text>
        <TextInput style={styles.input} value={amount} onChangeText={setAmount} keyboardType="numeric" placeholder="0" />

        <Text style={styles.label}>Note (optional)</Text>
        <TextInput style={styles.input} value={description} onChangeText={setDescription} placeholder="e.g. Paid via M-Pesa" />

        {type === 'debt' && <DueDatePicker value={dueDate} onChange={setDueDate} />}

        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Save size={14} color={colors.gradientBottom} />
          <Text style={styles.saveButtonText}>Save Transaction</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

function AddCustomerForm({ onCancel, onSaved }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [deposit, setDeposit] = useState('');
  const [owed, setOwed] = useState('');

  async function handleSave() {
    if (!name) {
      Alert.alert('Missing info', 'Customer name is required.');
      return;
    }
    try {
      await addCustomer({ name, phone, deposit, owed });
      onSaved();
    } catch (e) {
      Alert.alert('Could not save customer', e.message || 'Please try again.');
    }
  }

  return (
    <View style={styles.modalBackdrop}>
      <View style={styles.modalSheet}>
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Add Customer</Text>
          <TouchableOpacity onPress={onCancel}><X size={18} color={colors.mutedText} /></TouchableOpacity>
        </View>

        <Text style={styles.label}>Name</Text>
        <TextInput style={styles.input} value={name} onChangeText={setName} placeholder="Customer name" />

        <Text style={styles.label}>Phone Number</Text>
        <TextInput style={styles.input} value={phone} onChangeText={setPhone} placeholder="07XX XXX XXX" keyboardType="phone-pad" />

        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Deposit (KSh)</Text>
            <TextInput style={styles.input} value={deposit} onChangeText={setDeposit} keyboardType="numeric" placeholder="0" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Hire Purchase / Debt (KSh)</Text>
            <TextInput style={styles.input} value={owed} onChangeText={setOwed} keyboardType="numeric" placeholder="0" />
          </View>
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
          <Save size={14} color={colors.gradientBottom} />
          <Text style={styles.saveButtonText}>Save Customer</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const createStyles = (c) => StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12 },
  title: { fontSize: 24, fontWeight: '700', color: c.bodyText },
  subtitle: { fontSize: 12, color: c.mutedText, marginTop: 2 },
  addButton: { backgroundColor: c.coffee, borderRadius: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  searchBar: { backgroundColor: c.surfaceGlassStrong, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderColor: c.surfaceInput },
  searchInput: { flex: 1, fontSize: 14, color: c.ink },
  emptyText: { fontSize: 13, color: c.mutedText, textAlign: 'center', marginTop: 24 },
  addButtonText: { color: c.gradientBottom, fontSize: 13, fontWeight: '600' },
  customerCard: { backgroundColor: c.cardBg, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: c.borderGlass, overflow: 'hidden' },
  customerHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12 },
  customerName: { fontSize: 14, color: c.ink, fontWeight: '600' },
  phoneRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  customerPhone: { fontSize: 11, color: c.mutedText },
  customerFigures: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  deleteButton: { width: 28, height: 28, borderRadius: 14, backgroundColor: c.deleteChipBg || 'rgba(239,68,68,0.12)', alignItems: 'center', justifyContent: 'center' },
  depositLabel: { fontSize: 10, color: c.forest, fontWeight: '700' },
  owedLabel: { fontSize: 10, color: c.clay, fontWeight: '700' },
  historySection: { paddingHorizontal: 16, paddingBottom: 12, paddingTop: 4, borderTopWidth: 1, borderTopColor: c.cardBorder },
  historyTopRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 6, marginBottom: 6 },
  historyLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  historyLabel: { fontSize: 10, textTransform: 'uppercase', color: c.mutedText, fontWeight: '700' },
  addTransactionButton: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: c.coffee, borderRadius: 14, paddingHorizontal: 10, paddingVertical: 5 },
  addTransactionText: { fontSize: 10, fontWeight: '700', color: c.gradientBottom },
  noHistory: { fontSize: 12, color: c.mutedText },
  historyRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  historyDesc: { fontSize: 12, color: c.ink },
  historyDate: { fontSize: 10, color: c.mutedText },
  historyDueDate: { fontSize: 10, color: c.mutedText, fontStyle: 'italic' },
  historyDueDateOverdue: { color: c.error, fontWeight: '700', fontStyle: 'normal' },
  historyAmount: { fontSize: 12, fontWeight: '600' },
  modalBackdrop: { flex: 1, backgroundColor: c.overlayStrong, justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: c.gradientBottom, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 16, fontWeight: '700', color: c.bodyText },
  label: { fontSize: 10, textTransform: 'uppercase', color: c.mutedText, fontWeight: '600', marginTop: 10, marginBottom: 4 },
  input: { backgroundColor: c.surfaceInput, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, borderWidth: 1, borderColor: c.cardBorder },
  typeOption: { flex: 1, borderWidth: 1.5, borderRadius: 12, paddingVertical: 10, alignItems: 'center' },
  saveButton: { backgroundColor: c.coffee, borderRadius: 16, paddingVertical: 14, marginTop: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  saveButtonText: { color: c.gradientBottom, fontSize: 14, fontWeight: '700' },
});
