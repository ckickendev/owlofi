import { Redirect, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Choice } from '../src/components/Button';
import { SceneWindow } from '../src/components/scenes/SceneWindow';
import { SCENE_IDS, SCENE_INFO } from '../src/scenes/sceneInfo';
import { colors, spacing } from '../src/theme';

const INDEXES = SCENE_IDS.map((_, i) => i);
const PROGRESS = [0, 25, 50, 75, 100] as const;

/** Development only: look at any window at any point of the Drift. */
export default function ScenePreviewRoute() {
  return __DEV__ ? <ScenePreview /> : <Redirect href="/" />;
}

function ScenePreview() {
  const params = useLocalSearchParams<{ scene?: string; progress?: string }>();
  const [index, setIndex] = useState(Number(params.scene ?? 1));
  const [percent, setPercent] = useState<number>(Number(params.progress ?? 0));
  return (
    <SafeAreaView edges={['bottom']} style={styles.screen}>
      <SceneWindow
        sceneId={SCENE_IDS[index] ?? SCENE_IDS[0]}
        progress={percent / 100}
        style={styles.scene}
      />
      <View>
        <ScrollView contentContainerStyle={styles.panel}>
          <Choice
            title="Scene"
            options={INDEXES}
            value={index}
            format={(i) => SCENE_INFO[SCENE_IDS[i]].name}
            onChange={setIndex}
          />
          <Choice
            title="Drift"
            options={PROGRESS}
            value={percent}
            format={(p) => `${p}%`}
            onChange={setPercent}
          />
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.deep },
  scene: { flex: 1 },
  panel: { padding: spacing.lg, gap: spacing.md },
});
