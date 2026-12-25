import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Modal, Pressable } from 'react-native';
import { Bell, AlertTriangle, Clock } from 'lucide-react-native';
import { colors, formatKsh } from '../theme/theme';
import { getProducts, getCustomers } from '../db/database';

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [lowStock, setLowStock] = useState([]);
  const [overdue, setOverdue] = useState([]);

  useEffect(() => {
    async function load() {
      const products = await getProducts();
      const customers = await getCustomers();
      setLowStock(products.filter((p) => p.stock <= p.low_stock_threshold));
      setOverdue(customers.filter((c) => c.owed > 0));
    }
    load();
  }, [open]);

  const count = lowStock.length + overdue.length;

  return (
    <>
      <TouchableOpacity style={styles.bell} onPress={() => setOpen(true)}>
        <Bell size={16} color={colors.bodyText} />
        {count > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{count}</Text>
          </View>
        )}
      </TouchableOpacity>

      <Modal visible={open} transparent animationType="fade">
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>Notifications</Text>

            {lowStock.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.clay }]}>LOW STOCK</Text>
                {lowStock.map((p) => (
                  <View key={p.id} style={styles.row}>
                    <AlertTriangle size={13} color={colors.clay} />
                    <Text style={styles.rowText}>{p.name} — {p.stock} left</Text>
                  </View>
                ))}
              </View>
            )}

            {overdue.length > 0 && (
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: colors.coffee }]}>OVERDUE DEBTS</Text>
                {overdue.map((c) => (
                  <View key={c.id} style={styles.row}>
                    <Clock size={13} color={colors.coffee} />
                    <Text style={styles.rowText}>{c.name} owes {formatKsh(c.owed)}</Text>
                  </View>
                ))}
              </View>
            )}

            {count === 0 && <Text style={styles.emptyText}>You're all caught up.</Text>}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  bell: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.5)', alignItems: 'center', justifyContent: 'center' },
  badge: { position: 'absolute', top: -2, right: -2, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.coffee, alignItems: 'center', justifyContent: 'center' },
  badgeText: { fontSize: 9, color: colors.gradientBottom, fontWeight: '700' },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.2)' },
  panel: { position: 'absolute', top: 90, right: 20, width: 260, backgroundColor: '#FFFFFF', borderRadius: 16, padding: 14, shadowColor: '#000', shadowOpacity: 0.15, shadowRadius: 12, elevation: 6 },
  panelTitle: { fontSize: 11, textTransform: 'uppercase', color: colors.mutedText, fontWeight: '700', marginBottom: 8 },
  section: { marginBottom: 8 },
  sectionLabel: { fontSize: 9, textTransform: 'uppercase', fontWeight: '700', marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 3 },
  rowText: { fontSize: 12, color: colors.ink },
  emptyText: { fontSize: 12, color: colors.mutedText },
});
