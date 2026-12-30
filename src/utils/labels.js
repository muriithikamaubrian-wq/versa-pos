import { Alert } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as SecureStore from 'expo-secure-store';
import QRCode from 'qrcode';
import JsBarcode from 'jsbarcode';

// "Fanta" -> FT (first letter + last consonant), "Soft Drinks" -> SD (initials)
export function abbreviate(text, initials = false) {
  const words = text.toUpperCase().replace(/[^A-Z ]/g, '').split(' ').filter(Boolean);
  if (!words.length) return 'XX';
  if (initials && words.length > 1) return words[0][0] + words[1][0];
  const [first, ...rest] = words[0];
  const consonants = rest.filter((c) => !'AEIOU'.includes(c));
  return first + (consonants.pop() || rest[0] || 'X');
}

export function nextSku(name, category, existingCodes) {
  const prefix = `${abbreviate(name)}-${abbreviate(category, true)}-`;
  const used = existingCodes.filter((c) => c.startsWith(prefix)).map((c) => parseInt(c.slice(prefix.length), 10) || 0);
  return prefix + String(Math.max(0, ...used) + 1).padStart(6, '0');
}

export function codeSvg(value, type) {
  let w, h, path = '';
  if (type === 'qr') {
    const { size, data } = QRCode.create(value).modules;
    w = h = size + 8;
    data.forEach((on, i) => { if (on) path += `M${(i % size) + 4} ${Math.floor(i / size) + 4}h1v1h-1z`; });
  } else {
    const out = {};
    JsBarcode(out, value, { format: 'CODE128' });
    const bits = out.encodings.map((e) => e.data).join('');
    w = bits.length + 20;
    h = 60;
    [...bits].forEach((b, i) => { if (b === '1') path += `M${i + 10} 5h1v50h-1z`; });
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="100%" height="100%"><rect width="${w}" height="${h}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`;
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const page = (body) => `<html><body style="font-family:sans-serif;text-align:center">${body}</body></html>`;

const labelHtml = (p) => page(`<b>${esc(p.name)}</b><br>KSh ${p.price}
<div style="width:${p.code_type === 'qr' ? 160 : 260}px;height:${p.code_type === 'qr' ? 160 : 90}px;margin:auto">${codeSvg(p.code, p.code_type)}</div>${esc(p.code)}`);

async function output(html, share) {
  if (!share) return Print.printAsync({ html });
  const { uri } = await Print.printToFileAsync({ html });
  return Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
}

export const outputLabel = (product, share = false) =>
  output(labelHtml(product), share).catch((e) => Alert.alert('Could not print', e.message));

const RECEIPT_KEY = 'receipt_preference';
export const getReceiptPreference = async () => (await SecureStore.getItemAsync(RECEIPT_KEY)) || 'ask';
export const setReceiptPreference = (value) => SecureStore.setItemAsync(RECEIPT_KEY, value);

export async function handleReceipt(items, total, payment) {
  const rows = items.map((i) => `<tr><td align="left">${esc(i.name)} x${i.qty}</td><td align="right">${i.price * i.qty}</td></tr>`).join('');
  const html = page(`<h3>VERSA POS</h3><p>${new Date().toLocaleString()}</p><table width="100%">${rows}</table><h3>Total KSh ${total}</h3><p>${esc(payment)}</p>`);
  const run = (share) => output(html, share).catch((e) => Alert.alert('Receipt not produced', e.message));
  const preference = await getReceiptPreference();
  if (preference === 'print') return run(false);
  if (preference === 'soft') return run(true);
  if (preference === 'ask') {
    Alert.alert('Receipt', 'What would you like to do?', [
      { text: 'Skip', style: 'cancel' },
      { text: 'Soft copy', onPress: () => run(true) },
      { text: 'Print', onPress: () => run(false) },
    ]);
  }
}
