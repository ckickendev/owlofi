import { Redirect } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DRIFT_DURATION_OPTIONS } from '../src/audio/drift';
import { SLEEP_TIMER_OPTIONS } from '../src/audio/sleepTimer';
import type { SleepTimerHours } from '../src/audio/types';
import { LevelSlider } from '../src/components/LevelSlider';
import { getSceneById } from '../src/scenes/scenes';
import { usePlayerStore } from '../src/state/playerStore';
import { useSettingsStore } from '../src/state/settingsStore';
import { strings } from '../src/strings';
import { colors, fontSize, radius, spacing, touchTargetMin } from '../src/theme';

function formatClock(ms: number | null): string {
  if (ms === null) {
    return '-';
  }
  const d = new Date(ms);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatTimerOption(hours: SleepTimerHours): string {
  return hours === 0 ? strings.debugPlayer.sleepTimerOff : `${hours}h`;
}

export default function DebugRoute() {
  return __DEV__ ? <DebugPlayerScreen /> : <Redirect href="/" />;
}

function DebugPlayerScreen() {
  const state = usePlayerStore((s) => s.state);
  const sceneId = usePlayerStore((s) => s.sceneId);
  const currentTrackName = usePlayerStore((s) => s.currentTrackName);
  const trackSwitchCount = usePlayerStore((s) => s.trackSwitchCount);
  const levels = useSettingsStore((s) => s.levelsByScene[sceneId]);
  const mode = usePlayerStore((s) => s.mode);
  const driftMinutes = usePlayerStore((s) => s.driftMinutes);
  const driftProgress = usePlayerStore((s) => s.driftProgress);
  const driftPreview = usePlayerStore((s) => s.driftPreview);
  const goToSleep = usePlayerStore((s) => s.goToSleep);
  const backToMusic = usePlayerStore((s) => s.backToMusic);
  const setDriftMinutes = usePlayerStore((s) => s.setDriftMinutes);
  const setDriftPreview = usePlayerStore((s) => s.setDriftPreview);
  const sleepTimerHours = usePlayerStore((s) => s.sleepTimerHours);
  const sleepTimerEndAtMs = usePlayerStore((s) => s.sleepTimerEndAtMs);
  const sessionLogs = usePlayerStore((s) => s.sessionLogs);
  const notificationPromptVisible = usePlayerStore(
    (s) => s.notificationPromptVisible
  );
  const errorMessage = usePlayerStore((s) => s.errorMessage);
  const start = usePlayerStore((s) => s.start);
  const answerNotificationPrompt = usePlayerStore(
    (s) => s.answerNotificationPrompt
  );
  const pause = usePlayerStore((s) => s.pause);
  const resume = usePlayerStore((s) => s.resume);
  const stop = usePlayerStore((s) => s.stop);
  const nextTrack = usePlayerStore((s) => s.nextTrack);
  const setLevel = usePlayerStore((s) => s.setLevel);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);

  const scene = getSceneById(sceneId);
  const isPlaying = state === 'playing';
  const isPaused = state === 'paused' || state === 'interrupted';
  const isBusy = state === 'starting';
  const canSkip = isPlaying && currentTrackName !== null;
  const canChangeMode = isPlaying || isPaused;
  const modeActionLabel =
    mode === 'sleep'
      ? strings.debugPlayer.backToMusic
      : strings.debugPlayer.goToSleep;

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

        {notificationPromptVisible ? (
          <View style={styles.card}>
            <Text style={styles.infoValue}>
              {strings.notifications.explanation}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={strings.notifications.continueButton}
              onPress={() => {
                void answerNotificationPrompt(true);
              }}
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>
                {strings.notifications.continueButton}
              </Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.card}>
          <InfoRow label={strings.debugPlayer.sceneLabel} value={scene.name} />
          <InfoRow label={strings.debugPlayer.stateLabel} value={state} />
          <InfoRow
            label={strings.debugPlayer.modeLabel}
            value={strings.debugPlayer.modes[mode]}
          />
          {mode === 'sleep' ? (
            <InfoRow
              label={strings.debugPlayer.driftLabel}
              value={`${Math.round(driftProgress * 100)}%`}
            />
          ) : null}
          <InfoRow
            label={strings.debugPlayer.trackLabel}
            value={currentTrackName ?? strings.debugPlayer.noTrack}
          />
          <InfoRow
            label={strings.debugPlayer.switchesLabel}
            value={String(trackSwitchCount)}
          />
          {sleepTimerEndAtMs !== null ? (
            <InfoRow
              label={strings.debugPlayer.endsAtLabel}
              value={formatClock(sleepTimerEndAtMs)}
            />
          ) : null}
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
          disabled={!canSkip}
          onPress={() => {
            void nextTrack();
          }}
          style={({ pressed }) => [
            styles.secondaryButton,
            styles.fullWidth,
            (pressed || !canSkip) && styles.pressed,
          ]}
        >
          <Text style={styles.secondaryButtonText}>
            {strings.debugPlayer.nextTrack}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel={modeActionLabel}
          disabled={!canChangeMode}
          onPress={() => (mode === 'sleep' ? backToMusic() : goToSleep())}
          style={({ pressed }) => [
            styles.secondaryButton,
            styles.fullWidth,
            (pressed || !canChangeMode) && styles.pressed,
          ]}
        >
          <Text style={styles.secondaryButtonText}>{modeActionLabel}</Text>
        </Pressable>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {strings.debugPlayer.driftLabel}
          </Text>
          <View style={styles.timerRow}>
            {DRIFT_DURATION_OPTIONS.map((minutes) => (
              <Chip
                key={minutes}
                label={`${minutes}m`}
                accessibilityLabel={`${strings.debugPlayer.driftLabel} ${minutes}m`}
                selected={driftMinutes === minutes}
                onPress={() => setDriftMinutes(minutes)}
              />
            ))}
            {__DEV__ ? (
              <Chip
                label={strings.debugPlayer.driftPreview}
                accessibilityLabel={strings.debugPlayer.driftPreview}
                selected={driftPreview}
                onPress={() => setDriftPreview(!driftPreview)}
              />
            ) : null}
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {strings.debugPlayer.sleepTimerLabel}
          </Text>
          <View style={styles.timerRow}>
            {SLEEP_TIMER_OPTIONS.map((hours) => {
              const label = formatTimerOption(hours);
              return (
                <Chip
                  key={hours}
                  label={label}
                  accessibilityLabel={`${strings.debugPlayer.sleepTimerLabel} ${label}`}
                  selected={sleepTimerHours === hours}
                  onPress={() => setSleepTimer(hours)}
                />
              );
            })}
          </View>
        </View>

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

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            {strings.debugPlayer.recentSessionsTitle}
          </Text>
          {sessionLogs.length === 0 ? (
            <Text style={styles.infoLabel}>{strings.debugPlayer.noSessions}</Text>
          ) : (
            sessionLogs.slice(0, 5).map((entry) => (
              <Text key={entry.id} style={styles.logLine}>
                {`${formatClock(entry.startedAt)} -> ${formatClock(entry.endedAt)} | ${entry.reason ?? 'active'} | switches: ${entry.trackSwitches}`}
              </Text>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

interface ChipProps {
  label: string;
  accessibilityLabel: string;
  selected: boolean;
  onPress: () => void;
}

function Chip({ label, accessibilityLabel, selected, onPress }: ChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.timerChip, selected && styles.timerChipActive]}
    >
      <Text
        style={[styles.timerChipText, selected && styles.timerChipTextActive]}
      >
        {label}
      </Text>
    </Pressable>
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
  container: { flex: 1, backgroundColor: colors.night },
  content: { padding: spacing.lg, gap: spacing.md },
  title: { color: colors.text, fontSize: fontSize.title, fontWeight: '600' },
  sectionTitle: {
    color: colors.text,
    fontSize: fontSize.body,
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
  infoLabel: { color: colors.soft, fontSize: fontSize.body },
  infoValue: {
    color: colors.text,
    fontSize: fontSize.body,
    fontWeight: '500',
    flexShrink: 1,
    textAlign: 'right',
  },
  logLine: {
    color: colors.soft,
    fontSize: fontSize.body,
    fontVariant: ['tabular-nums'],
  },
  errorText: { color: colors.lamp, fontSize: fontSize.body },
  controlsRow: { flexDirection: 'row', gap: spacing.sm },
  timerRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  timerChip: {
    minHeight: touchTargetMin,
    minWidth: touchTargetMin,
    paddingHorizontal: spacing.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.line,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerChipActive: { backgroundColor: colors.moon, borderColor: colors.moon },
  timerChipText: { color: colors.text, fontSize: fontSize.body },
  timerChipTextActive: { color: colors.ink, fontWeight: '600' },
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
  fullWidth: { flex: 0, width: '100%' },
  pressed: { opacity: 0.65 },
});
