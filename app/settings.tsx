import { useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';
import {
  Clipboard,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, IconButton } from '../src/components/Button';
import { buildDiagnostics } from '../src/diagnostics';
import { appVersion, getPhoneInfo } from '../src/phoneInfo';
import { usePurchaseStore } from '../src/purchases/purchaseStore';
import { getAvailableScenes } from '../src/scenes/scenes';
import { usePlayerStore } from '../src/state/playerStore';
import { strings } from '../src/strings';
import { colors, fontSize, spacing } from '../src/theme';

const text = strings.settings;

export default function SettingsScreen() {
  const router = useRouter();
  const selling = usePurchaseStore((s) => s.shop !== 'off');
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace('/');

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <IconButton icon="back" label={text.back} onPress={goBack} />
          <Text accessibilityRole="header" style={styles.title}>
            {text.title}
          </Text>
        </View>

        {selling ? (
          <Section title={strings.pro.title}>
            <Text style={styles.body}>{strings.pro.intro}</Text>
            <Button
              kind="outline"
              label={strings.player.seePro}
              onPress={() => router.push('/pro')}
            />
          </Section>
        ) : null}

        <Section title={text.allNight.title}>
          <Text style={styles.body}>{text.allNight.intro}</Text>
          {text.allNight.brands.map((brand) => (
            <View key={brand.name}>
              <Text style={styles.strong}>{brand.name}</Text>
              <Text style={styles.body}>{brand.steps}</Text>
            </View>
          ))}
          <Text style={styles.body}>{text.allNight.note}</Text>
          <Button
            kind="outline"
            label={text.allNight.open}
            onPress={() => void Linking.openSettings()}
          />
        </Section>

        <Section title={text.listening.title}>
          <Text style={styles.body}>{text.listening.body}</Text>
        </Section>

        <Section title={text.privacy.title}>
          <Text style={styles.body}>
            {selling ? text.privacy.withShop : text.privacy.body}
          </Text>
          {selling ? (
            <Button
              kind="outline"
              label={text.privacy.open}
              onPress={() => router.push('/legal')}
            />
          ) : null}
        </Section>

        <DiagnosticsSection />

        <Section title={text.licences.title}>
          {getAvailableScenes().map((scene) => (
            <View key={scene.id} style={styles.credits}>
              <Text style={styles.strong}>{scene.name}</Text>
              {[...scene.music, scene.pad, scene.ambience].map((file) => (
                <Text key={file.id} style={styles.body}>
                  {`${file.name}\n${file.source}\n${text.licences.licence}: ${file.license}`}
                </Text>
              ))}
            </View>
          ))}
        </Section>

        <Text style={styles.body}>
          {`${text.version} ${appVersion}`}
        </Text>
        {__DEV__ ? (
          <>
            <Button
              kind="outline"
              label={text.debug}
              onPress={() => router.push('/debug')}
            />
            <Button
              kind="outline"
              label={text.preview}
              onPress={() => router.push('/scene-preview')}
            />
            <Button
              kind="outline"
              label={strings.demoStore.title}
              onPress={() => router.push('/demo-store')}
            />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

function DiagnosticsSection() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    await usePlayerStore.getState().refreshSessionLogs();
    const sessions = usePlayerStore.getState().sessionLogs;
    Clipboard.setString(
      buildDiagnostics(getPhoneInfo(), sessions, Date.now())
    );
    setCopied(true);
  };
  return (
    <Section title={text.diagnostics.title}>
      <Text style={styles.body}>{text.diagnostics.body}</Text>
      <Button
        kind="outline"
        label={text.diagnostics.copy}
        onPress={() => void copy()}
      />
      <Text accessibilityLiveRegion="polite" style={styles.body}>
        {copied ? text.diagnostics.copied : ''}
      </Text>
    </Section>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.sectionTitle}>
        {title}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.xl },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '600',
    flexShrink: 1,
  },
  section: { gap: spacing.md },
  sectionTitle: { color: colors.text, fontSize: 20, fontWeight: '600' },
  strong: { color: colors.text, fontSize: fontSize.body, fontWeight: '600' },
  body: { color: colors.soft, fontSize: fontSize.body, lineHeight: 24 },
  credits: { gap: spacing.sm },
});
