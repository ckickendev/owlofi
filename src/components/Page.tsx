import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, fontSize, spacing } from '../theme';
import { IconButton } from './Button';

interface PageProps {
  title: string;
  leave: string;
  icon?: 'back' | 'close';
  /** Read out and always in view, wherever the page is scrolled to. */
  notice?: string;
  children: ReactNode;
}

/** A scrolling page whose way out is visible at once. */
export function Page({ title, leave, icon = 'back', notice, children }: PageProps) {
  const router = useRouter();
  const goBack = () =>
    router.canGoBack() ? router.back() : router.replace('/');
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <IconButton icon={icon} label={leave} onPress={goBack} />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
      <ScrollView contentContainerStyle={styles.content}>{children}</ScrollView>
      <View accessibilityLiveRegion="polite">
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.night },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  title: {
    color: colors.text,
    fontSize: fontSize.title,
    fontWeight: '600',
    flexShrink: 1,
  },
  notice: {
    color: colors.text,
    fontSize: fontSize.body,
    lineHeight: 24,
    backgroundColor: colors.line,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  content: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.lg },
});
