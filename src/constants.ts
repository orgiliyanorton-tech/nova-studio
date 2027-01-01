import type { InstrumentSettings, PluginType, Waveform } from './types';

export const TRACK_COLORS = [
  '#8b5cf6',
  '#ec4899',
  '#06b6d4',
  '#22c55e',
  '#f59e0b',
  '#f43f5e',
  '#3b82f6',
  '#a3e635',
  '#e879f9',
  '#14b8a6',
];

export const CLIP_COLORS = [
  '#7c3aed',
  '#db2777',
  '#0891b2',
  '#16a34a',
  '#d97706',
  '#e11d48',
  '#2563eb',
  '#65a30d',
  '#c026d3',
  '#0d9488',
];

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALES: Record<string, number[]> = {
  Minor: [0, 2, 3, 5, 7, 8, 10],
  Major: [0, 2, 4, 5, 7, 9, 11],
  Dorian: [0, 2, 3, 5, 7, 9, 10],
  Phrygian: [0, 1, 3, 5, 7, 8, 10],
  Lydian: [0, 2, 4, 6, 7, 9, 11],
  Mixolydian: [0, 2, 4, 5, 7, 9, 10],
  Pentatonic: [0, 2, 4, 7, 9],
};

export const KEYS = NOTE_NAMES;

export const DRUM_MAP: Record<number, { name: string; short: string; color: string }> = {
  36: { name: 'Kick', short: 'KCK', color: '#f97316' },
  37: { name: 'Rimshot', short: 'RIM', color: '#eab308' },
  38: { name: 'Snare', short: 'SNR', color: '#f43f5e' },
  39: { name: 'Clap', short: 'CLP', color: '#ec4899' },
  40: { name: 'Snare 2', short: 'SN2', color: '#fb7185' },
  41: { name: 'Low Tom', short: 'LTM', color: '#a855f7' },
  42: { name: 'Closed Hat', short: 'CHH', color: '#22d3ee' },
  43: { name: 'High Tom', short: 'HTM', color: '#c084fc' },
  44: { name: 'Pedal Hat', short: 'PHH', color: '#67e8f9' },
  45: { name: 'Mid Tom', short: 'MTM', color: '#8b5cf6' },
  46: { name: 'Open Hat', short: 'OHH', color: '#06b6d4' },
  47: { name: 'Mid Tom 2', short: 'MT2', color: '#818cf8' },
  48: { name: 'High Tom 2', short: 'HT2', color: '#a78bfa' },
  49: { name: 'Crash', short: 'CRS', color: '#facc15' },
  50: { name: 'High Tom 3', short: 'HT3', color: '#c4b5fd' },
  51: { name: 'Ride', short: 'RID', color: '#fde047' },
  52: { name: 'China', short: 'CHN', color: '#fbbf24' },
  53: { name: 'Ride Bell', short: 'RBL', color: '#fef08a' },
  54: { name: 'Tambourine', short: 'TMB', color: '#2dd4bf' },
  55: { name: 'Splash', short: 'SPL', color: '#fcd34d' },
  56: { name: 'Cowbell', short: 'COW', color: '#fb923c' },
  57: { name: 'Crash 2', short: 'CR2', color: '#fde68a' },
  59: { name: 'Ride 2', short: 'RD2', color: '#fef3c7' },
};

export const DRUM_LANES = [36, 38, 39, 42, 46, 41, 43, 49];

export const INSTRUMENT_PRESETS: Record<string, InstrumentSettings> = {
  'Neon Keys': {
    preset: 'Neon Keys',
    waveform: 'sawtooth',
    attack: 0.008,
    decay: 0.18,
    sustain: 0.55,
    release: 0.35,
    cutoff: 3200,
    resonance: 3.5,
    octave: 0,
    detune: 7,
  },
  'Warm Pad': {
    preset: 'Warm Pad',
    waveform: 'sawtooth',
    attack: 0.55,
    decay: 0.8,
    sustain: 0.78,
    release: 1.6,
    cutoff: 1450,
    resonance: 1.2,
    octave: 0,
    detune: 11,
  },
  'Acid Bass': {
    preset: 'Acid Bass',
    waveform: 'sawtooth',
    attack: 0.005,
    decay: 0.16,
    sustain: 0.28,
    release: 0.12,
    cutoff: 720,
    resonance: 11,
    octave: -1,
    detune: 2,
  },
  'Glass Pluck': {
    preset: 'Glass Pluck',
    waveform: 'triangle',
    attack: 0.004,
    decay: 0.22,
    sustain: 0.08,
    release: 0.55,
    cutoff: 6200,
    resonance: 2.2,
    octave: 0,
    detune: 4,
  },
  'Analog Lead': {
    preset: 'Analog Lead',
    waveform: 'square',
    attack: 0.012,
    decay: 0.2,
    sustain: 0.65,
    release: 0.24,
    cutoff: 4100,
    resonance: 5.5,
    octave: 0,
    detune: 9,
  },
  'Velvet Strings': {
    preset: 'Velvet Strings',
    waveform: 'sawtooth',
    attack: 0.32,
    decay: 0.5,
    sustain: 0.85,
    release: 1.1,
    cutoff: 2300,
    resonance: 1.4,
    octave: 0,
    detune: 14,
  },
  'Sub Pulse': {
    preset: 'Sub Pulse',
    waveform: 'sine',
    attack: 0.01,
    decay: 0.22,
    sustain: 0.7,
    release: 0.18,
    cutoff: 600,
    resonance: 1,
    octave: -1,
    detune: 0,
  },
};

export const WAVEFORMS: Waveform[] = ['sine', 'triangle', 'sawtooth', 'square'];

export const MASTER_PRESETS: Record<
  string,
  { description: string; plugins: PluginType[]; masterVolume: number }
> = {
  Clean: {
    description: 'Transparent glue and gentle loudness for everyday mixes.',
    plugins: ['eq', 'compressor', 'maximizer'],
    masterVolume: 0.88,
  },
  Streaming: {
    description: 'Balanced, competitive loudness tuned for streaming platforms.',
    plugins: ['eq', 'compressor', 'maximizer'],
    masterVolume: 0.94,
  },
  Club: {
    description: 'Punchy low end, forward mids and controlled peaks for big systems.',
    plugins: ['eq', 'compressor', 'maximizer'],
    masterVolume: 0.98,
  },
  Warm: {
    description: 'Soft saturation and rounded highs for an analog-inspired finish.',
    plugins: ['eq', 'distortion', 'compressor', 'maximizer'],
    masterVolume: 0.9,
  },
  'Vocal Pop': {
    description: 'Presence-forward master tuned for vocal-led pop mixes.',
    plugins: ['eq', 'compressor', 'maximizer'],
    masterVolume: 0.93,
  },
  'Vocal Warm': {
    description: 'Warm, analog-flavored master that keeps vocals intimate.',
    plugins: ['eq', 'distortion', 'compressor', 'maximizer'],
    masterVolume: 0.9,
  },
  'Tape Glow': {
    description: 'Tape-style saturation, banded control and a clean ceiling for a warm, glued finish.',
    plugins: ['eq', 'tapeSim', 'multiBandComp', 'maximizer'],
    masterVolume: 0.92,
  },
  'Loud & Clean': {
    description: 'Modern loud master with banded dynamics and a transparent limiter for streaming.',
    plugins: ['eq', 'multiBandComp', 'compressor', 'maximizer'],
    masterVolume: 0.97,
  },
};

export interface VocalChainStep {
  type: PluginType;
  params?: Record<string, number>;
}

export const VOCAL_CHAINS: Record<string, { description: string; plugins: VocalChainStep[] }> = {
  'Studio Vocals': {
    description: 'Polished modern studio vocal: clean tone, gentle tuning, lush hall and subtle echo.',
    plugins: [
      { type: 'vocalEq', params: { hpf: 90, body: 1, mud: -2, presence: 3, air: 2.5 } },
      { type: 'deesser', params: { freq: 6500, threshold: -26, ratio: 6 } },
      { type: 'vocalComp', params: { threshold: -24, ratio: 3.5, attack: 0.012, release: 0.14, makeup: 3, mix: 0.9 } },
      { type: 'autotune', params: { strength: 0.85, retune: 28, mix: 1 } },
      { type: 'studioReverb', params: { space: 1, decay: 2.8, preDelay: 0.025, width: 0.85, tone: 9000, mix: 0.22 } },
      { type: 'delay', params: { time: 0.34, feedback: 0.28, mix: 0.14, tone: 4200 } },
    ],
  },
  'Punchy Rap': {
    description: 'Upfront, hard-tuned trap vocal with tight compression and a short plate.',
    plugins: [
      { type: 'vocalEq', params: { hpf: 105, body: 0, mud: -2.5, presence: 2.5, air: 1.5 } },
      { type: 'deesser', params: { freq: 7000, threshold: -24, ratio: 8 } },
      { type: 'vocalComp', params: { threshold: -26, ratio: 5, attack: 0.004, release: 0.1, makeup: 4, mix: 1 } },
      { type: 'autotune', params: { strength: 1, retune: 4, mix: 1 } },
      { type: 'studioReverb', params: { space: 0, decay: 1.4, preDelay: 0.01, width: 0.7, tone: 10500, mix: 0.16 } },
      { type: 'delay', params: { time: 0.28, feedback: 0.22, mix: 0.16, tone: 5200 } },
    ],
  },
  'R&B Vocals': {
    description: 'Warm, emotional ballad vocal with natural tuning and a long hall.',
    plugins: [
      { type: 'vocalEq', params: { hpf: 80, body: 2, mud: -1.5, presence: 2, air: 3 } },
      { type: 'deesser', params: { freq: 6000, threshold: -28, ratio: 5 } },
      { type: 'vocalComp', params: { threshold: -22, ratio: 3, attack: 0.02, release: 0.2, makeup: 2.5, mix: 0.85 } },
      { type: 'autotune', params: { strength: 0.6, retune: 45, mix: 1 } },
      { type: 'studioReverb', params: { space: 1, decay: 3.8, preDelay: 0.035, width: 0.9, tone: 8000, mix: 0.3 } },
      { type: 'delay', params: { time: 0.42, feedback: 0.3, mix: 0.18, tone: 3800 } },
    ],
  },
  'Crispy Lead Vocals': {
    description: 'Bright, present lead vocal with crisp air, tight low end and a modern plate.',
    plugins: [
      { type: 'vocalEq', params: { hpf: 95, body: -1, mud: -3, presence: 4, air: 3.5 } },
      { type: 'deesser', params: { freq: 6800, threshold: -27, ratio: 7 } },
      { type: 'vocalComp', params: { threshold: -23, ratio: 3.5, attack: 0.008, release: 0.12, makeup: 3.5, mix: 0.95 } },
      { type: 'autotune', params: { strength: 0.5, retune: 55, mix: 1 } },
      { type: 'studioReverb', params: { space: 0, decay: 1.8, preDelay: 0.014, width: 0.8, tone: 11000, mix: 0.18 } },
      { type: 'delay', params: { time: 0.32, feedback: 0.26, mix: 0.15, tone: 5600 } },
    ],
  },
  'Distorted Rock Vocal': {
    description: 'Aggressive rock vocal: driven midrange bite, firm control and a wide room.',
    plugins: [
      { type: 'vocalEq', params: { hpf: 110, body: 1.5, mud: -2, presence: 4.5, air: 1.5 } },
      { type: 'deesser', params: { freq: 6200, threshold: -24, ratio: 6 } },
      { type: 'distortion', params: { drive: 4.5, tone: 6400, mix: 0.34 } },
      { type: 'vocalComp', params: { threshold: -26, ratio: 4.5, attack: 0.006, release: 0.12, makeup: 3.5, mix: 1 } },
      { type: 'studioReverb', params: { space: 1, decay: 2.4, preDelay: 0.02, width: 0.85, tone: 8200, mix: 0.24 } },
      { type: 'delay', params: { time: 0.36, feedback: 0.3, mix: 0.18, tone: 4200 } },
    ],
  },
  'Voice Cleaner': {
    description: 'Clean, natural spoken-word chain: noise control, presence and a subtle room.',
    plugins: [
      { type: 'vocalEq', params: { hpf: 100, body: 0, mud: -3, presence: 2, air: 1 } },
      { type: 'deesser', params: { freq: 6000, threshold: -26, ratio: 6 } },
      { type: 'vocalComp', params: { threshold: -22, ratio: 4, attack: 0.008, release: 0.16, makeup: 3, mix: 1 } },
      { type: 'studioReverb', params: { space: 2, decay: 0.7, preDelay: 0.008, width: 0.5, tone: 8000, mix: 0.1 } },
    ],
  },
  'Hard Tune': {
    description: 'Instant robotic AutoPitch effect with fast retune and a bright plate.',
    plugins: [
      { type: 'vocalEq', params: { hpf: 95, body: 0, mud: -2, presence: 3, air: 2 } },
      { type: 'deesser', params: { freq: 6500, threshold: -25, ratio: 6 } },
      { type: 'vocalComp', params: { threshold: -24, ratio: 4, attack: 0.006, release: 0.1, makeup: 3, mix: 1 } },
      { type: 'autotune', params: { strength: 1, retune: 0, mix: 1 } },
      { type: 'studioReverb', params: { space: 0, decay: 1.8, preDelay: 0.012, width: 0.75, tone: 10000, mix: 0.18 } },
      { type: 'delay', params: { time: 0.3, feedback: 0.25, mix: 0.2, tone: 5000 } },
    ],
  },
  'Harmony Stack': {
    description: 'Clean lead with a stacked harmony voice and ethereal octave-up shimmer tails.',
    plugins: [
      { type: 'voiceCleaner', params: { reduce: 0.5, hpf: 100, compress: 2, air: 2.5, mix: 1 } },
      { type: 'vocalEq', params: { hpf: 90, body: 1, mud: -2, presence: 3, air: 3 } },
      { type: 'deesser', params: { freq: 6500, threshold: -26, ratio: 6 } },
      { type: 'vocalComp', params: { threshold: -24, ratio: 3.5, attack: 0.012, release: 0.14, makeup: 3, mix: 0.95 } },
      { type: 'autotune', params: { strength: 0.8, retune: 30, mix: 1 } },
      { type: 'harmonizer', params: { interval: 4, tone: 9500, mix: 0.35 } },
      { type: 'shimmer', params: { decay: 4.5, shimmer: 0.35, tone: 9000, mix: 0.22 } },
    ],
  },
  'Broadcast Voice': {
    description: 'Clean, upfront spoken-word chain with noise cleanup, tight control and a touch of room.',
    plugins: [
      { type: 'voiceCleaner', params: { reduce: 0.7, hpf: 120, compress: 3, air: 1.5, mix: 1 } },
      { type: 'vocalEq', params: { hpf: 100, body: 1, mud: -3, presence: 3, air: 1 } },
      { type: 'noiseGate', params: { threshold: -50, range: 26, attack: 0.004, release: 0.18 } },
      { type: 'fbkComp', params: { threshold: -24, ratio: 3.5, attack: 0.02, release: 0.25, makeup: 3 } },
      { type: 'deesser', params: { freq: 6000, threshold: -27, ratio: 6 } },
      { type: 'vocalVerb', params: { decay: 1.1, preDelay: 0.01, tone: 8500, air: 3, mix: 0.12 } },
    ],
  },
  'Ambient Pop': {
    description: 'Dreamy, wide vocal with lush hall, octave shimmer and a long stereo echo.',
    plugins: [
      { type: 'voiceCleaner', params: { reduce: 0.45, hpf: 95, compress: 2, air: 3, mix: 1 } },
      { type: 'vocalEq', params: { hpf: 85, body: 1.5, mud: -1.5, presence: 2.5, air: 4 } },
      { type: 'vocalComp', params: { threshold: -23, ratio: 3, attack: 0.018, release: 0.2, makeup: 2.5, mix: 0.9 } },
      { type: 'autotune', params: { strength: 0.7, retune: 35, mix: 1 } },
      { type: 'vocalVerb', params: { decay: 3.6, preDelay: 0.03, tone: 8200, air: 4, mix: 0.28 } },
      { type: 'shimmer', params: { decay: 4, shimmer: 0.3, tone: 9200, mix: 0.18 } },
      { type: 'dDelay', params: { time: 0.46, feedback: 0.34, width: 0.6, tone: 4600, mix: 0.16 } },
    ],
  },
};

export const MIDI_NOTE_NAMES = Array.from({ length: 128 }, (_, index) => {
  const name = NOTE_NAMES[index % 12];
  const octave = Math.floor(index / 12) - 1;
  return `${name}${octave}`;
});

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function gainToDb(gain: number): number {
  return 20 * Math.log10(Math.max(gain, 0.0001));
}

export function formatTime(seconds: number): string {
  const safe = Math.max(0, seconds);
  const minutes = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const hundredths = Math.floor((safe % 1) * 100);
  return `${minutes}:${secs.toString().padStart(2, '0')}.${hundredths.toString().padStart(2, '0')}`;
}

export function formatBars(seconds: number, bpm: number, beatsPerBar = 4): string {
  const beats = (seconds * bpm) / 60;
  const bar = Math.floor(beats / beatsPerBar) + 1;
  const beat = Math.floor(beats % beatsPerBar) + 1;
  const sixteenth = Math.floor((beats % 1) * 4) + 1;
  return `${bar}.${beat}.${sixteenth}`;
}

// Tempo-synced note divisions used by the Ping Pong Delay. `beats` is measured
// in quarter notes, so 1/4 = 1 beat and 1/1 = 4 beats.
export const DELAY_DIVISIONS: { value: number; label: string; beats: number }[] = [
  { value: 0, label: '1/1', beats: 4 },
  { value: 1, label: '1/2', beats: 2 },
  { value: 2, label: '1/4', beats: 1 },
  { value: 3, label: '1/8', beats: 0.5 },
  { value: 4, label: '1/16', beats: 0.25 },
  { value: 5, label: '1/2.', beats: 3 },
  { value: 6, label: '1/4.', beats: 1.5 },
  { value: 7, label: '1/8.', beats: 0.75 },
  { value: 8, label: '1/4T', beats: 2 / 3 },
  { value: 9, label: '1/8T', beats: 1 / 3 },
  { value: 10, label: '1/16T', beats: 1 / 6 },
];

export function delayDivisionSeconds(index: number, bpm: number): number {
  const division = DELAY_DIVISIONS[Math.round(index)] ?? DELAY_DIVISIONS[2];
  return (60 / Math.max(30, bpm)) * division.beats;
}

export function nearestDelayDivision(seconds: number, bpm: number): number {
  const beat = 60 / Math.max(30, bpm);
  let best = 0;
  let bestDistance = Infinity;
  for (const division of DELAY_DIVISIONS) {
    const distance = Math.abs(division.beats * beat - seconds);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = division.value;
    }
  }
  return best;
}
