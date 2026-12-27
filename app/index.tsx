import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { usePlayerStore } from '../src/state/playerStore';
import { strings } from '../src/strings';
import { colors, fontSize, radius, spacing, touchTargetMin } from '../src/theme';

export default function HomeScreen() {
  const isPlayingTestTone = usePlayerStore((s) => s.isPlayingTestTone);
  const errorMessage = usePlayerStore((s) => s.errorMessage);
  const playTestTone = usePlayerStore((s) => s.playTestTone);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>{strings.appName}</Text>
        <Text style={styles.tagline}>{strings.tagline}</Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.testTone.button}
          disabled={isPlayingTestTone}
          onPress={() => {
            void playTestTone();
          }}
          style={({ pressed }) => [
            styles.button,
            (pressed || isPlayingTestTone) && styles.buttonMuted,
          ]}
        >
          <Text style={styles.buttonText}>{strings.testTone.button}</Text>
        </Pressable>

        <Text style={styles.status}>
          {errorMessage
            ? `${strings.testTone.errorPrefix}${errorMessage}`
            : isPlayingTestTone
              ? strings.testTone.playing
              : strings.testTone.ready}
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.night,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '600',
  },
  tagline: {
    color: colors.soft,
    fontSize: fontSize.body,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  button: {
    backgroundColor: colors.lamp,
    minHeight: touchTargetMin,
    minWidth: 180,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonMuted: {
    opacity: 0.7,
  },
  buttonText: {
    color: colors.ink,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  status: {
    color: colors.soft,
    fontSize: fontSize.body,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
});
