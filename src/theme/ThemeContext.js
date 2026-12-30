import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { THEMES, THEME_LIST, DEFAULT_THEME_ID, setActiveTheme } from './themes';
import { getSetting, setSetting } from '../db/database';

// One ThemeProvider wraps the whole app (see App.js). The chosen theme is
// persisted in the local SQLite `settings` table and restored on launch,
// so it survives restarts and needs no extra dependencies.
//
// Screens consume it with:
//   const { colors, formatKsh, paymentTypeInfo } = useTheme();
//   const styles = useThemeStyles(createStyles);   // (c) => StyleSheet.create({...})
//
// `colors` re-renders every consumer when the theme changes, and
// useThemeStyles rebuilds the StyleSheet at the same time — that is what
// makes a theme switch update the entire app instantly.

const ThemeCtx = createContext(null);

export function ThemeProvider({ children }) {
  const [themeId, setThemeIdState] = useState(DEFAULT_THEME_ID);

  // Restore the saved choice on mount. getSetting opens the DB itself, so
  // this races alongside App's own initDatabase — usually resolving in a
  // few milliseconds, long before a human notices.
  useEffect(() => {
    let alive = true;
    getSetting('theme_id')
      .then((id) => {
        if (alive && id && THEMES[id]) {
          setThemeIdState(id);
          setActiveTheme(id);
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const setThemeId = (id) => {
    if (!THEMES[id]) return;
    setThemeIdState(id);
    setActiveTheme(id); // keep non-React consumers (database.js) in sync
    setSetting('theme_id', id).catch(() => {});
  };

  const value = useMemo(() => {
    const theme = THEMES[themeId];
    return {
      ...theme,
      theme,
      themeId,
      setThemeId,
      themes: THEME_LIST,
    };
  }, [themeId]);

  return <ThemeCtx.Provider value={value}>{children}</ThemeCtx.Provider>;
}

export function useTheme() {
  const ctx = useContext(ThemeCtx);
  if (!ctx) throw new Error('useTheme must be used inside <ThemeProvider>');
  return ctx;
}

// StyleSheet factory hook: pass a (colors) => StyleSheet.create({...})
// function and it rebuilds whenever the active theme changes.
export function useThemeStyles(makeStyles) {
  const { colors } = useTheme();
  return useMemo(() => makeStyles(colors), [colors, makeStyles]);
}
