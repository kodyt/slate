import { type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { selectionAsync } from 'expo-haptics';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors as c, styles as s } from './theme';

export function Button({
  style,
  onPress,
  ...rest
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  return (
    <Pressable
      accessibilityRole="button"
      {...rest}
      style={({ pressed }) => [
        { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
        style,
        pressed && { opacity: 0.65 },
      ]}
      onPress={(event) => {
        void selectionAsync().catch(() => {});
        onPress?.(event);
      }}
    />
  );
}

export function Page({
  children,
  loading,
  error,
  retry,
}: {
  children: ReactNode;
  loading?: boolean;
  error?: boolean;
  retry?: () => void;
}) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{
          paddingHorizontal: 18,
          paddingTop: 14,
          paddingBottom: 32,
          gap: 18,
        }}
      >
        {error ? (
          <Button onPress={retry}>
            <Text style={s.body}>Couldn’t load games. Tap to retry.</Text>
          </Button>
        ) : loading ? (
          <Text style={s.small}>Loading games…</Text>
        ) : (
          children
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Sheet({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <View
        style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: '#0008' }}
        accessibilityViewIsModal
      >
        <Pressable style={{ flex: 1 }} accessible={false} onPress={close} />
        <SafeAreaView
          edges={['bottom']}
          style={{
            maxHeight: '90%',
            backgroundColor: c.card,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
          }}
        >
          <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }}>
            <View style={s.between}>
              <Text accessibilityRole="header" style={[s.heading, { flex: 1 }]}>
                {title}
              </Text>
              <Button
                accessibilityLabel="Close"
                style={{ width: 44, borderRadius: 22, backgroundColor: c.raised }}
                onPress={close}
              >
                <Ionicons name="close" size={22} color={c.text} />
              </Button>
            </View>
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

export function Empty({ title, hint }: { title: string; hint: string }) {
  return (
    <View style={s.panel}>
      <Text style={s.body}>{title}</Text>
      <Text style={s.small}>{hint}</Text>
    </View>
  );
}

export function time(ms: number) {
  return new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

export function clockDate(minutes: number) {
  return new Date(2026, 0, 15, 0, minutes);
}

export function calendar(day: Date) {
  return day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}
