import { StyleSheet, Text, View } from 'react-native';
import { Page } from '../src/components/Page';
import { SUPPORT_EMAIL } from '../src/contact';
import { strings } from '../src/strings';
import { colors, fontSize, spacing } from '../src/theme';

const text = strings.legal;

const sections = SUPPORT_EMAIL
  ? [
      ...text.sections,
      { title: text.contact.title, body: text.contact.body(SUPPORT_EMAIL) },
    ]
  : text.sections;

export default function LegalScreen() {
  return (
    <Page title={text.title} leave={text.back}>
      {sections.map((section) => (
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
