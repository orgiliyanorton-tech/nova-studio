import type { LoopDefinition } from '../types';

const NOTE_TO_SEMITONE: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

const CHORD_QUALITIES: Record<string, number[]> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  maj7: [0, 4, 7, 11],
  m7: [0, 3, 7, 10],
  '7': [0, 4, 7, 10],
  sus4: [0, 5, 7],
  add9: [0, 4, 7, 14],
};

export const LOOP_DEFINITIONS: LoopDefinition[] = [
  {
    id: 'neon-drums',
    name: 'Neon Nights Beat',
    pack: 'Neon Nights',
    genre: 'Synthwave',
    kind: 'drums',
    bars: 2,
    bpm: 110,
    color: '#8b5cf6',
    description: 'Punchy four-on-the-floor drums with gated snare and sparkling hats.',
    pattern:
      'x---x---x---x---x---x---x---x---|----x-------x-------x-------x---|x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-|--------x---------------x-------',
  },
  {
    id: 'midnight-bass',
    name: 'Midnight Drive Bass',
    pack: 'Neon Nights',
    genre: 'Synthwave',
    kind: 'bass',
    bars: 2,
    bpm: 110,
    color: '#ec4899',
    description: 'Driving analog bassline with a dark minor movement.',
    pattern: 'C2:2 -:2 C2:2 -:2 C2:2 -:2 Eb2:2 -:2 C2:2 -:2 C2:2 -:2 G1:2 -:2 Bb1:2 -:2',
  },
  {
    id: 'velvet-keys',
    name: 'Velvet Keys',
    pack: 'Velvet Room',
    genre: 'R&B',
    kind: 'chords',
    bars: 4,
    bpm: 100,
    color: '#a855f7',
    description: 'Warm four-chord keys with a late-night R&B glow.',
    pattern: 'Cm:16 Ab:16 Eb:16 Bb:16',
  },
  {
    id: 'glass-arp',
    name: 'Glass Arpeggio',
    pack: 'Neon Nights',
    genre: 'Electronic',
    kind: 'arp',
    bars: 2,
    bpm: 110,
    color: '#06b6d4',
    description: 'Shimmering plucked arpeggio that floats over any groove.',
    pattern:
      'C4:1 Eb4:1 G4:1 Bb4:1 C5:1 Bb4:1 G4:1 Eb4:1 C4:1 Eb4:1 G4:1 Bb4:1 C5:1 Bb4:1 G4:1 Eb4:1',
  },
  {
    id: 'lofi-drums',
    name: 'Rainy Window Beat',
    pack: 'Lo-Fi Diaries',
    genre: 'Lo-Fi',
    kind: 'drums',
    bars: 2,
    bpm: 86,
    color: '#f59e0b',
    description: 'Dusty swung drums with soft hats and a laid-back pocket.',
    swing: 0.16,
    pattern:
      'x-----x---x-----x-----x---x-----|----x-------x-------x-------x---|x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-|--------x---------------x-------',
  },
  {
    id: 'house-pulse',
    name: 'House Pulse',
    pack: 'Club Ready',
    genre: 'House',
    kind: 'drums',
    bars: 2,
    bpm: 124,
    color: '#22c55e',
    description: 'Classic house kick, clap and offbeat open hats.',
    pattern:
      'x---x---x---x---x---x---x---x---|----x-------x-------x-------x---|x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-|--x---x---x---x---x---x---x---x-',
  },
  {
    id: 'trap-hats',
    name: 'Afterhours Trap',
    pack: 'Club Ready',
    genre: 'Trap',
    kind: 'drums',
    bars: 2,
    bpm: 140,
    color: '#f43f5e',
    description: 'Hard 808-friendly kick pattern with rapid hat rolls.',
    pattern:
      'x-----x---x-----x-----x---x-----|----x-------x-------x-------x---|x-xxx-x-x-xxx-x-x-xxx-x-x-xxx-x-|--------x---------------x-------',
  },
  {
    id: 'afro-perc',
    name: 'Afro House Percussion',
    pack: 'Club Ready',
    genre: 'Afro House',
    kind: 'perc',
    bars: 2,
    bpm: 108,
    color: '#14b8a6',
    description: 'Organic shakers, rim clicks and cowbell conversation.',
    drumMap: [54, 56, 37, 39, 42, 46],
    pattern:
      'x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-|--x---x---x---x---x---x---x---x-|x---x---x---x---x---x---x---x---|----x-------x-------x-------x---|x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-|--------x---------------x-------',
  },
  {
    id: 'cinematic-pad',
    name: 'Cinematic Horizon',
    pack: 'Cinematic',
    genre: 'Ambient',
    kind: 'pad',
    bars: 4,
    bpm: 90,
    color: '#3b82f6',
    description: 'Wide, evolving pad progression for cinematic beds.',
    pattern: 'Am:16 F:16 C:16 G:16',
  },
  {
    id: 'funk-pluck',
    name: 'Funk Machine Pluck',
    pack: 'Velvet Room',
    genre: 'Funk',
    kind: 'arp',
    bars: 2,
    bpm: 104,
    color: '#a3e635',
    description: 'Syncopated pluck riff with a tight, percussive envelope.',
    pattern:
      'E3:1 -:1 E3:1 G3:1 -:1 A3:1 -:1 B3:1 E3:1 -:1 E3:1 G3:1 -:1 A3:1 -:1 B3:1',
  },
  {
    id: 'ambient-sky',
    name: 'Ambient Sky',
    pack: 'Cinematic',
    genre: 'Ambient',
    kind: 'pad',
    bars: 4,
    bpm: 80,
    color: '#60a5fa',
    description: 'Slow-breathing minor pad with a spacious stereo field.',
    pattern: 'Dm:16 Bb:16 F:16 C:16',
  },
  {
    id: 'disco-strings',
    name: 'Disco Strings',
    pack: 'Club Ready',
    genre: 'Disco',
    kind: 'chords',
    bars: 4,
    bpm: 118,
    color: '#e879f9',
    description: 'Lush staccato strings for a classic disco lift.',
    pattern: 'Fm:8 Db:8 Ab:8 Eb:8 Fm:8 Db:8 Ab:8 Eb:8',
  },
  {
    id: 'boombap-drums',
    name: 'Golden Era Boom Bap',
    pack: 'Lo-Fi Diaries',
    genre: 'Hip-Hop',
    kind: 'drums',
    bars: 2,
    bpm: 90,
    color: '#d97706',
    description: 'Head-nodding kick and snare with swung dusty hats.',
    swing: 0.15,
    pattern:
      'x-----x---x-----x-----x---x-----|----x-------x-------x-------x---|x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-x-|--------x---------------x-------',
  },
  {
    id: 'sub-bass',
    name: 'Sub Motion Bass',
    pack: 'Lo-Fi Diaries',
    genre: 'Electronic',
    kind: 'bass',
    bars: 2,
    bpm: 100,
    color: '#f97316',
    description: 'Deep sine-weighted sub bass that anchors the low end.',
    pattern: 'A1:4 -:2 A1:2 -:2 C2:4 -:2',
  },
];

export const LOOP_BY_ID: Record<string, LoopDefinition> = Object.fromEntries(
  LOOP_DEFINITIONS.map((loop) => [loop.id, loop]),
);

export const LOOP_PACKS = Array.from(new Set(LOOP_DEFINITIONS.map((loop) => loop.pack)));

function noteToMidi(note: string): number {
  const match = /^([A-G][#b]?)(-?\d)$/.exec(note);
  if (!match) {
    return 60;
  }
  const semitone = NOTE_TO_SEMITONE[match[1]] ?? 0;
  return 12 * (Number(match[2]) + 1) + semitone;
}

function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseChord(token: string): number[] {
  const match = /^([A-G][#b]?)(.*)$/.exec(token);
  if (!match) {
    return [60, 64, 67];
  }
  const root = noteToMidi(`${match[1]}4`);
  const intervals = CHORD_QUALITIES[match[2]] ?? CHORD_QUALITIES[''];
  return intervals.map((interval) => root + interval);
}

interface PatternEvent {
  note: string;
  startStep: number;
  steps: number;
}

function parsePattern(pattern: string, totalSteps: number): PatternEvent[] {
  const tokens = pattern.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return [];
  }
  const events: PatternEvent[] = [];
  let cursor = 0;
  let index = 0;
  while (cursor < totalSteps) {
    const token = tokens[index % tokens.length];
    const [rawNote, rawSteps] = token.split(':');
    const steps = Math.max(1, Math.min(totalSteps - cursor, Number.parseInt(rawSteps ?? '1', 10) || 1));
    if (rawNote !== '-') {
      events.push({ note: rawNote, startStep: cursor, steps });
    }
    cursor += steps;
    index += 1;
  }
  return events;
}

interface DrumEvent {
  step: number;
  pitch: number;
  velocity: number;
}

function parseDrumPattern(pattern: string, totalSteps: number, drumMap?: number[]): DrumEvent[] {
  const tracks = pattern.split('|');
  const defaultMap = [36, 38, 42, 46, 39, 54];
  const events: DrumEvent[] = [];
  tracks.forEach((rawTrack, trackIndex) => {
    const track = rawTrack.replace(/\s+/g, '');
    if (!track) {
      return;
    }
    const pitch = drumMap?.[trackIndex] ?? defaultMap[trackIndex] ?? 42;
    for (let step = 0; step < totalSteps; step += 1) {
      const character = track[step % track.length];
      if (character === 'x' || character === 'X' || character === 'o') {
        events.push({
          step,
          pitch,
          velocity: character === 'X' ? 1 : character === 'o' ? 0.55 : 0.86,
        });
      }
    }
  });
  return events;
}

function addStereo(
  left: Float32Array,
  right: Float32Array,
  index: number,
  value: number,
  pan: number,
): void {
  if (index < 0 || index >= left.length) {
    return;
  }
  const angle = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
  left[index] += value * Math.cos(angle);
  right[index] += value * Math.sin(angle);
}

function addNoise(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  start: number,
  duration: number,
  gain: number,
  pan: number,
  mode: 'lowpass' | 'bandpass' | 'highpass',
  frequency: number,
  resonance: number,
  decay: number,
  seed: number,
): void {
  const startIndex = Math.floor(start * sampleRate);
  const samples = Math.ceil(duration * sampleRate);
  const f = 2 * Math.sin((Math.PI * Math.min(frequency, sampleRate * 0.44)) / sampleRate);
  const q = 1 / Math.max(0.25, resonance);
  let low = 0;
  let band = 0;
  let state = seed >>> 0;
  for (let index = 0; index < samples; index += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    const white = (state / 0xffffffff) * 2 - 1;
    low += f * band;
    const high = white - low - q * band;
    band += f * high;
    const filtered = mode === 'highpass' ? high : mode === 'bandpass' ? band : low;
    const time = index / sampleRate;
    const envelope = Math.min(1, time / 0.002) * Math.exp(-time / Math.max(0.01, decay));
    addStereo(left, right, startIndex + index, filtered * envelope * gain, pan);
  }
}

function waveSample(phase: number, wave: OscillatorType): number {
  switch (wave) {
    case 'sine':
      return Math.sin(phase * Math.PI * 2);
    case 'triangle':
      return 1 - 4 * Math.abs(phase - 0.5);
    case 'square':
      return phase < 0.5 ? 1 : -1;
    case 'sawtooth':
    default:
      return phase * 2 - 1;
  }
}

function addTone(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  start: number,
  duration: number,
  startFrequency: number,
  endFrequency: number,
  wave: OscillatorType,
  gain: number,
  pan: number,
  decay: number,
): void {
  const startIndex = Math.floor(start * sampleRate);
  const samples = Math.ceil(duration * sampleRate);
  let phase = 0;
  for (let index = 0; index < samples; index += 1) {
    const progress = index / Math.max(1, samples - 1);
    const frequency = startFrequency * Math.pow(endFrequency / startFrequency, progress);
    phase = (phase + frequency / sampleRate) % 1;
    const time = index / sampleRate;
    const envelope = Math.min(1, time / 0.002) * Math.exp(-time / Math.max(0.01, decay));
    addStereo(left, right, startIndex + index, waveSample(phase, wave) * envelope * gain, pan);
  }
}

function addKick(left: Float32Array, right: Float32Array, sr: number, start: number, velocity: number): void {
  addTone(left, right, sr, start, 0.38, 168, 43, 'sine', 0.95 * velocity, 0, 0.12);
  addNoise(left, right, sr, start, 0.028, 0.18 * velocity, 0, 'highpass', 1900, 0.7, 0.012, 31);
}

function addSnare(left: Float32Array, right: Float32Array, sr: number, start: number, velocity: number): void {
  addNoise(left, right, sr, start, 0.2, 0.52 * velocity, 0.03, 'bandpass', 1900, 0.8, 0.055, 73);
  addTone(left, right, sr, start, 0.15, 195, 118, 'triangle', 0.34 * velocity, 0, 0.045);
}

function addClap(left: Float32Array, right: Float32Array, sr: number, start: number, velocity: number): void {
  addNoise(left, right, sr, start, 0.045, 0.43 * velocity, -0.1, 'bandpass', 1300, 1.2, 0.012, 111);
  addNoise(left, right, sr, start + 0.014, 0.045, 0.37 * velocity, 0.1, 'bandpass', 1500, 1.2, 0.012, 113);
  addNoise(left, right, sr, start + 0.028, 0.24, 0.3 * velocity, 0, 'bandpass', 1200, 0.9, 0.07, 117);
}

function addHat(
  left: Float32Array,
  right: Float32Array,
  sr: number,
  start: number,
  velocity: number,
  open = false,
): void {
  addNoise(
    left,
    right,
    sr,
    start,
    open ? 0.34 : 0.045,
    (open ? 0.28 : 0.32) * velocity,
    0.12,
    'highpass',
    7800,
    0.8,
    open ? 0.11 : 0.013,
    191 + Math.floor(start * 1000),
  );
}

function addTom(left: Float32Array, right: Float32Array, sr: number, start: number, pitch: number, velocity: number): void {
  const base = pitch === 41 ? 112 : pitch === 45 || pitch === 47 ? 148 : 190;
  addTone(left, right, sr, start, 0.32, base * 1.45, base * 0.72, 'sine', 0.62 * velocity, 0, 0.11);
  addNoise(left, right, sr, start, 0.04, 0.12 * velocity, 0, 'bandpass', base * 6, 0.8, 0.014, 223);
}

function addCrash(left: Float32Array, right: Float32Array, sr: number, start: number, velocity: number): void {
  addNoise(left, right, sr, start, 1.15, 0.32 * velocity, -0.15, 'highpass', 4800, 0.6, 0.34, 307);
  addNoise(left, right, sr, start, 0.35, 0.16 * velocity, 0.18, 'bandpass', 7600, 0.5, 0.1, 311);
}

function addRim(left: Float32Array, right: Float32Array, sr: number, start: number, velocity: number): void {
  addTone(left, right, sr, start, 0.035, 1700, 1300, 'square', 0.22 * velocity, 0, 0.012);
  addNoise(left, right, sr, start, 0.025, 0.26 * velocity, 0, 'bandpass', 3200, 1.5, 0.008, 401);
}

function addCowbell(left: Float32Array, right: Float32Array, sr: number, start: number, velocity: number): void {
  addTone(left, right, sr, start, 0.24, 560, 540, 'square', 0.15 * velocity, -0.08, 0.08);
  addTone(left, right, sr, start, 0.24, 845, 820, 'square', 0.12 * velocity, 0.08, 0.075);
}

function addTambourine(left: Float32Array, right: Float32Array, sr: number, start: number, velocity: number): void {
  addNoise(left, right, sr, start, 0.14, 0.24 * velocity, 0.22, 'highpass', 6000, 0.7, 0.045, 503);
  addNoise(left, right, sr, start + 0.035, 0.1, 0.14 * velocity, -0.18, 'highpass', 7400, 0.7, 0.03, 509);
}

function renderDrumHit(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  start: number,
  pitch: number,
  velocity: number,
): void {
  switch (pitch) {
    case 36:
      addKick(left, right, sampleRate, start, velocity);
      break;
    case 38:
    case 40:
      addSnare(left, right, sampleRate, start, velocity);
      break;
    case 39:
      addClap(left, right, sampleRate, start, velocity);
      break;
    case 42:
    case 44:
      addHat(left, right, sampleRate, start, velocity, false);
      break;
    case 46:
      addHat(left, right, sampleRate, start, velocity, true);
      break;
    case 41:
    case 43:
    case 45:
    case 47:
    case 48:
    case 50:
      addTom(left, right, sampleRate, start, pitch, velocity);
      break;
    case 37:
      addRim(left, right, sampleRate, start, velocity);
      break;
    case 49:
    case 57:
      addCrash(left, right, sampleRate, start, velocity);
      break;
    case 51:
    case 59:
      addHat(left, right, sampleRate, start, velocity * 0.7, true);
      break;
    case 54:
      addTambourine(left, right, sampleRate, start, velocity);
      break;
    case 56:
      addCowbell(left, right, sampleRate, start, velocity);
      break;
    default:
      addSnare(left, right, sampleRate, start, velocity * 0.8);
  }
}

interface MelodicOptions {
  wave: OscillatorType;
  gain: number;
  pan: number;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  detune: number;
  cutoff: number;
  sub: boolean;
}

function addMelodicNote(
  left: Float32Array,
  right: Float32Array,
  sampleRate: number,
  start: number,
  duration: number,
  frequency: number,
  options: MelodicOptions,
): void {
  const startIndex = Math.floor(start * sampleRate);
  const totalDuration = duration + options.release;
  const samples = Math.ceil(totalDuration * sampleRate);
  const alpha = 1 - Math.exp((-2 * Math.PI * options.cutoff) / sampleRate);
  const detuneRatio = Math.pow(2, options.detune / 1200);
  let phaseA = 0;
  let phaseB = 0.27;
  let phaseSub = 0;
  let lowpass = 0;
  for (let index = 0; index < samples; index += 1) {
    const time = index / sampleRate;
    let envelope: number;
    if (time < options.attack) {
      envelope = time / Math.max(0.001, options.attack);
    } else if (time < options.attack + options.decay) {
      const progress = (time - options.attack) / Math.max(0.001, options.decay);
      envelope = 1 - (1 - options.sustain) * progress;
    } else if (time < duration) {
      envelope = options.sustain;
    } else {
      envelope = options.sustain * Math.max(0, 1 - (time - duration) / Math.max(0.01, options.release));
    }
    phaseA = (phaseA + frequency / sampleRate) % 1;
    phaseB = (phaseB + (frequency * detuneRatio) / sampleRate) % 1;
    phaseSub = (phaseSub + frequency / 2 / sampleRate) % 1;
    let sample = waveSample(phaseA, options.wave) * 0.5 + waveSample(phaseB, options.wave) * 0.5;
    if (options.sub) {
      sample += Math.sin(phaseSub * Math.PI * 2) * 0.42;
    }
    lowpass += (sample - lowpass) * alpha;
    addStereo(left, right, startIndex + index, lowpass * envelope * options.gain, options.pan);
  }
}

export function createLoopBuffer(ctx: BaseAudioContext, loop: LoopDefinition, bpm: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const totalSteps = loop.bars * 16;
  const stepDuration = 60 / Math.max(30, bpm) / 4;
  const duration = totalSteps * stepDuration;
  const length = Math.max(1, Math.ceil(duration * sampleRate));
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  if (loop.kind === 'drums' || loop.kind === 'perc') {
    const events = parseDrumPattern(loop.pattern, totalSteps, loop.drumMap);
    for (const event of events) {
      const swingOffset = loop.swing && event.step % 2 === 1 ? loop.swing * stepDuration : 0;
      renderDrumHit(
        left,
        right,
        sampleRate,
        event.step * stepDuration + swingOffset,
        event.pitch,
        event.velocity,
      );
    }
  } else {
    const events = parsePattern(loop.pattern, totalSteps);
    events.forEach((event, eventIndex) => {
      const start = event.startStep * stepDuration;
      const noteDuration = event.steps * stepDuration * 0.94;
      if (loop.kind === 'chords' || loop.kind === 'pad') {
        const notes = parseChord(event.note);
        notes.forEach((midi, noteIndex) => {
          const pan = notes.length === 1 ? 0 : -0.38 + (noteIndex / Math.max(1, notes.length - 1)) * 0.76;
          const isPad = loop.kind === 'pad';
          addMelodicNote(left, right, sampleRate, start, noteDuration, midiToFrequency(midi), {
            wave: isPad ? 'sawtooth' : 'triangle',
            gain: isPad ? 0.14 : 0.2,
            pan,
            attack: isPad ? 0.52 : 0.018,
            decay: isPad ? 0.7 : 0.5,
            sustain: isPad ? 0.8 : 0.34,
            release: isPad ? 1.35 : 0.38,
            detune: isPad ? 14 : 8,
            cutoff: isPad ? 1450 : 2600,
            sub: false,
          });
        });
      } else if (loop.kind === 'bass') {
        addMelodicNote(left, right, sampleRate, start, noteDuration, midiToFrequency(noteToMidi(event.note)), {
          wave: 'sawtooth',
          gain: 0.38,
          pan: 0,
          attack: 0.006,
          decay: 0.18,
          sustain: 0.5,
          release: 0.12,
          detune: 3,
          cutoff: 760,
          sub: true,
        });
      } else {
        const midi = noteToMidi(event.note);
        const isFunk = loop.id === 'funk-pluck';
        addMelodicNote(left, right, sampleRate, start, noteDuration, midiToFrequency(midi), {
          wave: isFunk ? 'square' : 'triangle',
          gain: isFunk ? 0.27 : 0.34,
          pan: eventIndex % 2 === 0 ? -0.34 : 0.34,
          attack: 0.004,
          decay: isFunk ? 0.12 : 0.18,
          sustain: isFunk ? 0.06 : 0.12,
          release: 0.3,
          detune: 7,
          cutoff: isFunk ? 3600 : 5600,
          sub: false,
        });
      }
    });
  }

  let peak = 0;
  for (let index = 0; index < length; index += 1) {
    peak = Math.max(peak, Math.abs(left[index]), Math.abs(right[index]));
  }
  if (peak > 0.92) {
    const scale = 0.92 / peak;
    for (let index = 0; index < length; index += 1) {
      left[index] *= scale;
      right[index] *= scale;
    }
  }

  const fadeSamples = Math.min(Math.floor(sampleRate * 0.006), Math.floor(length / 2));
  for (let index = 0; index < fadeSamples; index += 1) {
    const fade = index / Math.max(1, fadeSamples);
    left[index] *= fade;
    right[index] *= fade;
    left[length - 1 - index] *= fade;
    right[length - 1 - index] *= fade;
  }

  return buffer;
}

export function loopDuration(loop: LoopDefinition, bpm: number): number {
  return (loop.bars * 4 * 60) / Math.max(30, bpm);
}
