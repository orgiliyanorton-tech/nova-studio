import { NOTE_NAMES, SCALES, uid } from '../constants';
import type { PluginDefinition, PluginInstance, PluginType } from '../types';

export const PLUGIN_DEFINITIONS: Record<PluginType, PluginDefinition> = {
  eq: {
    type: 'eq',
    name: 'Aurora EQ',
    shortName: 'EQ',
    category: 'EQ',
    description: 'Three-band musical tone shaper with a sweepable mid band.',
    accent: '#8b5cf6',
    params: [
      { key: 'low', label: 'Low', min: -18, max: 18, step: 0.1, unit: 'dB', defaultValue: 0 },
      { key: 'mid', label: 'Mid', min: -18, max: 18, step: 0.1, unit: 'dB', defaultValue: 0 },
      { key: 'high', label: 'High', min: -18, max: 18, step: 0.1, unit: 'dB', defaultValue: 0 },
      { key: 'midFreq', label: 'Mid Freq', min: 180, max: 6000, step: 10, unit: 'Hz', defaultValue: 1200 },
    ],
  },
  compressor: {
    type: 'compressor',
    name: 'Glue Compressor',
    shortName: 'COMP',
    category: 'Dynamics',
    description: 'Smooth bus compressor for cohesive, controlled dynamics.',
    accent: '#06b6d4',
    params: [
      { key: 'threshold', label: 'Threshold', min: -60, max: 0, step: 1, unit: 'dB', defaultValue: -18 },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.1, unit: ':1', defaultValue: 4 },
      { key: 'attack', label: 'Attack', min: 0.001, max: 0.2, step: 0.001, unit: 's', defaultValue: 0.012 },
      { key: 'release', label: 'Release', min: 0.02, max: 1.2, step: 0.01, unit: 's', defaultValue: 0.18 },
      { key: 'makeup', label: 'Makeup', min: 0, max: 18, step: 0.1, unit: 'dB', defaultValue: 2 },
    ],
  },
  reverb: {
    type: 'reverb',
    name: 'Velvet Reverb',
    shortName: 'VERB',
    category: 'Space',
    description: 'Lush stereo convolution space with adjustable decay and tone.',
    accent: '#ec4899',
    params: [
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.26 },
      { key: 'decay', label: 'Decay', min: 0.3, max: 6, step: 0.05, unit: 's', defaultValue: 2.2 },
      { key: 'preDelay', label: 'Pre-delay', min: 0, max: 0.18, step: 0.005, unit: 's', defaultValue: 0.018 },
      { key: 'tone', label: 'Tone', min: 900, max: 14000, step: 50, unit: 'Hz', defaultValue: 7200 },
    ],
  },
  delay: {
    type: 'delay',
    name: 'Echo Lab',
    shortName: 'DLY',
    category: 'Space',
    description: 'Tempo-friendly echo with feedback, tone shaping and wet/dry control.',
    accent: '#22d3ee',
    params: [
      { key: 'time', label: 'Time', min: 0.02, max: 1.2, step: 0.005, unit: 's', defaultValue: 0.28 },
      { key: 'feedback', label: 'Feedback', min: 0, max: 0.9, step: 0.01, unit: '%', defaultValue: 0.34 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.24 },
      { key: 'tone', label: 'Tone', min: 800, max: 14000, step: 50, unit: 'Hz', defaultValue: 4800 },
    ],
  },
  chorus: {
    type: 'chorus',
    name: 'Wide Chorus',
    shortName: 'CHRS',
    category: 'Modulation',
    description: 'Lush modulated doubling for width, movement and shimmer.',
    accent: '#a78bfa',
    params: [
      { key: 'rate', label: 'Rate', min: 0.05, max: 8, step: 0.01, unit: 'Hz', defaultValue: 0.7 },
      { key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.55 },
      { key: 'delay', label: 'Delay', min: 0.005, max: 0.05, step: 0.001, unit: 's', defaultValue: 0.018 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.36 },
    ],
  },
  distortion: {
    type: 'distortion',
    name: 'Heat Saturation',
    shortName: 'DRIVE',
    category: 'Color',
    description: 'Analog-inspired tanh saturation with tone control and parallel blend.',
    accent: '#f97316',
    params: [
      { key: 'drive', label: 'Drive', min: 1, max: 30, step: 0.1, unit: 'x', defaultValue: 6 },
      { key: 'tone', label: 'Tone', min: 800, max: 14000, step: 50, unit: 'Hz', defaultValue: 5600 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.5 },
    ],
  },
  filter: {
    type: 'filter',
    name: 'Ladder Filter',
    shortName: 'FLTR',
    category: 'Color',
    description: 'Resonant low-pass filter for sweeps, automation and tone sculpting.',
    accent: '#f59e0b',
    params: [
      { key: 'cutoff', label: 'Cutoff', min: 80, max: 18000, step: 10, unit: 'Hz', defaultValue: 4200 },
      { key: 'resonance', label: 'Resonance', min: 0.1, max: 20, step: 0.1, unit: 'Q', defaultValue: 2.4 },
    ],
  },
  bitcrusher: {
    type: 'bitcrusher',
    name: 'Lo-Fi Crusher',
    shortName: 'CRUSH',
    category: 'Color',
    description: 'Bit-depth reduction and sample-rate crush with tone filtering for lo-fi grit and texture.',
    accent: '#eab308',
    params: [
      { key: 'bits', label: 'Bits', min: 2, max: 16, step: 1, unit: 'bit', defaultValue: 9 },
      { key: 'rate', label: 'Rate', min: 1000, max: 48000, step: 100, unit: 'Hz', defaultValue: 12000 },
      { key: 'tone', label: 'Tone', min: 800, max: 14000, step: 50, unit: 'Hz', defaultValue: 6200 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.55 },
    ],
  },
  maximizer: {
    type: 'maximizer',
    name: 'NOVA Maximizer',
    shortName: 'MAX',
    category: 'Master',
    description: 'Compression and makeup gain followed by a stereo-linked sample peak limiter.',
    accent: '#22c55e',
    params: [
      { key: 'threshold', label: 'Threshold', min: -30, max: 0, step: 0.5, unit: 'dB', defaultValue: -12 },
      { key: 'ceiling', label: 'Ceiling', min: -6, max: 0, step: 0.1, unit: 'dB', defaultValue: -0.8 },
      { key: 'release', label: 'Release', min: 0.02, max: 0.5, step: 0.01, unit: 's', defaultValue: 0.12 },
      { key: 'makeup', label: 'Makeup', min: 0, max: 12, step: 0.1, unit: 'dB', defaultValue: 3 },
    ],
  },
  studioReverb: {
    type: 'studioReverb',
    name: 'Studio Reverb',
    shortName: 'STUDIO',
    category: 'Space',
    description: 'Convolution studio reverb with plate, hall, room and chamber spaces.',
    accent: '#ec4899',
    params: [
      {
        key: 'space',
        label: 'Space',
        min: 0,
        max: 3,
        step: 1,
        unit: '',
        defaultValue: 1,
        options: [
          { value: 0, label: 'Plate' },
          { value: 1, label: 'Hall' },
          { value: 2, label: 'Room' },
          { value: 3, label: 'Chamber' },
        ],
      },
      { key: 'decay', label: 'Decay', min: 0.4, max: 8, step: 0.05, unit: 's', defaultValue: 2.6 },
      { key: 'preDelay', label: 'Pre-delay', min: 0, max: 0.2, step: 0.005, unit: 's', defaultValue: 0.02 },
      { key: 'width', label: 'Width', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.8 },
      { key: 'tone', label: 'Tone', min: 800, max: 16000, step: 50, unit: 'Hz', defaultValue: 9000 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.28 },
    ],
  },
  deesser: {
    type: 'deesser',
    name: 'Sibilance Guard',
    shortName: 'DE-ESS',
    category: 'Vocal',
    description: 'Split-band de-esser that tames harsh vocal sibilance with zero latency.',
    accent: '#22d3ee',
    params: [
      { key: 'freq', label: 'Freq', min: 3000, max: 10000, step: 50, unit: 'Hz', defaultValue: 6000 },
      { key: 'threshold', label: 'Threshold', min: -50, max: 0, step: 1, unit: 'dB', defaultValue: -24 },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.5, unit: ':1', defaultValue: 6 },
      { key: 'attack', label: 'Attack', min: 0.0005, max: 0.02, step: 0.0005, unit: 's', defaultValue: 0.002 },
      { key: 'release', label: 'Release', min: 0.01, max: 0.3, step: 0.005, unit: 's', defaultValue: 0.06 },
    ],
  },
  vocalEq: {
    type: 'vocalEq',
    name: 'Vocal EQ',
    shortName: 'V-EQ',
    category: 'Vocal',
    description: 'Purpose-built vocal tone shaper: low cut, body, mud, presence and air.',
    accent: '#a78bfa',
    params: [
      { key: 'hpf', label: 'Low Cut', min: 20, max: 300, step: 5, unit: 'Hz', defaultValue: 90 },
      { key: 'body', label: 'Body', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 0 },
      { key: 'mud', label: 'Mud', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 0 },
      { key: 'presence', label: 'Presence', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 0 },
      { key: 'air', label: 'Air', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 0 },
    ],
  },
  vocalComp: {
    type: 'vocalComp',
    name: 'Vocal Compressor',
    shortName: 'V-COMP',
    category: 'Vocal',
    description: 'Vocal compressor with parallel blend to keep performances natural and upfront.',
    accent: '#06b6d4',
    params: [
      { key: 'threshold', label: 'Threshold', min: -50, max: 0, step: 1, unit: 'dB', defaultValue: -22 },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.5, unit: ':1', defaultValue: 4 },
      { key: 'attack', label: 'Attack', min: 0.001, max: 0.1, step: 0.001, unit: 's', defaultValue: 0.01 },
      { key: 'release', label: 'Release', min: 0.03, max: 1, step: 0.01, unit: 's', defaultValue: 0.12 },
      { key: 'makeup', label: 'Makeup', min: 0, max: 18, step: 0.5, unit: 'dB', defaultValue: 3 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 },
    ],
  },
  noiseGate: {
    type: 'noiseGate', name: 'NOVA Vocal Gate', shortName: 'GATE', category: 'Dynamics',
    description: 'Smooth downward expansion to reduce room noise between phrases.', accent: '#14b8a6',
    params: [
      { key: 'threshold', label: 'Threshold', min: -80, max: -10, step: 1, unit: 'dB', defaultValue: -48 },
      { key: 'range', label: 'Range', min: 0, max: 80, step: 1, unit: 'dB', defaultValue: 30 },
      { key: 'attack', label: 'Attack', min: 0.001, max: 0.1, step: 0.001, unit: 's', defaultValue: 0.005 },
      { key: 'release', label: 'Release', min: 0.02, max: 1, step: 0.01, unit: 's', defaultValue: 0.2 },
    ],
  },
  parametricEq: {
    type: 'parametricEq', name: 'Precision EQ', shortName: 'P-EQ', category: 'EQ',
    description: 'Low and high shelves with two adjustable bell bands.', accent: '#a78bfa',
    params: [
      { key: 'low', label: 'Low', min: -18, max: 18, step: 0.5, unit: 'dB', defaultValue: 0 },
      { key: 'mid1Freq', label: 'Mid 1 Freq', min: 80, max: 4000, step: 10, unit: 'Hz', defaultValue: 350 },
      { key: 'mid1Gain', label: 'Mid 1 Gain', min: -18, max: 18, step: 0.5, unit: 'dB', defaultValue: 0 },
      { key: 'mid1Q', label: 'Mid 1 Q', min: 0.2, max: 8, step: 0.1, unit: 'Q', defaultValue: 1 },
      { key: 'mid2Freq', label: 'Mid 2 Freq', min: 500, max: 12000, step: 50, unit: 'Hz', defaultValue: 3500 },
      { key: 'mid2Gain', label: 'Mid 2 Gain', min: -18, max: 18, step: 0.5, unit: 'dB', defaultValue: 0 },
      { key: 'mid2Q', label: 'Mid 2 Q', min: 0.2, max: 8, step: 0.1, unit: 'Q', defaultValue: 1 },
      { key: 'high', label: 'High', min: -18, max: 18, step: 0.5, unit: 'dB', defaultValue: 0 },
    ],
  },
  stereoWidth: {
    type: 'stereoWidth', name: 'Stereo Imager', shortName: 'WIDTH', category: 'Space',
    description: 'Mid-side stereo width control; check your mix in mono.', accent: '#22d3ee',
    params: [
      { key: 'width', label: 'Width', min: 0, max: 2, step: 0.01, unit: '%', defaultValue: 1 },
      { key: 'output', label: 'Output', min: -12, max: 6, step: 0.5, unit: 'dB', defaultValue: 0 },
    ],
  },
  autotune: {
    type: 'autotune',
    name: 'NOVA Autotune',
    shortName: 'TUNE',
    category: 'Vocal',
    description: 'Real-time vocal pitch correction with adjustable formant preservation.',
    accent: '#f43f5e',
    params: [
      {
        key: 'key',
        label: 'Key',
        min: 0,
        max: 11,
        step: 1,
        unit: '',
        defaultValue: 0,
        options: NOTE_NAMES.map((name, index) => ({ value: index, label: name })),
      },
      {
        key: 'scale',
        label: 'Scale',
        min: 0,
        max: 6,
        step: 1,
        unit: '',
        defaultValue: 0,
        options: Object.keys(SCALES).map((name, index) => ({ value: index, label: name })),
      },
      { key: 'strength', label: 'Strength', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 },
      { key: 'retune', label: 'Retune', min: 0, max: 200, step: 1, unit: 'ms', defaultValue: 20 },
      { key: 'humanize', label: 'Humanize', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0 },
      { key: 'stability', label: 'Stability', min: 0, max: 50, step: 1, unit: 'ct', defaultValue: 10 },
      { key: 'sensitivity', label: 'Sensitivity', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.5 },
      { key: 'formant', label: 'Formant', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0 },
      { key: 'transpose', label: 'Transpose', min: -12, max: 12, step: 1, unit: 'st', defaultValue: 0 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 },
    ],
  },
};

export const PLUGIN_LIST = Object.values(PLUGIN_DEFINITIONS);

export function createPlugin(type: PluginType): PluginInstance {
  const definition = PLUGIN_DEFINITIONS[type];
  return {
    id: uid('fx'),
    type,
    enabled: true,
    params: Object.fromEntries(definition.params.map((param) => [param.key, param.defaultValue])),
  };
}

export function createMasterChain(): PluginInstance[] {
  return [createPlugin('eq'), createPlugin('compressor'), createPlugin('maximizer')];
}

export function formatParamValue(value: number, unit: string): string {
  if (unit === '%') {
    return `${Math.round(value * 100)}%`;
  }
  if (unit === 'Hz' && value >= 1000) {
    return `${(value / 1000).toFixed(value >= 10000 ? 1 : 2)} kHz`;
  }
  if (unit === 's' && value < 0.1) {
    return `${Math.round(value * 1000)} ms`;
  }
  if (unit === 'dB') {
    return `${value > 0 ? '+' : ''}${value.toFixed(1)} dB`;
  }
  if (unit === ':1') {
    return `${value.toFixed(1)}:1`;
  }
  if (unit === 'x') {
    return `${value.toFixed(1)}×`;
  }
  if (unit === 'ms') {
    return `${Math.round(value)} ms`;
  }
  if (unit === 'st') {
    return `${value > 0 ? '+' : ''}${Math.round(value)} st`;
  }
  if (unit === '') {
    return `${Math.round(value)}`;
  }
  if (unit === 'bit' || unit === 'Q') {
    return `${value.toFixed(unit === 'bit' ? 0 : 1)} ${unit}`;
  }
  return `${value.toFixed(2)} ${unit}`;
}
