import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { SceneId } from '../src/audio/types';
import { IconButton } from '../src/components/Button';
import { SceneWindow } from '../src/components/scenes/SceneWindow';
import { canPlayFully, usePurchaseStore } from '../src/purchases/purchaseStore';
import { type SceneInfo, orderScenes } from '../src/scenes/sceneInfo';
import { isSceneReady } from '../src/scenes/scenes';
import { usePlayerStore } from '../src/state/playerStore';
import { isSessionOpen } from '../src/state/playerView';
import { useSettingsStore } from '../src/state/settingsStore';
import { strings } from '../src/strings';
import { colors, fontSize, radius, spacing } from '../src/theme';

export default function PickWindowScreen() {
  const router = useRouter();
  const { width, height } = useWindowDimensions();
  const [scenes] = useState(() =>
    orderScenes(useSettingsStore.getState().lastSceneId)
  );
  const [firstVisit] = useState(
    () => useSettingsStore.getState().lastSceneId === null
  );
  const playingId = usePlayerStore((s) =>
    isSessionOpen(s.state) ? s.sceneId : null
  );
  const start = usePlayerStore((s) => s.start);
  const resume = usePlayerStore((s) => s.resume);

  const cardWidth = Math.min(width * 0.8, 420);
  const artHeight = Math.min(cardWidth * 1.28, height * 0.58);

  const open = (id: SceneId) => {
    if (id !== playingId) {
      void start(id, 'chill');
    } else {
      // Same window: keep its mode, so a running Drift is never undone.
      void resume();
    }
    router.push('/player');
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>
            {strings.appName}
          </Text>
          <IconButton
            icon="settings"
            label={strings.home.settings}
            onPress={() => router.push('/settings')}
          />
        </View>
        {firstVisit ? (
          <Text style={styles.welcome}>{strings.home.welcome}</Text>
        ) : null}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={cardWidth + spacing.md}
          style={styles.shelf}
          contentContainerStyle={styles.row}
        >
          {scenes.map((scene) => (
            <SceneCard
              key={scene.id}
              scene={scene}
              width={cardWidth}
              artHeight={artHeight}
              playing={scene.id === playingId}
              onPress={() => open(scene.id)}
            />
          ))}
        </ScrollView>
      </ScrollView>
    </SafeAreaView>
  );
}

interface SceneCardProps {
  scene: SceneInfo;
  width: number;
  artHeight: number;
  playing: boolean;
  onPress: () => void;
}

function SceneCard({
  scene,
  width,
  artHeight,
  playing,
  onPress,
}: SceneCardProps) {
  const ready = isSceneReady(scene.id);
  const locked = usePurchaseStore((s) => !canPlayFully(scene.id, s));
  const note = !ready
    ? strings.home.comingSoon
    : playing
      ? strings.home.nowPlaying
      : locked
        ? strings.home.proNote
        : null;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[scene.name, scene.caption, note]
        .filter(Boolean)
        .join('. ')}
      accessibilityHint={
        ready
          ? playing
            ? strings.home.openHint
            : locked
              ? strings.home.previewHint
              : strings.home.playHint
          : undefined
      }
      accessibilityState={{ disabled: !ready }}
      disabled={!ready}
      onPress={onPress}
      style={({ pressed }) => [{ width }, pressed && styles.pressed]}
    >
      <SceneWindow
        sceneId={scene.id}
        animated={ready}
        style={[styles.art, { height: artHeight }, !ready && styles.notReady]}
      />
      <Text style={styles.sceneName}>{scene.name}</Text>
      <Text style={styles.caption}>{scene.caption}</Text>
      {note ? (
        <Text style={[styles.note, playing && styles.notePlaying]}>{note}</Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  content: { paddingBottom: spacing.lg, flexGrow: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '600',
    flexShrink: 1,
  },
  welcome: {
    color: colors.soft,
    fontSize: fontSize.subtitle,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
  },
  shelf: { flexGrow: 0, marginVertical: 'auto' },
  row: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    gap: spacing.md,
  },
  art: { borderRadius: radius.lg },
  notReady: { opacity: 0.55 },
  pressed: { opacity: 0.8 },
  sceneName: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '600',
    marginTop: spacing.md,
  },
  caption: { color: colors.soft, fontSize: fontSize.body, marginTop: spacing.xs },
  note: { color: colors.soft, fontSize: fontSize.body, marginTop: spacing.sm },
  notePlaying: { color: colors.lamp },
});
