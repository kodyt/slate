import { Text, View } from 'react-native';
import { colors as c, styles as s } from './theme';

export function Wordmark() {
  return (
    <View style={s.row}>
      <View style={{ gap: 3, transform: [{ skewX: '-20deg' }], marginLeft: 4 }}>
        {[24, 20, 16].map((w) => (
          <View
            key={w}
            style={{ backgroundColor: c.accent, height: 6, width: w, borderRadius: 1 }}
          />
        ))}
      </View>
      <Text accessibilityRole="header" style={s.title}>
        Slate
      </Text>
    </View>
  );
}
