import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { usePlayerStore } from '../src/state/playerStore';
import { colors } from '../src/theme';

export default function RootLayout() {
  const ready = usePlayerStore((s) => s.ready);
  const initialize = usePlayerStore((s) => s.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  return (
    <View style={{ flex: 1, backgroundColor: colors.night }}>
      <StatusBar style="light" />
      {ready ? (
        <Stack
          screenOptions={{
            headerShown: false,
            animation: 'fade',
            contentStyle: { backgroundColor: colors.night },
          }}
        />
      ) : null}
    </View>
  );
}
