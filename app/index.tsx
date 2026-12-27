import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LevelSlider } from '../src/components/LevelSlider';
import { getSceneById } from '../src/scenes/scenes';
import { usePlayerStore } from '../src/state/playerStore';
import { strings } from '../src/strings';
import { colors, fontSize, radius, spacing, touchTargetMin } from '../src/theme';

export default function DebugPlayerScreen() {
  const state = usePlayerStore((s) => s.state);
  const sceneId = usePlayerStore((s) => s.sceneId);
  const currentTrackName = usePlayerStore((s) => s.currentTrackName);
  const trackSwitchCount = usePlayerStore((s) => s.trackSwitchCount);
  const levels = usePlayerStore((s) => s.levelsByScene[s.sceneId]);
  const errorMessage = usePlayerStore((s) => s.errorMessage);
  const start = usePlayerStore((s) => s.start);
  const pause = usePlayerStore((s) => s.pause);
  const resume = usePlayerStore((s) => s.resume);
  const stop = usePlayerStore((s) => s.stop);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const setLevel = usePlayerStore((s) => s.setLevel);

  const scene = getSceneById(sceneId);
  const isPlaying = state === 'playing';
  const isPaused = state === 'paused' || state === 'interrupted';
  const isBusy = state === 'starting';

  const handlePrimaryPress = () => {
    if (isPlaying) {
      void pause();
    } else if (isPaused) {
      void resume();
    } else {
      void start(sceneId, 'chill');
    }
  };

  const primaryLabel = isPlaying
    ? strings.debugPlayer.pause
    : isPaused
      ? strings.debugPlayer.resume
      : strings.debugPlayer.play;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{strings.appName}</Text>

        <View style={styles.card}>
          <InfoRow label={strings.debugPlayer.sceneLabel} value={scene.name} />
          <InfoRow label={strings.debugPlayer.stateLabel} value={state} />
          <InfoRow
            label={strings.debugPlayer.trackLabel}
            value={currentTrackName ?? strings.debugPlayer.noTrack}
          />
          <InfoRow
            label={strings.debugPlayer.switchesLabel}
            value={String(trackSwitchCount)}
          />
          {errorMessage ? (
            <Text style={styles.errorText}>{errorMessage}</Text>
          ) : null}
        </View>

        <View style={styles.controlsRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={primaryLabel}
            disabled={isBusy}
            onPress={handlePrimaryPress}
            style={({ pressed }) => [
              styles.primaryButton,
              (pressed || isBusy) && styles.pressed,
            ]}
          >
            <Text style={styles.primaryButtonText}>{primaryLabel}</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel={strings.debugPlayer.stop}
            disabled={state === 'idle'}
            onPress={() => {
              void stop();
            }}
            style={({ pressed }) => [
              styles.secondaryButton,
              (pressed || state === 'idle') && styles.pressed,
            ]}
          >
            <Text style={styles.secondaryButtonText}>
              {strings.debugPlayer.stop}
            </Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.debugPlayer.nextTrack}
          disabled={!isPlaying}
          onPress={() => {
            void nextTrack();
          }}
          style={({ pressed }) => [
            styles.secondaryButton,
            styles.fullWidth,
            (pressed || !isPlaying) && styles.pressed,
          ]}
        >
          <Text style={styles.secondaryButtonText}>
            {strings.debugPlayer.nextTrack}
          </Text>
        </Pressable>

        <View style={styles.card}>
          <LevelSlider
            label={strings.debugPlayer.layers.music}
            value={levels.music}
            onChange={(v) => setLevel('music', v)}
          />
          <LevelSlider
            label={strings.debugPlayer.layers.pad}
            value={levels.pad}
            onChange={(v) => setLevel('pad', v)}
          />
          <LevelSlider
            label={strings.debugPlayer.layers.ambience}
            value={levels.ambience}
            onChange={(v) => setLevel('ambience', v)}
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.infoRow}>
      <Text style={styles.infoLabel}>{label}</Text>
      <Text style={styles.infoValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.night,
  },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '600',
  },
  card: {
    backgroundColor: colors.deep,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  infoLabel: {
    color: colors.soft,
    fontSize: fontSize.body,
  },
  infoValue: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  errorText: {
    color: colors.lamp,
    fontSize: fontSize.body,
  },
  controlsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  primaryButton: {
    flex: 1,
    backgroundColor: colors.lamp,
    minHeight: touchTargetMin,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  primaryButtonText: {
    color: colors.ink,
    fontSize: fontSize.body,
    fontWeight: '600',
  },
  secondaryButton: {
    flex: 1,
    backgroundColor: colors.deep,
    borderWidth: 1,
    borderColor: colors.line,
    minHeight: touchTargetMin,
    borderRadius: radius.pill,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
  },
  secondaryButtonText: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '500',
  },
  fullWidth: {
    flex: 0,
    width: '100%',
  },
  pressed: {
    opacity: 0.65,
  },
});
