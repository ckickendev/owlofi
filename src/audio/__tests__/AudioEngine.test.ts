import { AudioEngine } from '../AudioEngine';

const mockOscillatorStart = jest.fn();
const mockOscillatorStop = jest.fn();
const mockOscillatorConnect = jest.fn();
const mockGainConnect = jest.fn();
const mockSetValueAtTime = jest.fn();
const mockLinearRampToValueAtTime = jest.fn();
const mockResume = jest.fn(async () => undefined);
const mockClose = jest.fn(async () => undefined);

let mockLastOscillator: {
  type: string;
  frequency: { setValueAtTime: jest.Mock };
  connect: jest.Mock;
  start: jest.Mock;
  stop: jest.Mock;
  onended: (() => void) | null;
} | null = null;

jest.mock('react-native-audio-api', () => {
  return {
    AudioContext: jest.fn().mockImplementation(() => {
      const ctx = {
        state: 'suspended',
        currentTime: 2.0,
        destination: { id: 'dest' },
        resume: jest.fn(async () => {
          ctx.state = 'running';
          return mockResume();
        }),
        close: jest.fn(async () => {
          ctx.state = 'closed';
          return mockClose();
        }),
        createOscillator: jest.fn(() => {
          mockLastOscillator = {
            type: 'sine',
            frequency: { setValueAtTime: mockSetValueAtTime },
            connect: mockOscillatorConnect,
            start: jest.fn((when: number) => {
              mockOscillatorStart(when);
            }),
            stop: jest.fn((when: number) => {
              mockOscillatorStop(when);
              setTimeout(() => {
                mockLastOscillator?.onended?.();
              }, 0);
            }),
            onended: null,
          };
          return mockLastOscillator;
        }),
        createGain: jest.fn(() => ({
          gain: {
            setValueAtTime: mockSetValueAtTime,
            linearRampToValueAtTime: mockLinearRampToValueAtTime,
          },
          connect: mockGainConnect,
        })),
      };
      return ctx;
    }),
  };
});

describe('AudioEngine (Sprint 0 test tone)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockLastOscillator = null;
  });

  it('plays a 1-second tone with fade envelope and closes the context', async () => {
    const engine = new AudioEngine();
    await engine.playTestTone();

    expect(mockResume).toHaveBeenCalledTimes(1);
    expect(mockOscillatorStart).toHaveBeenCalledWith(2.0);
    expect(mockOscillatorStop).toHaveBeenCalledWith(3.0);
    expect(mockLinearRampToValueAtTime).toHaveBeenCalledTimes(2);
    expect(mockClose).toHaveBeenCalledTimes(1);
  });

  it('ignores duplicate overlapping calls while a tone is already playing', async () => {
    const engine = new AudioEngine();
    const first = engine.playTestTone();
    const second = engine.playTestTone();
    await Promise.all([first, second]);

    expect(mockOscillatorStart).toHaveBeenCalledTimes(1);
    expect(mockClose).toHaveBeenCalledTimes(1);
  });
});
