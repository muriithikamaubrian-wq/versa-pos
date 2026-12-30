// Versa theme system — four complete palettes.
//
// Every theme provides the same token groups, so screens never branch on
// which theme is active:
//
//   brand       primary, secondary, accent
//   background  app, gradient[4], sidebar
//   surface     card, cardSolid, modal, dropdown, input, chip, deleteChip
//   typography  primary, secondary, muted, placeholder, inverse, onPrimary
//   border      default, strong, subtle
//   interaction hover, active, focus, selected, disabled, disabledBg
//   feedback    success, warning, error, info
//   charts      chart1..4, category[8], profile[8], payment[3]
//   effects     shadow, overlay
//   scan        camera-viewfinder tokens for the barcode screen
//
// `colors` is the flattened set used by screens (legacy names like
// `coffee`/`clay` are kept as aliases so old code keeps working);
// `tokens` is the grouped structure for new code.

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

export function formatKsh(amount) {
  const n = Number(amount) || 0;
  return `KSh ${n.toLocaleString('en-KE', { maximumFractionDigits: 0 })}`;
}

function buildTheme(def) {
  const tokens = def.tokens;

  // Flat, screen-friendly set. Legacy aliases first, then the new semantic names.
  const colors = {
    // --- legacy names (kept so existing screens keep working) ---
    gradientTop: tokens.background.gradient[0],
    gradientMid1: tokens.background.gradient[1],
    gradientMid2: tokens.background.gradient[2],
    gradientBottom: tokens.background.gradient[3],
    navGradientTop: tokens.background.sidebar[0],
    navGradientBottom: tokens.background.sidebar[1],
    ink: tokens.typography.primary,
    bodyText: tokens.typography.secondary,
    mutedText: tokens.typography.muted,
    placeholderText: tokens.typography.placeholder,
    coffee: tokens.brand.primary,
    sage: tokens.brand.secondary,
    forest: tokens.feedback.success, // legacy "secondary dark accent" — now the success tone
    clay: tokens.feedback.error,
    lime: tokens.brand.accent,
    cardBg: tokens.surface.card,
    cardBgSolid: tokens.surface.cardSolid,
    cardBorder: tokens.border.default,
    chipBg: tokens.surface.chip,
    deleteChipBg: tokens.surface.deleteChip,

    // --- new semantic names ---
    primary: tokens.brand.primary,
    secondary: tokens.brand.secondary,
    accent: tokens.brand.accent,
    success: tokens.feedback.success,
    warning: tokens.feedback.warning,
    error: tokens.feedback.error,
    info: tokens.feedback.info,
    hover: tokens.interaction.hover,
    active: tokens.interaction.active,
    focus: tokens.interaction.focus,
    selected: tokens.interaction.selected,
    disabled: tokens.interaction.disabled,
    disabledBg: tokens.interaction.disabledBg,
    surfaceModal: tokens.surface.modal,
    surfaceDropdown: tokens.surface.dropdown,
    surfaceInput: tokens.surface.input,
    surfaceGlass: tokens.surface.glass,
    surfaceGlassStrong: tokens.surface.glassStrong,
    borderStrong: tokens.border.strong,
    borderSubtle: tokens.border.subtle,
    borderGlass: tokens.border.glass,
    textInverse: tokens.typography.inverse,
    onPrimary: tokens.typography.onPrimary,
    overlay: tokens.effects.overlay,
    overlayStrong: tokens.effects.overlayStrong,
    shadow: tokens.effects.shadow,
    chart1: tokens.charts.chart1,
    chart2: tokens.charts.chart2,
    chart3: tokens.charts.chart3,
    chart4: tokens.charts.chart4,
    scanBg: tokens.scan.bg,
    scanSurface: tokens.scan.surface,
    scanBorder: tokens.scan.border,
    scanText: tokens.scan.text,
    scanAccent: tokens.scan.accent,
    scanPrimary: tokens.scan.primary,
    scanPlaceholder: tokens.scan.placeholder,
  };

  const payment = def.payment;

  const theme = {
    id: def.id,
    name: def.name,
    description: def.description,
    dark: !!def.dark,
    colors,
    tokens,
    charts: tokens.charts,
    fonts,
    CATEGORIES,
    formatKsh,
    PAYMENT_TYPES: payment,
    paymentTypeInfo(key) {
      return payment.find((p) => p.key === key) || payment[0];
    },
    colorForCategory(name, index) {
      return tokens.charts.category[index % tokens.charts.category.length];
    },
    colorForProfile(index) {
      return tokens.charts.profile[index % tokens.charts.profile.length];
    },
    get PROFILE_COLORS() {
      return tokens.charts.profile;
    },
  };

  return theme;
}

// ---------------------------------------------------------------------------
// 1. Classic Cream — the original warm, earthy Versa look (default)
// ---------------------------------------------------------------------------
const classic = buildTheme({
  id: 'classic',
  name: 'Classic Cream',
  description: 'The original warm, earthy Versa look',
  dark: false,
  payment: [
    { key: 'cash', label: 'Cash Sale', color: '#3D5A46' },
    { key: 'mobile_money', label: 'Mobile Money', color: '#8B5E34' },
    { key: 'debt', label: 'Debt', color: '#B5533C' },
  ],
  tokens: {
    brand: { primary: '#8B5E34', secondary: '#8FA083', accent: '#E4F0A8' },
    background: { app: '#F7F1E3', gradient: ['#A9B89A', '#D8DEC5', '#F0EBDA', '#F7F1E3'], sidebar: ['#C9D3B6', '#B7C3A2'] },
    surface: { card: 'rgba(255,255,255,0.7)', cardSolid: '#FFFFFF', modal: '#F7F1E3', dropdown: '#FFFFFF', input: '#FFFFFF', chip: '#EDE7D6', deleteChip: '#EAD9CE', glass: 'rgba(255,255,255,0.6)', glassStrong: 'rgba(255,255,255,0.8)' },
    typography: { primary: '#211C15', secondary: '#2B3A26', muted: '#5C6B52', placeholder: '#5C5445', inverse: '#F7F1E3', onPrimary: '#F7F1E3' },
    border: { default: '#E3DCC8', strong: '#B7C3A2', subtle: '#EFEAD8', glass: 'rgba(255,255,255,0.6)' },
    interaction: { hover: 'rgba(139,94,52,0.08)', active: 'rgba(139,94,52,0.18)', focus: '#8B5E34', selected: '#D8DEC5', disabled: '#C9C4B4', disabledBg: '#E9E5D8' },
    feedback: { success: '#3D5A46', warning: '#C98A2D', error: '#B5533C', info: '#4A6B8A' },
    charts: {
      chart1: '#8B5E34', chart2: '#8FA083', chart3: '#3D5A46', chart4: '#B5533C',
      category: ['#2B3A26', '#8B5E34', '#8FA083', '#B5533C', '#6B7A62', '#5C6B52', '#A9743C', '#4A6B5A'],
      profile: ['#3D5A46', '#8B5E34', '#B5533C', '#8FA083', '#A9743C', '#4A6B5A', '#5C6B52', '#6B7A62'],
    },
    effects: { shadow: 'rgba(33,28,21,0.10)', overlay: 'rgba(33,28,21,0.45)', overlayStrong: 'rgba(13,26,20,0.6)' },
    scan: { bg: '#0d1a14', surface: '#1B2E22', border: '#3D5A46', text: '#F7F1E3', accent: '#E4F0A8', primary: '#8B5E34', placeholder: '#8FAE93' },
  },
});

// ---------------------------------------------------------------------------
// 2. Forest Night — dark version of the same family, easier on night shifts
// ---------------------------------------------------------------------------
const forest = buildTheme({
  id: 'forest',
  name: 'Forest Night',
  description: 'Dark, easy on the eyes for late shifts',
  dark: true,
  payment: [
    { key: 'cash', label: 'Cash Sale', color: '#8FBF8A' },
    { key: 'mobile_money', label: 'Mobile Money', color: '#E3B47E' },
    { key: 'debt', label: 'Debt', color: '#E07856' },
  ],
  tokens: {
    brand: { primary: '#E3B47E', secondary: '#8FA98C', accent: '#DCE8A0' },
    background: { app: '#2B3B2F', gradient: ['#16211B', '#1E2B22', '#26332A', '#2B3B2F'], sidebar: ['#223026', '#1C2921'] },
    surface: { card: 'rgba(255,255,255,0.06)', cardSolid: '#35443A', modal: '#2E3B31', dropdown: '#37453E', input: '#2F3D33', chip: '#3B4A3E', deleteChip: '#523832', glass: 'rgba(255,255,255,0.08)', glassStrong: 'rgba(255,255,255,0.12)' },
    typography: { primary: '#F2EFE6', secondary: '#D8DEC5', muted: '#A9B5A0', placeholder: '#8F9B88', inverse: '#211C15', onPrimary: '#211C15' },
    border: { default: '#46543F', strong: '#6B7A62', subtle: '#3A483B', glass: 'rgba(255,255,255,0.15)' },
    interaction: { hover: 'rgba(227,180,126,0.10)', active: 'rgba(227,180,126,0.22)', focus: '#E3B47E', selected: '#3E4F3C', disabled: '#77826F', disabledBg: '#333F36' },
    feedback: { success: '#8FBF8A', warning: '#E0B458', error: '#E07856', info: '#8AB4C8' },
    charts: {
      chart1: '#E3B47E', chart2: '#8FBF8A', chart3: '#8AB4C8', chart4: '#E07856',
      category: ['#F2EFE6', '#E3B47E', '#8FBF8A', '#E07856', '#C9BD8E', '#8AB4C8', '#D9A05B', '#A9C4A0'],
      profile: ['#E3B47E', '#8FBF8A', '#E07856', '#8AB4C8', '#D9A05B', '#C9BD8E', '#7FB8A8', '#B48EAD'],
    },
    effects: { shadow: 'rgba(0,0,0,0.40)', overlay: 'rgba(10,14,11,0.60)', overlayStrong: 'rgba(0,0,0,0.7)' },
    scan: { bg: '#101813', surface: '#1B2A20', border: '#3D5A46', text: '#F2EFE6', accent: '#DCE8A0', primary: '#E3B47E', placeholder: '#7C8B7E' },
  },
});

// ---------------------------------------------------------------------------
// 3. Terracotta — warm clay / sunset light variant
// ---------------------------------------------------------------------------
const terracotta = buildTheme({
  id: 'terracotta',
  name: 'Terracotta',
  description: 'Warm clay and sunset tones',
  dark: false,
  payment: [
    { key: 'cash', label: 'Cash Sale', color: '#5E7A4A' },
    { key: 'mobile_money', label: 'Mobile Money', color: '#B05C33' },
    { key: 'debt', label: 'Debt', color: '#A93F2E' },
  ],
  tokens: {
    brand: { primary: '#B05C33', secondary: '#B98A67', accent: '#FBE3A9' },
    background: { app: '#FAF0DF', gradient: ['#E4B48C', '#F0D4B8', '#F8EAD6', '#FAF0DF'], sidebar: ['#E8C8A8', '#DFBB96'] },
    surface: { card: 'rgba(255,255,255,0.65)', cardSolid: '#FFFFFF', modal: '#FAF0DF', dropdown: '#FFFFFF', input: '#FFFDF8', chip: '#F3E3CB', deleteChip: '#EFD2C0', glass: 'rgba(255,255,255,0.55)', glassStrong: 'rgba(255,255,255,0.75)' },
    typography: { primary: '#2E1F16', secondary: '#4A3628', muted: '#7A6A58', placeholder: '#6E5F52', inverse: '#FAF0DF', onPrimary: '#FDF6EC' },
    border: { default: '#E8D9C4', strong: '#DFC5A4', subtle: '#F2E7D6', glass: 'rgba(255,255,255,0.55)' },
    interaction: { hover: 'rgba(176,92,51,0.08)', active: 'rgba(176,92,51,0.16)', focus: '#B05C33', selected: '#F3DFC4', disabled: '#C9BCA9', disabledBg: '#F0E6D8' },
    feedback: { success: '#5E7A4A', warning: '#C98A2D', error: '#A93F2E', info: '#4A6B8A' },
    charts: {
      chart1: '#B05C33', chart2: '#B98A67', chart3: '#5E7A4A', chart4: '#A93F2E',
      category: ['#4A3628', '#B05C33', '#C4A06A', '#A93F2E', '#8A6A4A', '#6E5F52', '#D98E4A', '#5E7A4A'],
      profile: ['#5E7A4A', '#B05C33', '#A93F2E', '#D98E4A', '#8A6A4A', '#C4A06A', '#6E5F52', '#7E9B6A'],
    },
    effects: { shadow: 'rgba(46,31,22,0.10)', overlay: 'rgba(46,31,22,0.45)', overlayStrong: 'rgba(46,31,22,0.6)' },
    scan: { bg: '#1C1310', surface: '#2E211A', border: '#6E4A32', text: '#F8EAD6', accent: '#FBE3A9', primary: '#B05C33', placeholder: '#A08B78' },
  },
});

// ---------------------------------------------------------------------------
// 4. Slate Blue — cool, professional "POS terminal" look
// ---------------------------------------------------------------------------
const slate = buildTheme({
  id: 'slate',
  name: 'Slate Blue',
  description: 'Cool and professional for busy counters',
  dark: false,
  payment: [
    { key: 'cash', label: 'Cash Sale', color: '#3E7A5E' },
    { key: 'mobile_money', label: 'Mobile Money', color: '#2F5D8A' },
    { key: 'debt', label: 'Debt', color: '#B5533C' },
  ],
  tokens: {
    brand: { primary: '#2F5D8A', secondary: '#7391AC', accent: '#E8A87C' },
    background: { app: '#F0F5F8', gradient: ['#9FB4C7', '#C3D3DF', '#E3EDF3', '#F0F5F8'], sidebar: ['#C9D8E4', '#B4C7D6'] },
    surface: { card: 'rgba(255,255,255,0.7)', cardSolid: '#FFFFFF', modal: '#F0F5F8', dropdown: '#FFFFFF', input: '#FFFFFF', chip: '#DEE8EF', deleteChip: '#E8D5D0', glass: 'rgba(255,255,255,0.6)', glassStrong: 'rgba(255,255,255,0.8)' },
    typography: { primary: '#1B2733', secondary: '#2E3F4E', muted: '#5C6E7E', placeholder: '#5A6B78', inverse: '#F0F5F8', onPrimary: '#FFFFFF' },
    border: { default: '#D8E2EA', strong: '#B4C7D6', subtle: '#E7EEF3', glass: 'rgba(255,255,255,0.6)' },
    interaction: { hover: 'rgba(47,93,138,0.08)', active: 'rgba(47,93,138,0.16)', focus: '#2F5D8A', selected: '#D6E4EF', disabled: '#B4C0CB', disabledBg: '#E6ECF1' },
    feedback: { success: '#3E7A5E', warning: '#C9932D', error: '#B5533C', info: '#2F5D8A' },
    charts: {
      chart1: '#2F5D8A', chart2: '#7391AC', chart3: '#E8A87C', chart4: '#B5533C',
      category: ['#2E3F4E', '#2F5D8A', '#7391AC', '#E8A87C', '#4E6E8A', '#5C6E7E', '#96B0C6', '#3E7A5E'],
      profile: ['#3E7A5E', '#2F5D8A', '#E8A87C', '#B5533C', '#4E6E8A', '#96B0C6', '#5C6E7E', '#7A9AB0'],
    },
    effects: { shadow: 'rgba(27,39,51,0.10)', overlay: 'rgba(27,39,51,0.45)', overlayStrong: 'rgba(27,39,51,0.6)' },
    scan: { bg: '#0F151C', surface: '#1E2A36', border: '#3A4F63', text: '#E3EDF3', accent: '#E8A87C', primary: '#4A7BAA', placeholder: '#71828F' },
  },
});

// ---------------------------------------------------------------------------
// Registry + active-theme store (for non-React consumers like database.js)
// ---------------------------------------------------------------------------
export const THEMES = { classic, forest, terracotta, slate };
export const THEME_LIST = [classic, forest, terracotta, slate];
export const DEFAULT_THEME_ID = 'classic';

let _active = classic;
export function setActiveTheme(id) {
  if (THEMES[id]) _active = THEMES[id];
}
export function getActiveTheme() {
  return _active;
}
