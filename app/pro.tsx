import { Redirect, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { Button } from '../src/components/Button';
import { Page } from '../src/components/Page';
import { formatDate } from '../src/formatDate';
import { hasPro } from '../src/purchases/access';
import {
  addDays,
  describeBuyButton,
  describeCharge,
  describePlan,
} from '../src/purchases/planText';
import { usePurchaseStore } from '../src/purchases/purchaseStore';
import {
  planReminder,
  reminderTimeFor,
} from '../src/purchases/trialReminder';
import type { Offer, ProStatus } from '../src/purchases/types';
import { usePlayerStore } from '../src/state/playerStore';
import { strings } from '../src/strings';
import { colors, fontSize, radius, spacing } from '../src/theme';

const text = strings.pro;

const STORE_SUBSCRIPTIONS =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/account/subscriptions'
    : 'https://play.google.com/store/account/subscriptions';

export default function ProRoute() {
  const selling = usePurchaseStore((s) => s.shop !== 'off');
  return selling ? <ProScreen /> : <Redirect href="/" />;
}

function ProScreen() {
  const router = useRouter();
  const { shop, status, pending, busy, message, openPro, restore } =
    usePurchaseStore();
  // Dates are counted from the moment the page was opened.
  const [now] = useState(() => Date.now());
  const owned = hasPro(status, Math.max(now, status?.confirmedAt ?? 0));

  useEffect(() => {
    void openPro();
  }, [openPro]);

  return (
    <Page
      title={text.title}
      leave={text.close}
      icon="close"
      notice={
        busy ? text.working : message ? text.messages[message] : undefined
      }
    >
      {shop === 'demo' ? <Text style={styles.demo}>{text.demo}</Text> : null}
      {status ? <PlanCard status={status} owned={owned} now={now} /> : null}
      {owned ? null : (
        <>
          <Text style={styles.body}>{text.intro}</Text>
          {pending ? (
            <Text style={styles.notice}>{text.pending}</Text>
          ) : (
            <Offers now={now} />
          )}
        </>
      )}
      <Button
        kind="outline"
        label={text.restore}
        disabled={busy !== null}
        onPress={() => void restore()}
      />
      <Button
        kind="outline"
        label={text.terms}
        onPress={() => router.push('/legal')}
      />
    </Page>
  );
}

function PlanCard({
  status,
  owned,
  now,
}: {
  status: ProStatus;
  owned: boolean;
  now: number;
}) {
  const remindAt = planReminder(status, now);
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.cardTitle}>
        {owned ? text.plan.title : text.plan.endedTitle}
      </Text>
      <Text style={styles.body}>
        {describePlan(status, Math.max(now, status.confirmedAt))}
      </Text>
      {remindAt !== null ? <Reminder at={remindAt} /> : null}
      {status.kind === 'yearly' && owned ? (
        <Button
          kind="outline"
          label={text.manage}
          onPress={() =>
            void Linking.openURL(status.manageUrl ?? STORE_SUBSCRIPTIONS)
          }
        />
      ) : null}
    </View>
  );
}

function Offers({ now }: { now: number }) {
  const { offers, offersState, openPro } = usePurchaseStore();
  if (offersState === 'failed') {
    return (
      <>
        <Text style={styles.notice}>{text.noPrices}</Text>
        <Button
          kind="outline"
          label={text.retry}
          onPress={() => void openPro()}
        />
      </>
    );
  }
  if (offers.length === 0) {
    return <Text style={styles.body}>{text.loading}</Text>;
  }
  return offers.map((offer) => (
    <OfferCard key={offer.id} offer={offer} now={now} />
  ));
}

function OfferCard({ offer, now }: { offer: Offer; now: number }) {
  const busy = usePurchaseStore((s) => s.busy !== null);
  const buy = usePurchaseStore((s) => s.buy);
  const yearly = offer.kind === 'yearly';
  const remindAt =
    offer.trialDays > 0 ? reminderTimeFor(addDays(now, offer.trialDays)) : 0;
  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.cardTitle}>
        {text.plans[offer.kind]}
      </Text>
      <Text style={styles.price}>
        {yearly ? text.price.yearly(offer.price) : text.price.once(offer.price)}
      </Text>
      {remindAt > now ? <Reminder at={remindAt} /> : null}
      <Text style={styles.charge}>{describeCharge(offer, now)}</Text>
      {yearly ? (
        <Text style={styles.body}>
          {Platform.OS === 'ios'
            ? text.charge.howToCancelIos
            : text.charge.howToCancel}
        </Text>
      ) : null}
      <Button
        kind={yearly ? 'lamp' : 'moon'}
        label={describeBuyButton(offer)}
        disabled={busy}
        onPress={() => void buy(offer.id)}
      />
    </View>
  );
}

function Reminder({ at }: { at: number }) {
  const on = usePurchaseStore((s) => s.remindersOn);
  const turnOn = async () => {
    await usePlayerStore.getState().answerNotificationPrompt(true);
    const purchases = usePurchaseStore.getState();
    purchases.checkReminders();
    // Android asks only once or twice; after that only its settings help.
    if (!usePurchaseStore.getState().remindersOn) {
      await Linking.openSettings();
    }
  };
  if (on) {
    return (
      <Text style={styles.body}>{text.reminder.promise(formatDate(at))}</Text>
    );
  }
  return (
    <>
      <Text style={styles.body}>{text.reminder.off}</Text>
      <Button
        kind="outline"
        label={text.reminder.turnOn}
        onPress={() => void turnOn()}
      />
    </>
  );
}

const styles = StyleSheet.create({
  body: { color: colors.soft, fontSize: fontSize.body, lineHeight: 24 },
  notice: { color: colors.text, fontSize: fontSize.body, lineHeight: 24 },
  demo: { color: colors.lamp, fontSize: fontSize.body },
  card: {
    backgroundColor: colors.deep,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    gap: spacing.md,
  },
  cardTitle: { color: colors.text, fontSize: 20, fontWeight: '600' },
  price: { color: colors.text, fontSize: 24, fontWeight: '600' },
  charge: { color: colors.text, fontSize: fontSize.body, lineHeight: 24 },
});
