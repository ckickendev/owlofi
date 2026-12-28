import {
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SLEEP_TIMER_OPTIONS } from '../audio/sleepTimer';
import { formatClock } from '../formatClock';
import { usePlayerStore } from '../state/playerStore';
import { useSettingsStore } from '../state/settingsStore';
import { strings } from '../strings';
import { colors, fontSize, radius, spacing, touchTargetMin } from '../theme';
import { Button, Choice } from './Button';
import { LevelSlider } from './LevelSlider';

const SWIPE_DISTANCE = 24;

function useVerticalSwipe(direction: 'up' | 'down', onSwipe: () => void) {
  const passed = (dy: number) =>
    direction === 'up' ? dy < -SWIPE_DISTANCE : dy > SWIPE_DISTANCE;
  return PanResponder.create({
    onMoveShouldSetPanResponder: (_e, g) =>
      Math.abs(g.dy) > 8 && Math.abs(g.dy) > Math.abs(g.dx),
    onPanResponderRelease: (_e, g) => {
      if (passed(g.dy)) {
        onSwipe();
      }
    },
  }).panHandlers;
}

/** Sits at the bottom of the player: pull it up, or just tap it. */
export function SoundSheetHandle({ onOpen }: { onOpen: () => void }) {
  const swipe = useVerticalSwipe('up', onOpen);
  return (
    <View {...swipe}>
      <Pressable
        accessibilityRole="button"
        onPress={onOpen}
        style={styles.handle}
      >
        <View style={styles.grip} />
        <Text style={styles.handleText}>{strings.player.sound}</Text>
      </Pressable>
    </View>
  );
}

interface SoundSheetProps {
  visible: boolean;
  onClose: () => void;
  onTouch: () => void;
}

export function SoundSheet({ visible, onClose, onTouch }: SoundSheetProps) {
  const insets = useSafeAreaInsets();
  const sceneId = usePlayerStore((s) => s.sceneId);
  const levels = useSettingsStore((s) => s.levelsByScene[sceneId]);
  const setLevel = usePlayerStore((s) => s.setLevel);
  const timerHours = usePlayerStore((s) => s.sleepTimerHours);
  const timerEndsAt = usePlayerStore((s) => s.sleepTimerEndAtMs);
  const setSleepTimer = usePlayerStore((s) => s.setSleepTimer);
  const swipe = useVerticalSwipe('down', onClose);
  const text = strings.player;

  return (
    <Modal
      transparent
      animationType="slide"
      visible={visible}
      onRequestClose={onClose}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <View style={styles.backdrop} onTouchStart={onTouch}>
        <Pressable
          accessible={false}
          importantForAccessibility="no"
          style={styles.outside}
          onPress={onClose}
        />
        <View
          accessibilityViewIsModal
          style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}
        >
          <View {...swipe} style={styles.dragArea}>
            <View style={styles.grip} />
          </View>
          <ScrollView contentContainerStyle={styles.content}>
            <LevelSlider
              label={text.levels.music}
              value={levels.music}
              onChange={(v) => setLevel('music', v)}
            />
            <LevelSlider
              label={text.levels.warmth}
              hint={text.levels.warmthHint}
              value={levels.pad}
              onChange={(v) => setLevel('pad', v)}
            />
            <LevelSlider
              label={text.levels.outside}
              value={levels.ambience}
              onChange={(v) => setLevel('ambience', v)}
            />
            <Choice
              title={text.timer}
              options={SLEEP_TIMER_OPTIONS}
              value={timerHours}
              format={(h) => (h === 0 ? text.timerOff : text.timerHours(h))}
              onChange={setSleepTimer}
              footer={
                timerEndsAt === null ? null : (
                  <Text style={styles.footer}>
                    {text.timerEnds(formatClock(timerEndsAt))}
                  </Text>
                )
              }
            />
            <Button kind="outline" label={text.done} onPress={onClose} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  handle: {
    minHeight: touchTargetMin,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingVertical: spacing.sm,
  },
  grip: {
    width: 40,
    height: 4,
    borderRadius: radius.pill,
    backgroundColor: colors.soft,
    opacity: 0.6,
  },
  handleText: { color: colors.soft, fontSize: fontSize.body },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  outside: { flex: 1, minHeight: 64 },
  sheet: {
    flexShrink: 1,
    backgroundColor: colors.deep,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: colors.line,
  },
  dragArea: {
    minHeight: touchTargetMin,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: spacing.lg, gap: spacing.md },
  footer: { color: colors.soft, fontSize: fontSize.body },
});
