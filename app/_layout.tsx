import { Stack, router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { BackHandler, View } from 'react-native';
import { moveToBackground } from '../src/audio/appClosed';
import { usePlayerStore } from '../src/state/playerStore';
import { colors } from '../src/theme';

export default function RootLayout() {
  const ready = usePlayerStore((s) => s.ready);
  const initialize = usePlayerStore((s) => s.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  // Only where Back would leave the app. The order in which handlers are asked
  // is not certain, so every other screen is left to the router.
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () =>
      router.canGoBack() ? false : moveToBackground()
    );
    return () => sub.remove();
  }, []);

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
