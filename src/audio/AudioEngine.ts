import { AudioContext } from 'react-native-audio-api';

const TEST_TONE_FREQUENCY_HZ = 220;
const TEST_TONE_PEAK_GAIN = 0.12;
const TEST_TONE_DURATION_SEC = 1.0;
const FADE_SEC = 0.08;

export class AudioEngine {
  private toneInProgress = false;

  public async playTestTone(): Promise<void> {
    if (this.toneInProgress) {
      return;
    }

    this.toneInProgress = true;
    const context = new AudioContext();

    try {
      if (context.state === 'suspended') {
        await context.resume();
      }

      const now = context.currentTime;
      const end = now + TEST_TONE_DURATION_SEC;

      const oscillator = context.createOscillator();
      oscillator.type = 'sine';
      oscillator.frequency.setValueAtTime(TEST_TONE_FREQUENCY_HZ, now);

      const gain = context.createGain();
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(TEST_TONE_PEAK_GAIN, now + FADE_SEC);
      gain.gain.setValueAtTime(TEST_TONE_PEAK_GAIN, end - FADE_SEC);
      gain.gain.linearRampToValueAtTime(0, end);

      oscillator.connect(gain);
      gain.connect(context.destination);

      await new Promise<void>((resolve) => {
        let settled = false;
        const finish = () => {
          if (settled) {
            return;
          }
          settled = true;
          clearTimeout(fallbackTimer);
          resolve();
        };

        oscillator.onended = finish;
        const fallbackTimer = setTimeout(
          finish,
          Math.ceil((TEST_TONE_DURATION_SEC + 0.25) * 1000)
        );

        oscillator.start(now);
        oscillator.stop(end);
      });
    } finally {
      this.toneInProgress = false;
      if (context.state !== 'closed') {
        await context.close().catch(() => {});
      }
    }
  }
}

export const audioEngine = new AudioEngine();
