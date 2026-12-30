import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet, Dimensions, Alert } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { PieChart } from 'react-native-chart-kit';
import { ChevronDown, ChevronUp, Receipt, Pencil } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { getOrders } from '../db/database';

const screenWidth = Dimensions.get('window').width;
const PERIODS = ['Daily', 'Weekly', 'Monthly', 'Yearly', 'All time'];

// Generates ORD-098260724 (098 = ID, 260724 = DDMMYY)
function formatOrderCode(order) {
  const date = new Date(order.created_at);
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yy = String(date.getFullYear()).slice(-2);
  const paddedId = String(order.id).padStart(3, '0');
  return `ORD-${paddedId}${dd}${mm}${yy}`;
}

function filterOrdersByPeriod(orders, period) {
  if (period === 'All time') return orders;
  const now = new Date();
  const cutoff = new Date(now);
  if (period === 'Daily') cutoff.setHours(0, 0, 0, 0);
  else if (period === 'Weekly') cutoff.setDate(now.getDate() - 7);
  else if (period === 'Monthly') cutoff.setMonth(now.getMonth() - 1);
  else if (period === 'Yearly') cutoff.setFullYear(now.getFullYear() - 1);
  return orders.filter((o) => new Date(o.created_at) >= cutoff);
}

function buildPeriodSeries(periodOrders, period) {
  const buckets = {
    Daily: ['6a', '8a', '10a', '12p', '2p', '4p', '6p'], // 6 AM to 7 PM
    Weekly: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    Monthly: ['Wk 1', 'Wk 2', 'Wk 3', 'Wk 4'],
    Yearly: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
    'All time': ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  }[period];

  const rows = buckets.map(() => [0, 0, 0]);
  const typeIndex = { cash: 0, mobile_money: 1, debt: 2 };

  periodOrders.forEach((order) => {
    const date = new Date(order.created_at);
    let idx = 0;
    if (period === 'Weekly') idx = (date.getDay() + 6) % 7;
    else if (period === 'Monthly') idx = Math.min(3, Math.floor((date.getDate() - 1) / 7));
    else if (period === 'Yearly' || period === 'All time') idx = date.getMonth();
    else {
      // Daily: 6 AM to 7 PM (2-hour buckets)
      const hour = date.getHours();
      idx = Math.max(0, Math.min(6, Math.floor((hour - 6) / 2)));
    }
    const col = typeIndex[order.payment_type] ?? 0;
    rows[idx][col] += order.total;
  });

  return { labels: buckets, data: rows };
}

function buildPaymentTypeBreakdown(orders, T) {
  const totals = { cash: 0, mobile_money: 0, debt: 0 };
  orders.forEach((o) => { totals[o.payment_type] = (totals[o.payment_type] || 0) + o.total; });
  return T.PAYMENT_TYPES.map((pt) => ({
    name: pt.label,
    population: totals[pt.key] || 0, // already exact KSh, so the pie matches real cash by construction
    color: pt.color,
    legendFontColor: T.colors.mutedText,
    legendFontSize: 11,
  })).filter((d) => d.population > 0);
}

// Uses each order item's category exactly as it was recorded at sale time
// (snapshotted onto order_items in the database), rather than re-deriving it
// from the current product list — so renaming/deleting a category later
// doesn't retroactively change historical reports. Manual account-adjustment
// "orders" (is_manual_entry) are excluded since they aren't real product sales.
// Pie size is based on REVENUE, not item count, so the visual split matches
// the actual cash split — tap a slice's chip below for the exact amount.
function buildCategoryBreakdown(orders, T) {
  const totals = {};
  orders.forEach((order) => {
    if (order.is_manual_entry) return;
    order.items.forEach((item) => {
      const cat = item.category || 'Uncategorized';
      if (!totals[cat]) totals[cat] = { qty: 0, revenue: 0 };
      totals[cat].qty += item.qty;
      totals[cat].revenue += item.price * item.qty;
    });
  });

  return Object.keys(totals).map((cat, i) => ({
    name: cat,
    population: totals[cat].revenue,
    qty: totals[cat].qty,
    revenue: totals[cat].revenue,
    color: T.colorForCategory(cat, i),
    legendFontColor: T.colors.mutedText,
    legendFontSize: 11,
  })).filter((d) => d.population > 0);
}

export default function ReportsScreen({ navigation }) {
  const { colors, formatKsh, colorForCategory, PAYMENT_TYPES, paymentTypeInfo } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [orders, setOrders] = useState([]);
  const [period, setPeriod] = useState('Weekly');
  const [selectedBucket, setSelectedBucket] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [activeBar, setActiveBar] = useState(null);
  const [activeCategory, setActiveCategory] = useState(null);
  const [activePayment, setActivePayment] = useState(null);

  const refresh = useCallback(() => {
    getOrders().then(setOrders);
  }, []);
  useFocusEffect(refresh);

  const periodOrders = filterOrdersByPeriod(orders, period);
  const series = buildPeriodSeries(periodOrders, period);
  const paymentBreakdown = buildPaymentTypeBreakdown(periodOrders, { PAYMENT_TYPES, colors });
  const categoryData = buildCategoryBreakdown(periodOrders, { colorForCategory, colors });

  function selectBucket(idx) {
    setSelectedBucket(selectedBucket === idx ? null : idx);
  }

  function editInCheckout(order) {
    if (order.is_manual_entry) {
      Alert.alert(
        'Not a product sale',
        'This entry came from a debt/deposit/payment logged on the Customers tab, not a checkout sale — adjust or reverse it from there instead.'
      );
      return;
    }
    navigation.navigate('Checkout', { editOrder: order });
  }

  const chartConfig = {
    backgroundGradientFrom: colors.cardBgSolid,
    backgroundGradientTo: colors.cardBgSolid,
    decimalPlaces: 0,
    color: () => colors.coffee,
    labelColor: () => colors.mutedText,
  };

  // Render Custom Grouped Bar Chart (Side-by-Side)
  const renderCustomBarChart = () => {
    const maxValue = Math.max(...series.data.flat(), 1);
    const chartHeight = 200;

    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: chartHeight, paddingHorizontal: 8, paddingVertical: 24 }}>
          {series.labels.map((label, idx) => {
            const values = series.data[idx]; // [cash, mobile_money, debt]
            return (
              <View key={label} style={{ alignItems: 'center', marginHorizontal: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: chartHeight - 40, gap: 6 }}>
                  {PAYMENT_TYPES.map((pt, i) => {
                    const val = values[i];
                    const h = (val / maxValue) * (chartHeight - 50);
                    const isActive = activeBar && activeBar.idx === idx && activeBar.type === pt.key;
                    const barColor = pt.key === 'debt' ? colors.error : pt.color;

                    return (
                      <TouchableOpacity
                        key={pt.key}
                        onPress={() => setActiveBar(isActive ? null : { idx, type: pt.key })}
                        style={{
                          width: 14,
                          height: Math.max(h, 4),
                          backgroundColor: barColor,
                          borderRadius: 4,
                          opacity: activeBar && !isActive ? 0.4 : 1,
                          justifyContent: 'flex-start',
                          alignItems: 'center'
                        }}
                      >
                        {isActive && (
                          <View style={{ position: 'absolute', top: -28, backgroundColor: colors.ink, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, zIndex: 10 }}>
                            <Text style={{ color: colors.textInverse, fontSize: 9, fontWeight: '700' }}>{formatKsh(val)}</Text>
                          </View>
                        )}
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <Text style={{ fontSize: 10, color: colors.mutedText, marginTop: 8, fontWeight: '600' }}>{label}</Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    );
  };

  return (
    <LinearGradient
      colors={[colors.gradientTop, colors.gradientMid1, colors.gradientMid2, colors.gradientBottom]}
      locations={[0, 0.22, 0.45, 1]}
      style={styles.container}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Reports</Text>
        <Text style={styles.subtitle}>Sales trends & order history</Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 24 }}>
        <View style={styles.periodToggle}>
          {PERIODS.map((p) => (
            <TouchableOpacity
              key={p}
              onPress={() => { setPeriod(p); setSelectedBucket(null); setActiveBar(null); setActiveCategory(null); setActivePayment(null); }}
              style={[styles.periodButton, period === p && styles.periodButtonActive]}
            >
              <Text style={period === p ? styles.periodTextActive : styles.periodText}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={[styles.chartCard, { overflow: 'visible' }]}>
          <Text style={styles.chartLabel}>Sales Breakdown — {period}</Text>

          {/* Custom Legend */}
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 12, marginBottom: 12 }}>
            {PAYMENT_TYPES.map(pt => (
              <View key={pt.key} style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: pt.key === 'debt' ? colors.error : pt.color }} />
                <Text style={{ fontSize: 10, color: colors.mutedText, fontWeight: '600' }}>{pt.label}</Text>
              </View>
            ))}
          </View>

          {renderCustomBarChart()}

          <Text style={{ fontSize: 10, color: colors.clay, textAlign: 'center', marginTop: 4, fontStyle: 'italic' }}>
            Tap a bar to see the exact amount. Swipe horizontally if congested.
          </Text>

          <View style={styles.bucketRow}>
            {series.labels.map((label, idx) => {
              const active = selectedBucket === idx;
              return (
                <TouchableOpacity
                  key={label}
                  onPress={() => selectBucket(idx)}
                  style={[styles.bucketChip, active && styles.bucketChipActive]}
                >
                  <Text style={active ? styles.bucketChipTextActive : styles.bucketChipText}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {selectedBucket !== null && (
            <View style={styles.bucketDetail}>
              <Text style={styles.bucketDetailTitle}>{series.labels[selectedBucket]}</Text>
              {PAYMENT_TYPES.map((pt, i) => (
                <View key={pt.key} style={styles.bucketDetailRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <View style={[styles.paymentDot, { backgroundColor: pt.key === 'debt' ? colors.error : pt.color }]} />
                    <Text style={styles.bucketDetailLabel}>{pt.label}</Text>
                  </View>
                  <Text style={styles.bucketDetailAmount}>{formatKsh(series.data[selectedBucket][i])}</Text>
                </View>
              ))}
              <View style={[styles.bucketDetailRow, { borderTopWidth: 1, borderTopColor: colors.cardBorder, marginTop: 4, paddingTop: 6 }]}>
                <Text style={[styles.bucketDetailLabel, { fontWeight: '700' }]}>Total</Text>
                <Text style={[styles.bucketDetailAmount, { fontWeight: '700' }]}>
                  {formatKsh(series.data[selectedBucket].reduce((a, b) => a + b, 0))}
                </Text>
              </View>
            </View>
          )}
        </View>

        <View style={styles.chartCard}>
          <Text style={styles.chartLabel}>Transactions by Payment Type — {period}</Text>
          {paymentBreakdown.length === 0 ? (
            <Text style={styles.noDataText}>No sales recorded for this period.</Text>
          ) : (
            <>
              <PieChart
                data={paymentBreakdown}
                width={screenWidth - 72}
                height={160}
                chartConfig={chartConfig}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="8"
              />

              {/* Tap a payment type for its exact KSh figure — this pie is
                  already sized by revenue, so percentage and cash agree,
                  but the exact number is here for when you need it. */}
              <View style={styles.bucketRow}>
                {paymentBreakdown.map((pt, idx) => {
                  const active = activePayment === idx;
                  return (
                    <TouchableOpacity
                      key={pt.name}
                      onPress={() => setActivePayment(active ? null : idx)}
                      style={[
                        styles.bucketChip,
                        { backgroundColor: active ? pt.color : 'rgba(255,255,255,0.6)', borderColor: pt.color }
                      ]}
                    >
                      <Text style={[active ? styles.bucketChipTextActive : styles.bucketChipText, { color: active ? colors.textInverse : colors.mutedText }]}>
                        {pt.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {activePayment !== null && paymentBreakdown[activePayment] && (
                <View style={styles.bucketDetail}>
                  <Text style={styles.bucketDetailTitle}>{paymentBreakdown[activePayment].name}</Text>
                  <View style={styles.bucketDetailRow}>
                    <Text style={styles.bucketDetailLabel}>Exact Amount</Text>
                    <Text style={styles.bucketDetailAmount}>{formatKsh(paymentBreakdown[activePayment].population)}</Text>
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        {/* Category Pie Chart — sized by revenue, tap a category for the exact split */}
        <View style={styles.chartCard}>
          <Text style={styles.chartLabel}>Sales by Category — {period}</Text>
          {categoryData.length === 0 ? (
            <Text style={styles.noDataText}>No category sales recorded for this period.</Text>
          ) : (
            <>
              <PieChart
                data={categoryData}
                width={screenWidth - 72}
                height={150}
                chartConfig={chartConfig}
                accessor="population"
                backgroundColor="transparent"
                paddingLeft="8"
              />

              <View style={styles.bucketRow}>
                {categoryData.map((cat, idx) => {
                  const active = activeCategory === idx;
                  return (
                    <TouchableOpacity
                      key={cat.name}
                      onPress={() => setActiveCategory(active ? null : idx)}
                      style={[
                        styles.bucketChip,
                        { backgroundColor: active ? cat.color : 'rgba(255,255,255,0.6)', borderColor: cat.color }
                      ]}
                    >
                      <Text style={[active ? styles.bucketChipTextActive : styles.bucketChipText, { color: active ? colors.textInverse : colors.mutedText }]}>
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {activeCategory !== null && categoryData[activeCategory] && (
                <View style={styles.bucketDetail}>
                  <Text style={styles.bucketDetailTitle}>{categoryData[activeCategory].name}</Text>
                  <View style={styles.bucketDetailRow}>
                    <Text style={styles.bucketDetailLabel}>Items Sold</Text>
                    <Text style={styles.bucketDetailAmount}>{categoryData[activeCategory].qty}</Text>
                  </View>
                  <View style={styles.bucketDetailRow}>
                    <Text style={styles.bucketDetailLabel}>Exact Revenue</Text>
                    <Text style={styles.bucketDetailAmount}>{formatKsh(categoryData[activeCategory].revenue)}</Text>
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        <Text style={styles.sectionLabel}>RECENT ORDERS — {period}</Text>
        {periodOrders.length === 0 && (
          <Text style={styles.noDataText}>No orders in this period.</Text>
        )}
        {periodOrders.map((order) => {
          const expanded = expandedId === order.id;
          const itemCount = order.items.reduce((s, i) => s + i.qty, 0);
          const ptInfo = paymentTypeInfo(order.payment_type);
          const displayOrderCode = formatOrderCode(order);

          return (
            <View key={order.id} style={styles.orderCard}>
              <View style={styles.orderHeader}>
                <View style={{ flex: 1, marginRight: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Text style={styles.orderId}>{displayOrderCode}</Text>
                    {order.is_manual_entry === 1 && (
                      <View style={styles.manualBadge}><Text style={styles.manualBadgeText}>ACCOUNT ENTRY</Text></View>
                    )}
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <View style={[styles.paymentDot, { backgroundColor: ptInfo.color }]} />
                    <Text style={styles.orderMeta}>
                      {new Date(order.created_at).toLocaleString()} · {itemCount} item{itemCount !== 1 ? 's' : ''}
                    </Text>
                  </View>
                </View>

                <View style={styles.orderActions}>
                  <Text style={styles.orderTotal}>{formatKsh(order.total)}</Text>
                  <TouchableOpacity style={styles.iconButton} onPress={() => editInCheckout(order)}>
                    <Pencil size={16} color={colors.coffee} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.itemsButton}
                    onPress={() => setExpandedId(expanded ? null : order.id)}
                  >
                    <Receipt size={14} color={colors.gradientBottom} />
                    {expanded ? <ChevronUp size={14} color={colors.gradientBottom} /> : <ChevronDown size={14} color={colors.gradientBottom} />}
                  </TouchableOpacity>
                </View>
              </View>

              {expanded && (
                <View style={styles.itemsSection}>
                  {order.items.map((item, idx) => (
                    <View key={idx} style={styles.itemRow}>
                      <View>
                        <Text style={styles.itemName}>{item.product_name}</Text>
                        <Text style={styles.itemQty}>{item.qty} × {formatKsh(item.price)} · {item.category}</Text>
                      </View>
                      <Text style={styles.itemSubtotal}>{formatKsh(item.price * item.qty)}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          );
        })}
      </ScrollView>
    </LinearGradient>
  );
}

const createStyles = (c) => StyleSheet.create({
  container: { flex: 1 },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { fontSize: 24, fontWeight: '700', color: c.bodyText },
  subtitle: { fontSize: 12, color: c.mutedText, marginTop: 2 },
  periodToggle: { flexDirection: 'row', backgroundColor: c.surfaceGlass, borderRadius: 24, padding: 4, marginBottom: 16, flexWrap: 'wrap' },
  periodButton: { flex: 1, minWidth: 60, paddingVertical: 6, borderRadius: 20, alignItems: 'center' },
  periodButtonActive: { backgroundColor: c.coffee },
  periodText: { fontSize: 10, color: c.mutedText, fontWeight: '600' },
  periodTextActive: { fontSize: 10, color: c.gradientBottom, fontWeight: '600' },
  chartCard: { backgroundColor: c.cardBg, borderRadius: 16, padding: 12, marginBottom: 16, borderWidth: 1, borderColor: c.cardBgSolid },
  chartLabel: { fontSize: 10, textTransform: 'uppercase', color: c.mutedText, fontWeight: '700', marginBottom: 8 },
  bucketRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 16, justifyContent: 'center' },
  bucketChip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 14, borderWidth: 1, borderColor: c.cardBorder },
  bucketChipActive: { backgroundColor: c.coffee, borderColor: c.coffee },
  bucketChipText: { fontSize: 10, fontWeight: '600' },
  bucketChipTextActive: { fontSize: 10, color: c.gradientBottom, fontWeight: '600' },
  bucketDetail: { marginTop: 10, backgroundColor: c.cardBgSolid, borderRadius: 12, padding: 10 },
  bucketDetailTitle: { fontSize: 12, fontWeight: '700', color: c.bodyText, marginBottom: 6 },
  bucketDetailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 3 },
  bucketDetailLabel: { fontSize: 12, color: c.ink },
  bucketDetailAmount: { fontSize: 12, color: c.ink, fontWeight: '600' },
  noDataText: { fontSize: 12, color: c.mutedText, paddingVertical: 20, textAlign: 'center' },
  sectionLabel: { fontSize: 11, letterSpacing: 1, color: c.mutedText, fontWeight: '600', marginBottom: 10 },
  orderCard: { backgroundColor: c.cardBg, borderRadius: 16, marginBottom: 10, borderWidth: 1, borderColor: c.borderGlass, overflow: 'hidden' },
  orderHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 14 },
  orderId: { fontSize: 14, color: c.ink, fontWeight: '700' },
  manualBadge: { backgroundColor: c.chipBg, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
  manualBadgeText: { fontSize: 8, fontWeight: '700', color: c.mutedText },
  paymentDot: { width: 7, height: 7, borderRadius: 3.5 },
  orderMeta: { fontSize: 11, color: c.mutedText, flexShrink: 1 },
  orderActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  orderTotal: { fontSize: 13, color: c.bodyText, fontWeight: '600', marginRight: 4 },
  iconButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: c.chipBg, alignItems: 'center', justifyContent: 'center' },
  itemsButton: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: c.coffee, borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  itemsSection: { paddingHorizontal: 16, paddingBottom: 14, paddingTop: 4, borderTopWidth: 1, borderTopColor: c.cardBorder },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  itemName: { fontSize: 13, color: c.ink, fontWeight: '500' },
  itemQty: { fontSize: 11, color: c.mutedText },
  itemSubtotal: { fontSize: 13, color: c.coffee, fontWeight: '600' },
});
