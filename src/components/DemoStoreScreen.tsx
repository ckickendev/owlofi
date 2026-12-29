import { useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button, Choice } from './Button';
import { Page } from './Page';
import {
  type DemoAnswer,
  changeDemo,
  getDemoState,
} from '../purchases/demoStore';
import { strings } from '../strings';
import { colors, fontSize } from '../theme';

const text = strings.demoStore;
const ANSWERS: readonly DemoAnswer[] = [
  'success',
  'cancelled',
  'pending',
  'already-owned',
  'not-allowed',
  'failed',
];

/** Development only: decides what the pretend store answers. */
export function DemoStoreScreen() {
  const [demo, setDemo] = useState(getDemoState);
  const change = async (next: Parameters<typeof changeDemo>[0]) => {
    await changeDemo(next);
    setDemo(getDemoState());
  };
  const { owned, waiting } = demo;
  return (
    <Page title={text.title} leave={strings.settings.back}>
      <Text style={styles.body}>{text.intro}</Text>
      <Choice
        title={text.answer}
        options={ANSWERS.map((_, i) => i)}
        value={ANSWERS.indexOf(demo.answer)}
        format={(i) => ANSWERS[i]}
        onChange={(i) => void change({ answer: ANSWERS[i] })}
      />
      <Choice
        title={text.offline}
        options={[0, 1]}
        value={demo.offline ? 1 : 0}
        format={(i) => (i ? text.noConnection : text.online)}
        onChange={(i) => void change({ offline: i === 1 })}
      />
      <Button
        kind="outline"
        label={text.approve}
        disabled={!waiting}
        onPress={() => void change({ owned: waiting, waiting: null })}
      />
      <Button
        kind="outline"
        label={text.cancelPlan}
        disabled={!owned}
        onPress={() =>
          void change({ owned: owned && { ...owned, willRenew: false } })
        }
      />
      <Button
        kind="outline"
        label={text.expire}
        disabled={!owned}
        onPress={() =>
          void change({
            owned: owned && {
              ...owned,
              willRenew: false,
              expiresAt: Date.now() - 1000,
            },
          })
        }
      />
      <Button
        kind="outline"
        label={text.clear}
        onPress={() => void change({ owned: null, waiting: null })}
      />
    </Page>
  );
}

const styles = StyleSheet.create({
  body: { color: colors.soft, fontSize: fontSize.body, lineHeight: 24 },
});
