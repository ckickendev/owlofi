import { StyleSheet, Text, View } from 'react-native';
import { Page } from '../src/components/Page';
import { strings } from '../src/strings';
import { colors, fontSize, spacing } from '../src/theme';

const text = strings.legal;

export default function LegalScreen() {
  return (
    <Page title={text.title} leave={text.back}>
      {text.sections.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text accessibilityRole="header" style={styles.title}>
            {section.title}
          </Text>
          <Text style={styles.body}>{section.body}</Text>
        </View>
      ))}
    </Page>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm },
  title: { color: colors.text, fontSize: 20, fontWeight: '600' },
  body: { color: colors.soft, fontSize: fontSize.body, lineHeight: 24 },
});
