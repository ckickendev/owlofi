import { Redirect } from 'expo-router';

/** Loaded this way so that release builds do not even contain the demo store. */
const demo = __DEV__
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports
    (require('../src/components/DemoStoreScreen') as typeof import('../src/components/DemoStoreScreen'))
  : null;

export default function DemoStoreRoute() {
  return demo ? <demo.DemoStoreScreen /> : <Redirect href="/" />;
}
