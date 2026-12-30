// Back-compatibility shim. Live screens now consume the ACTIVE theme via
// useTheme() from ThemeContext.js instead of importing static values here.
//
// This module still exists for:
//   - theme-independent exports (fonts, CATEGORIES, formatKsh)
//   - files that can't use React hooks (dead/legacy files, print templates).
// It reads whatever theme was active when the module was first imported —
// which is the default (Classic Cream) unless a screen has already switched.

import { getActiveTheme, fonts as FONTS, CATEGORIES as CATS, formatKsh as FK } from './themes';

export const fonts = FONTS;
export const CATEGORIES = CATS;
export const formatKsh = FK;

export const colors = getActiveTheme().colors;
export const PROFILE_COLORS = getActiveTheme().charts.profile;
export const PAYMENT_TYPES = getActiveTheme().PAYMENT_TYPES;
export const paymentTypeInfo = (key) => getActiveTheme().paymentTypeInfo(key);
export const colorForCategory = (name, index) => getActiveTheme().colorForCategory(name, index);
export const colorForProfile = (index) => getActiveTheme().colorForProfile(index);
