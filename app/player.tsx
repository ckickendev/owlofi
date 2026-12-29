import { useIsFocused, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';
import { DRIFT_DURATION_OPTIONS } from '../src/audio/drift';
import { Button, Choice, IconButton } from '../src/components/Button';
import { DimClock } from '../src/components/DimClock';
import { SceneWindow } from '../src/components/scenes/SceneWindow';
import { SoundSheet, SoundSheetHandle } from '../src/components/SoundSheet';
import { useIdleDim } from '../src/hooks/useIdleDim';
import { useScreenReader } from '../src/hooks/useMotionAllowed';
import { canPlayFully, usePurchaseStore } from '../src/purchases/purchaseStore';
import { SCENE_INFO } from '../src/scenes/sceneInfo';
import { usePlayerStore } from '../src/state/playerStore';
import {
  canRetryMusic,
  describeStatus,
  isLocked,
  isSessionOpen,
  isSleeping,
} from '../src/state/playerView';
import { strings } from '../src/strings';
import { colors, fontSize, radius, spacing } from '../src/theme';

const text = strings.player;

export default function PlayerScreen() {
  const router = useRouter();
  const focused = useIsFocused();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const screenReader = useScreenReader();
  const [sheetOpen, setSheetOpen] = useState(false);

  const view = usePlayerStore(
    useShallow((s) => ({
      state: s.state,
      mode: s.mode,
      sceneId: s.sceneId,
      driftProgress: s.driftProgress,
      previewing: s.previewing,
      previewEnded: s.previewEnded,
      errorMessage: s.errorMessage,
    }))
  );
  const driftMinutes = usePlayerStore((s) => s.driftMinutes);
  const askNotifications = usePlayerStore((s) => s.notificationPromptVisible);
  const { start, pause, resume, stop, goToSleep, backToMusic, setDriftMinutes } =
    usePlayerStore.getState();

  const { sceneId, state } = view;
  const open = isSessionOpen(state);
  const fullAccess = usePurchaseStore((s) => canPlayFully(sceneId, s));
  const locked = isLocked(view, fullAccess);
  const sleeping = isSleeping(view);
  const playing = state === 'playing' || state === 'starting';
  const { stage, touch, brighten, leave } = useIdleDim(
    focused && sleeping && state === 'playing'
  );
  const dimmed = stage !== 'off';

  const togglePlay = () => {
    if (state === 'playing') {
      void pause();
    } else if (state === 'starting') {
      void stop();
    } else if (open) {
      void resume();
    } else {
      void start(sceneId, 'chill');
    }
  };
  const goToBed = () => {
    if (open) {
      goToSleep();
    } else {
      void start(sceneId, 'sleep');
    }
  };
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace('/');

  return (
    <View
      onTouchStart={touch}
      style={[styles.screen, sleeping && styles.sleepScreen]}
    >
      <View
        style={styles.fill}
        accessibilityElementsHidden={dimmed}
        importantForAccessibility={dimmed ? 'no-hide-descendants' : 'auto'}
      >
        <SceneWindow
          sceneId={sceneId}
          progress={sleeping ? view.driftProgress : 0}
          animated={state === 'playing' && !dimmed}
          style={styles.scene}
        />
        <View style={[styles.topBar, { top: insets.top + spacing.sm }]}>
          <IconButton icon="back" label={text.back} onPress={goBack} />
        </View>

        <ScrollView
          style={[styles.panel, { maxHeight: height * 0.66 }]}
          contentContainerStyle={styles.panelContent}
        >
          <View style={styles.nowPlaying}>
            <View style={styles.nowPlayingText}>
              <Text accessibilityRole="header" style={styles.name}>
                {SCENE_INFO[sceneId].name}
              </Text>
              <Text accessibilityLiveRegion="polite" style={styles.status}>
                {`${sleeping ? text.modes.sleep : text.modes.chill} · ${describeStatus(view)}`}
              </Text>
            </View>
            <IconButton
              large
              icon={playing ? 'pause' : 'play'}
              label={playing ? text.pause : text.play}
              color={sleeping ? colors.moon : colors.lamp}
              onPress={togglePlay}
            />
          </View>

          {askNotifications ? <NotificationCard /> : null}
          {canRetryMusic(view) ? (
            <Button
              kind="outline"
              label={text.retryMusic}
              onPress={backToMusic}
            />
          ) : null}

          {locked ? (
            <>
              <Text style={styles.cardText}>{text.previewNote}</Text>
              <Button
                label={text.seePro}
                onPress={() => router.push('/pro')}
              />
            </>
          ) : sleeping ? (
            <Button
              kind="moon"
              label={text.backToMusic}
              onPress={backToMusic}
            />
          ) : (
            <Button label={text.goToSleep} onPress={goToBed} />
          )}
          {locked ? null : (
            <Choice
              title={text.driftFor}
              options={DRIFT_DURATION_OPTIONS}
              value={driftMinutes}
              format={text.minutes}
              onChange={setDriftMinutes}
            />
          )}
        </ScrollView>
        <View style={{ paddingBottom: insets.bottom }}>
          <SoundSheetHandle onOpen={() => setSheetOpen(true)} />
        </View>
      </View>

      <SoundSheet
        visible={sheetOpen && !dimmed}
        onClose={() => setSheetOpen(false)}
        onTouch={touch}
      />
      {stage === 'off' ? null : (
        <DimClock
          stage={stage}
          canStop={open}
          actImmediately={screenReader}
          onBrighten={brighten}
          onLeave={() => {
            setSheetOpen(false);
            leave();
          }}
          onStop={() => {
            setSheetOpen(false);
            leave();
            void stop();
          }}
        />
      )}
    </View>
  );
}

function NotificationCard() {
  const answer = usePlayerStore((s) => s.answerNotificationPrompt);
  return (
    <View style={styles.card}>
      <Text style={styles.cardText}>{strings.notifications.explanation}</Text>
      <Button
        kind="outline"
        label={strings.notifications.continueButton}
        onPress={() => void answer(true)}
      />
      <Button
        kind="outline"
        label={strings.notifications.notNow}
        onPress={() => void answer(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  sleepScreen: { backgroundColor: colors.deep },
  fill: { flex: 1 },
  scene: { flex: 1, minHeight: 120 },
  topBar: {
    position: 'absolute',
    left: spacing.md,
  },
  nowPlaying: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  nowPlayingText: { flex: 1 },
  panel: { flexGrow: 0 },
  panelContent: { padding: spacing.lg, paddingBottom: spacing.sm, gap: spacing.md },
  name: { color: colors.text, fontSize: 24, fontWeight: '600' },
  status: { color: colors.soft, fontSize: fontSize.body, marginTop: spacing.xs },
  card: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.sm,
  },
  cardText: { color: colors.text, fontSize: fontSize.body },
});
