import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';

// Friendly due-date entry: quick presets for the common cases, plus a
// Day / Month / Year row (Kenyan DD/MM/YYYY order) for anything custom.
// Always reports back a plain 'YYYY-MM-DD' string (or null) via onChange —
// that's what gets stored, the UI here is just for easy entry.

const PRESETS = [
  { label: '1 week', days: 7 },
  { label: '2 weeks', days: 14 },
  { label: '1 month', days: 30 },
];

function pad(n) {
  return String(n).padStart(2, '0');
}

function toISO(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function fromISO(iso) {
  if (!iso) return null;
  const parts = iso.split('-').map(Number);
  const [y, m, d] = parts;
  if (!y || !m || !d) return null;
  const date = new Date(y, m - 1, d);
  return Number.isNaN(date.getTime()) ? null : date;
}

function friendly(iso) {
  const d = fromISO(iso);
  if (!d) return '';
  return d.toLocaleDateString('en-KE', { day: 'numeric', month: 'short', year: 'numeric' });
}

export default function DueDatePicker({ value, onChange, label = 'Due Date (optional)' }) {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const [showCustom, setShowCustom] = useState(false);
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');

  // Prefill the custom fields once if an initial value was passed in.
  useEffect(() => {
    const d = fromISO(value);
    if (d) {
      setDay(pad(d.getDate()));
      setMonth(pad(d.getMonth() + 1));
      setYear(String(d.getFullYear()));
      setShowCustom(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function applyPreset(days) {
    const d = new Date();
    d.setDate(d.getDate() + days);
    setShowCustom(false);
    setDay(''); setMonth(''); setYear('');
    onChange(toISO(d));
  }

  function applyCustom(dd, mm, yy) {
    const dNum = parseInt(dd, 10);
    const mNum = parseInt(mm, 10);
    const yNum = parseInt(yy, 10);
    if (!dNum || !mNum || !yNum || String(yNum).length < 4 || mNum < 1 || mNum > 12 || dNum < 1 || dNum > 31) {
      onChange(null);
      return;
    }
    onChange(toISO(new Date(yNum, mNum - 1, dNum)));
  }

  function handleFieldChange(field, text) {
    const cleaned = text.replace(/[^0-9]/g, '');
    const nextDay = field === 'day' ? cleaned : day;
    const nextMonth = field === 'month' ? cleaned : month;
    const nextYear = field === 'year' ? cleaned : year;
    if (field === 'day') setDay(cleaned);
    if (field === 'month') setMonth(cleaned);
    if (field === 'year') setYear(cleaned);
    applyCustom(nextDay, nextMonth, nextYear);
  }

  function clear() {
    setDay(''); setMonth(''); setYear(''); setShowCustom(false);
    onChange(null);
  }

  return (
    <View>
      <Text style={styles.label}>{label}</Text>
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
        {PRESETS.map((p) => (
          <TouchableOpacity key={p.label} onPress={() => applyPreset(p.days)} style={styles.presetChip}>
            <Text style={styles.presetChipText}>{p.label}</Text>
          </TouchableOpacity>
        ))}
        <TouchableOpacity
          onPress={() => setShowCustom((s) => !s)}
          style={[styles.presetChip, showCustom && styles.presetChipActive]}
        >
          <Text style={[styles.presetChipText, showCustom && styles.presetChipTextActive]}>Custom date</Text>
        </TouchableOpacity>
      </View>

      {showCustom && (
        <View style={{ flexDirection: 'row', gap: 8, marginTop: 10, alignItems: 'center' }}>
          <View style={{ alignItems: 'center' }}>
            <TextInput
              style={styles.dateField}
              value={day}
              onChangeText={(t) => handleFieldChange('day', t)}
              placeholder="DD"
              placeholderTextColor={colors.placeholderText}
              keyboardType="number-pad"
              maxLength={2}
            />
            <Text style={styles.fieldCaption}>Day</Text>
          </View>
          <Text style={styles.dateSep}>/</Text>
          <View style={{ alignItems: 'center' }}>
            <TextInput
              style={styles.dateField}
              value={month}
              onChangeText={(t) => handleFieldChange('month', t)}
              placeholder="MM"
              placeholderTextColor={colors.placeholderText}
              keyboardType="number-pad"
              maxLength={2}
            />
            <Text style={styles.fieldCaption}>Month</Text>
          </View>
          <Text style={styles.dateSep}>/</Text>
          <View style={{ alignItems: 'center' }}>
            <TextInput
              style={[styles.dateField, { width: 66 }]}
              value={year}
              onChangeText={(t) => handleFieldChange('year', t)}
              placeholder="YYYY"
              placeholderTextColor={colors.placeholderText}
              keyboardType="number-pad"
              maxLength={4}
            />
            <Text style={styles.fieldCaption}>Year</Text>
          </View>
        </View>
      )}

      {!!value && (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10 }}>
          <Text style={styles.dueSummary}>Due {friendly(value)}</Text>
          <TouchableOpacity onPress={clear}>
            <Text style={styles.clearText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const createStyles = (c) => StyleSheet.create({
  label: { fontSize: 10, textTransform: 'uppercase', color: c.mutedText, fontWeight: '600', marginTop: 10, marginBottom: 4 },
  presetChip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14, backgroundColor: c.surfaceGlass, borderWidth: 1, borderColor: c.cardBorder },
  presetChipActive: { backgroundColor: c.coffee, borderColor: c.coffee },
  presetChipText: { fontSize: 11, fontWeight: '600', color: c.mutedText },
  presetChipTextActive: { color: c.gradientBottom },
  dateField: { backgroundColor: c.surfaceInput, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8, fontSize: 14, borderWidth: 1, borderColor: c.cardBorder, width: 50, textAlign: 'center' },
  fieldCaption: { fontSize: 9, color: c.mutedText, marginTop: 3 },
  dateSep: { fontSize: 14, color: c.mutedText, fontWeight: '700', marginTop: -14 },
  dueSummary: { fontSize: 12, color: c.coffee, fontWeight: '700' },
  clearText: { fontSize: 11, color: c.clay, fontWeight: '600' },
});
