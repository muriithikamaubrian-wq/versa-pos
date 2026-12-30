import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Alert, StyleSheet } from 'react-native';
import { SvgXml } from 'react-native-svg';
import { ArrowLeft } from 'lucide-react-native';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';
import { getProducts, saveProductLabel } from '../db/database';
import { codeSvg, nextSku, outputLabel } from '../utils/labels';

const EMPTY = { name: '', category: '', price: '', code_type: 'barcode' };

function Button({ title, onPress, active = true }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  return (
    <TouchableOpacity style={[styles.button, !active && styles.outline]} onPress={onPress}>
      <Text style={[styles.buttonText, !active && { color: colors.bodyText }]}>{title}</Text>
    </TouchableOpacity>
  );
}

export default function ProductCodesScreen({ navigation }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [tab, setTab] = useState('new');
  const [products, setProducts] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [search, setSearch] = useState('');
  const [openId, setOpenId] = useState(null);

  useEffect(() => { getProducts().then(setProducts); }, []);

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value, ...(key === 'name' || key === 'category' ? { id: undefined, code: undefined } : {}) }));
  const ready = form.name.trim() && form.category.trim() && Number(form.price) > 0;
  const code = form.code || (ready ? nextSku(form.name, form.category, products.map((p) => p.code)) : '');
  const matches = form.name && !form.id ? products.filter((p) => p.name.toLowerCase().includes(form.name.toLowerCase())).slice(0, 3) : [];

  async function save(print) {
    if (!ready) return Alert.alert('Missing details', 'Enter a name, category and price.');
    try {
      const product = { ...form, name: form.name.trim(), category: form.category.trim(), price: Number(form.price), code };
      await saveProductLabel(product);
      setProducts(await getProducts());
      setForm(EMPTY);
      if (print) await outputLabel(product);
      else Alert.alert('Saved', `${product.name}\n${code}`);
    } catch (e) {
      Alert.alert('Could not save', e.message);
    }
  }

  const q = search.toLowerCase();
  const saved = products.filter((p) => p.code_type && `${p.name} ${p.code} ${p.category} ${p.code_type}`.toLowerCase().includes(q));
  const preview = (value, type) => (
    <View style={{ height: type === 'qr' ? 160 : 90, marginVertical: 10 }}>
      <SvgXml xml={codeSvg(value, type)} width="100%" height="100%" />
    </View>
  );
  const input = (key, placeholder, extra) => (
    <TextInput style={styles.input} placeholder={placeholder} placeholderTextColor={colors.mutedText} value={form[key]} onChangeText={set(key)} {...extra} />
  );

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <TouchableOpacity onPress={() => navigation.goBack()}><ArrowLeft size={24} color={colors.bodyText} /></TouchableOpacity>
        <Text style={styles.title}>Product codes</Text>
      </View>
      <View style={styles.row}>
        <Button title="Generate code" active={tab === 'new'} onPress={() => setTab('new')} />
        <Button title="Saved codes" active={tab === 'saved'} onPress={() => setTab('saved')} />
      </View>
      <ScrollView keyboardShouldPersistTaps="handled">
        {tab === 'new' ? (
          <>
            {input('name', 'Product name, e.g. Fanta 300ml')}
            {matches.map((p) => (
              <TouchableOpacity key={p.id} style={styles.card} onPress={() => setForm({ id: p.id, name: p.name, category: p.category, price: String(p.price), code: p.code, code_type: p.code_type || 'barcode' })}>
                <Text style={styles.text}>Use existing: {p.name} ({p.code})</Text>
              </TouchableOpacity>
            ))}
            {input('category', 'Category, e.g. Soft Drinks')}
            {input('price', 'Selling price (KSh)', { keyboardType: 'numeric' })}
            <View style={styles.row}>
              <Button title="Barcode" active={form.code_type === 'barcode'} onPress={() => set('code_type')('barcode')} />
              <Button title="QR code" active={form.code_type === 'qr'} onPress={() => set('code_type')('qr')} />
            </View>
            {!!code && (
              <View style={styles.card}>
                {preview(code, form.code_type)}
                <Text style={[styles.text, { textAlign: 'center' }]}>{code}</Text>
              </View>
            )}
            <View style={styles.row}>
              <Button title="Save" active={false} onPress={() => save(false)} />
              <Button title="Save & Print" onPress={() => save(true)} />
            </View>
          </>
        ) : (
          <>
            <TextInput style={styles.input} placeholder="Search name, SKU, category, qr..." placeholderTextColor={colors.mutedText} value={search} onChangeText={setSearch} />
            {!saved.length && <Text style={styles.text}>No saved codes found.</Text>}
            {saved.map((p) => (
              <TouchableOpacity key={p.id} style={styles.card} onPress={() => setOpenId(openId === p.id ? null : p.id)}>
                <Text style={[styles.text, { fontWeight: '700' }]}>{p.name}</Text>
                <Text style={styles.text}>{p.category} · {p.code} · KSh {p.price}</Text>
                {openId === p.id && (
                  <>
                    {preview(p.code, p.code_type)}
                    <View style={styles.row}>
                      <Button title="Print" onPress={() => outputLabel(p)} />
                      <Button title="Share PDF" active={false} onPress={() => outputLabel(p, true)} />
                    </View>
                  </>
                )}
              </TouchableOpacity>
            ))}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const createStyles = (c) => StyleSheet.create({
  container: { flex: 1, padding: 16, paddingTop: 40, backgroundColor: c.gradientBottom },
  row: { flexDirection: 'row', gap: 10, alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 20, fontWeight: '700', color: c.bodyText },
  input: { backgroundColor: c.surfaceInput, borderRadius: 12, padding: 12, marginBottom: 10, color: c.ink },
  card: { borderWidth: 1, borderColor: c.mutedText, borderRadius: 12, padding: 12, marginBottom: 10 },
  text: { color: c.bodyText },
  button: { flex: 1, padding: 13, borderRadius: 12, alignItems: 'center', backgroundColor: c.coffee, borderWidth: 1, borderColor: c.coffee },
  outline: { backgroundColor: 'transparent' },
  buttonText: { color: c.surfaceInput, fontWeight: '700' },
});
