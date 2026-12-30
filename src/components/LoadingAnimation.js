import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { useTheme, useThemeStyles } from '../theme/ThemeContext';

// Barcode bars rising in a wave while the app loads
export default function LoadingAnimation() {
  const { colors } = useTheme();
  const styles = useThemeStyles(createStyles);
  const bars = useRef([4, 9, 5, 12, 4, 7, 10, 5].map((width) => ({ width, value: new Animated.Value(0.3) }))).current;

  useEffect(() => {
    const step = (v, toValue) => Animated.timing(v, { toValue, duration: 350, useNativeDriver: true });
    const loop = Animated.loop(Animated.stagger(90, bars.map(({ value }) => Animated.sequence([step(value, 1), step(value, 0.3)]))));
    loop.start();
    return () => loop.stop();
  }, [bars]);

  return (
    <View style={styles.screen}>
      <View style={styles.bars}>
        {bars.map(({ width, value }, i) => (
          <Animated.View key={i} style={{ width, height: 70, backgroundColor: colors.coffee, transform: [{ scaleY: value }] }} />
        ))}
      </View>
      <Text style={styles.name}>VERSA POS</Text>
    </View>
  );
}

const createStyles = (c) => StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.gradientBottom },
  bars: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  name: { marginTop: 18, fontWeight: '800', letterSpacing: 4, color: c.bodyText },
});
