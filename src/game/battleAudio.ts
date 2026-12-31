import { Howl, Howler } from 'howler';
import { soundSynth } from './soundSynth';

export type BattleSfxKey =
  | 'slash'
  | 'hit'
  | 'heavyHit'
  | 'dash'
  | 'telegraph'
  | 'slam'
  | 'parry'
  | 'shieldBlock'
  | 'staffHit'
  | 'bell'
  | 'awakening';

/**
 * Howler.js-backed battlefield audio layer with stereo panning support.
 * Automatically plays real audio clips from ./assets/audio/<key>.mp3 if registered via loadClip(),
 * and falls back cleanly to zero-asset procedural soundSynth.ts so audio works out of the box with no 404 errors.
 */
class BattleAudio {
  private clips = new Map<BattleSfxKey, Howl>();
  private muted = false;

  setMuted(muted: boolean): void {
    this.muted = muted;
    Howler.mute(muted);
    soundSynth.setMuted(muted);
  }

  isMuted(): boolean {
    return this.muted;
  }

  /** Optional: register an authored MP3/OGG/WAV clip for any combat sound key */
  loadClip(key: BattleSfxKey, src: string, volume = 0.75): void {
    const existing = this.clips.get(key);
    if (existing) existing.unload();
    const howl = new Howl({ src: [src], volume, preload: true });
    this.clips.set(key, howl);
  }

  /** Plays a sound with optional normalized world X position (0..1280) converted to stereo pan (-0.7..0.7) */
  play(key: BattleSfxKey, worldX?: number): void {
    if (this.muted) return;
    const clip = this.clips.get(key);
    if (clip && clip.state() === 'loaded') {
      const id = clip.play();
      if (typeof worldX === 'number') {
        const pan = Math.max(-0.75, Math.min(0.75, ((worldX / 1280) - 0.5) * 1.4));
        clip.stereo(pan, id);
      }
      return;
    }

    // Immediate zero-asset procedural fallback via existing soundSynth
    switch (key) {
      case 'slash':
        soundSynth.playSlash();
        break;
      case 'hit':
        soundSynth.playHit(false);
        break;
      case 'heavyHit':
        soundSynth.playHit(true);
        break;
      case 'dash':
        soundSynth.playDash();
        break;
      case 'telegraph':
        soundSynth.playBossTelegraph();
        break;
      case 'slam':
        soundSynth.playBossSlam();
        break;
      case 'parry':
        soundSynth.playHealComplete();
        break;
      case 'shieldBlock':
        soundSynth.playShieldBlock();
        break;
      case 'staffHit':
        soundSynth.playStaffHit();
        break;
      case 'bell':
        soundSynth.playTempleBell();
        break;
      case 'awakening':
        soundSynth.playAwakeningBurst();
        break;
    }
  }

  unloadAll(): void {
    this.clips.forEach((h) => h.unload());
    this.clips.clear();
  }
}

export const battleAudio = new BattleAudio();
