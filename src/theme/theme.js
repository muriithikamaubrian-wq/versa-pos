// Versa design tokens — keep every screen pulling from here so the
// look stays consistent and easy to retheme later.

export const colors = {
  gradientTop: '#A9B89A',
  gradientMid1: '#D8DEC5',
  gradientMid2: '#F0EBDA',
  gradientBottom: '#F7F1E3',

  navGradientTop: '#C9D3B6',
  navGradientBottom: '#B7C3A2',

  ink: '#211C15',
  bodyText: '#2B3A26',
  mutedText: '#5C6B52',
  placeholderText: '#5C5445',

  coffee: '#8B5E34',        // primary contrast accent — CTAs, prices, active states
  sage: '#8FA083',          // secondary buttons (minus steppers, scan)
  forest: '#3D5A46',        // secondary dark accent
  clay: '#B5533C',          // alerts, low stock, debts, delete
  lime: '#E4F0A8',          // highlight accent

  cardBg: 'rgba(255,255,255,0.7)',
  cardBgSolid: '#FFFFFF',
  cardBorder: '#E3DCC8',
  chipBg: '#EDE7D6',
  deleteChipBg: '#EAD9CE',
};

export const fonts = {
  heading: 'Quicksand_700Bold',
  headingMedium: 'Quicksand_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemibold: 'Inter_600SemiBold',
  mono: 'IBMPlexMono_500Medium',
  monoBold: 'IBMPlexMono_600SemiBold',
};

export const CATEGORIES = ['Grains & Feed', 'Produce', 'Hardware', 'Livestock Supplies', 'Other'];

const CATEGORY_PALETTE = ['#2B3A26', '#8B5E34', '#8FA083', '#B5533C', '#6B7A62', '#5C6B52', '#A9743C', '#4A6B5A'];

export function colorForCategory(name, index) {
  return CATEGORY_PALETTE[index % CATEGORY_PALETTE.length];
}

// Assigned to profiles in order so each cashier's sales are visually
// distinct across Recent Orders / Reports. Deliberately a different
// rotation from CATEGORY_PALETTE so a person's color and a category's
// color are never confusable on the same screen.
export const PROFILE_COLORS = [
  '#3D5A46', '#8B5E34', '#B5533C', '#8FA083',
  '#A9743C', '#4A6B5A', '#5C6B52', '#6B7A62',
];

export function colorForProfile(index) {
  return PROFILE_COLORS[index % PROFILE_COLORS.length];
}

export const PAYMENT_TYPES = [
  { key: 'cash', label: 'Cash Sale', color: '#3D5A46' },
  { key: 'mobile_money', label: 'Mobile Money', color: '#8B5E34' },
  { key: 'debt', label: 'Debt', color: '#B5533C' },
];

export function paymentTypeInfo(key) {
  return PAYMENT_TYPES.find((p) => p.key === key) || PAYMENT_TYPES[0];
}

export function formatKsh(amount) {
  const n = Number(amount) || 0;
  return `KSh ${n.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;
}