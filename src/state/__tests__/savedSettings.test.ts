import { DEFAULT_LAYER_LEVELS } from '../../audio/levels';
import { orderScenes } from '../../scenes/sceneInfo';
import { createDefaultSettings, sanitizeSettings } from '../savedSettings';
import { SETTINGS_KEY, loadSettings, useSettingsStore } from '../settingsStore';

const mockStore = new Map<string, string>();
jest.mock('expo-sqlite/kv-store', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (key: string) => mockStore.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => {
      mockStore.set(key, value);
    }),
    removeItem: jest.fn(),
  },
}));

const current = () => {
  const { lastSceneId, levelsByScene, driftMinutes } =
    useSettingsStore.getState();
  return { lastSceneId, levelsByScene, driftMinutes };
};

describe('saved settings', () => {
  beforeEach(() => {
    mockStore.clear();
    useSettingsStore.setState(createDefaultSettings());
    mockStore.clear();
  });

  it('brings back the window, its levels and the Drift time', async () => {
    const store = useSettingsStore.getState();
    store.setLastScene('campfire');
    store.setLevel('campfire', 'pad', 0.3);
    store.setDriftMinutes(60);
    const saved = mockStore.get(SETTINGS_KEY) ?? '';
    expect(JSON.parse(saved).version).toBe(1);

    useSettingsStore.setState(createDefaultSettings());
    mockStore.set(SETTINGS_KEY, saved);
    await loadSettings();

    expect(current().lastSceneId).toBe('campfire');
    expect(current().driftMinutes).toBe(60);
    expect(current().levelsByScene.campfire.pad).toBe(0.3);
    expect(current().levelsByScene['rain-window']).toEqual(DEFAULT_LAYER_LEVELS);
  });

  it.each([
    ['broken JSON', '{"state":'],
    ['wrong shape', '{"state":"nope","version":1}'],
    ['no state', '{"version":1}'],
    ['null', 'null'],
    ['another version with junk', '{"state":{"driftMinutes":7},"version":99}'],
  ])('falls back to defaults on %s', async (_name, raw) => {
    mockStore.set(SETTINGS_KEY, raw);
    await loadSettings();
    expect(current()).toEqual(createDefaultSettings());
  });

  it('repairs only the damaged fields', () => {
    const settings = sanitizeSettings({
      lastSceneId: 'moon-base',
      driftMinutes: 45,
      levelsByScene: { campfire: { music: 4, pad: 'loud', ambience: 0.1 } },
    });
    expect(settings.lastSceneId).toBeNull();
    expect(settings.driftMinutes).toBe(45);
    expect(settings.levelsByScene.campfire).toEqual({
      music: 1,
      pad: DEFAULT_LAYER_LEVELS.pad,
      ambience: 0.1,
    });
  });

  it('puts the last window first and keeps the others', () => {
    expect(orderScenes('campfire').map((s) => s.id)).toEqual([
      'campfire',
      'rain-window',
      'last-train',
      'city-2am',
    ]);
    expect(orderScenes(null)).toHaveLength(4);
  });
});
