import { DELAY_DIVISIONS, NOTE_NAMES, SCALES, uid } from '../constants';
import type { PluginDefinition, PluginInstance, PluginParamDefinition, PluginType } from '../types';

// Shared control set for the analogue-style drive/amp pedals (Delta Driver,
// Valve Screamer, Buzzface, House of Metal, ...). `tight` is only offered when
// the underlying flavour actually high-passes the input.
function drivePedalParams(options: {
  drive: number;
  tone: number;
  tight?: number;
  bias?: number;
}): PluginParamDefinition[] {
  const params: PluginParamDefinition[] = [
    { key: 'drive', label: 'Drive', min: 1, max: 30, step: 0.1, unit: 'x', defaultValue: options.drive },
    { key: 'tone', label: 'Tone', min: 800, max: 14000, step: 50, unit: 'Hz', defaultValue: options.tone },
    { key: 'mid', label: 'Mid', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 0 },
    { key: 'presence', label: 'Presence', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 0 },
  ];
  if (options.tight !== undefined) {
    params.push({ key: 'tight', label: 'Tight', min: 30, max: 600, step: 5, unit: 'Hz', defaultValue: options.tight });
  }
  if (options.bias !== undefined) {
    params.push({ key: 'bias', label: 'Bias', min: 0, max: 0.6, step: 0.01, unit: '%', defaultValue: options.bias });
  }
  params.push({ key: 'level', label: 'Level', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 0 });
  params.push({ key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 });
  return params;
}

export const PLUGIN_DEFINITIONS: Record<PluginType, PluginDefinition> = {
  eq: {
    type: 'eq',
    name: 'EQ3-M',
    shortName: 'EQ3M',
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
    name: 'BL1176',
    shortName: '1176',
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
    name: 'Space Maker',
    shortName: 'SPACE',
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
    name: 'Ping Pong Delay',
    shortName: 'PING',
    category: 'Space',
    description: 'Tempo-synced stereo ping-pong echo with independent left/right note divisions, feedback, cutoff and spread.',
    accent: '#22d3ee',
    params: [
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.24 },
      { key: 'leftDelay', label: 'Left Delay', min: 0, max: DELAY_DIVISIONS.length - 1, step: 1, unit: '', defaultValue: 2, options: DELAY_DIVISIONS.map(({ value, label }) => ({ value, label })) },
      { key: 'rightDelay', label: 'Right Delay', min: 0, max: DELAY_DIVISIONS.length - 1, step: 1, unit: '', defaultValue: 2, options: DELAY_DIVISIONS.map(({ value, label }) => ({ value, label })) },
      { key: 'feedback', label: 'Feedback', min: 0, max: 0.92, step: 0.01, unit: '%', defaultValue: 0.34 },
      { key: 'cutoff', label: 'Cutoff', min: 400, max: 16000, step: 50, unit: 'Hz', defaultValue: 6000 },
      { key: 'spread', label: 'Spread', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 },
    ],
  },
  chorus: {
    type: 'chorus',
    name: 'Chorus Ensemble',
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
    name: 'BL Driver',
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
    name: 'Multi Filter',
    shortName: 'MFLTR',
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
    name: 'Bit Bandit',
    shortName: 'BIT',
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
    name: 'Clean Limiter',
    shortName: 'LIMIT',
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
    name: 'DeEsser',
    shortName: 'DSER',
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
    name: 'Visual EQ',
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
    name: 'TecLab BA-2A',
    shortName: 'BA-2A',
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
    type: 'noiseGate', name: 'Noise Gate', shortName: 'GATE', category: 'Dynamics',
    description: 'Smooth downward expansion to reduce room noise between phrases.', accent: '#14b8a6',
    params: [
      { key: 'threshold', label: 'Threshold', min: -80, max: -10, step: 1, unit: 'dB', defaultValue: -48 },
      { key: 'range', label: 'Range', min: 0, max: 80, step: 1, unit: 'dB', defaultValue: 30 },
      { key: 'attack', label: 'Attack', min: 0.001, max: 0.1, step: 0.001, unit: 's', defaultValue: 0.005 },
      { key: 'release', label: 'Release', min: 0.02, max: 1, step: 0.01, unit: 's', defaultValue: 0.2 },
    ],
  },
  parametricEq: {
    type: 'parametricEq', name: 'Graphic EQ', shortName: 'GEQ', category: 'EQ',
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
    type: 'stereoWidth', name: 'Dimension B', shortName: 'DIM-B', category: 'Space',
    description: 'Mid-side stereo width control; check your mix in mono.', accent: '#22d3ee',
    params: [
      { key: 'width', label: 'Width', min: 0, max: 2, step: 0.01, unit: '%', defaultValue: 1 },
      { key: 'output', label: 'Output', min: -12, max: 6, step: 0.5, unit: 'dB', defaultValue: 0 },
    ],
  },
  autotune: {
    type: 'autotune',
    name: 'AutoPitch',
    shortName: 'PITCH',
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
  /* ------------------------------------------------ Dynamics (expanded) */
  digiComp: {
    type: 'digiComp', name: 'Digi Comp', shortName: 'DIGI', category: 'Dynamics',
    description: 'Transparent digital compressor with a fast, modern response and dry/wet blend.',
    accent: '#38bdf8',
    params: [
      { key: 'threshold', label: 'Threshold', min: -60, max: 0, step: 1, unit: 'dB', defaultValue: -20 },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.1, unit: ':1', defaultValue: 6 },
      { key: 'attack', label: 'Attack', min: 0.0005, max: 0.2, step: 0.0005, unit: 's', defaultValue: 0.003 },
      { key: 'release', label: 'Release', min: 0.02, max: 1.2, step: 0.01, unit: 's', defaultValue: 0.12 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 },
    ],
  },
  fbkComp: {
    type: 'fbkComp', name: 'FBK Compressor', shortName: 'FBK', category: 'Dynamics',
    description: 'Feedback-style bus compressor with a soft knee and smooth glue.',
    accent: '#0ea5e9',
    params: [
      { key: 'threshold', label: 'Threshold', min: -60, max: 0, step: 1, unit: 'dB', defaultValue: -22 },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.1, unit: ':1', defaultValue: 4 },
      { key: 'attack', label: 'Attack', min: 0.005, max: 0.3, step: 0.001, unit: 's', defaultValue: 0.03 },
      { key: 'release', label: 'Release', min: 0.05, max: 1.5, step: 0.01, unit: 's', defaultValue: 0.35 },
      { key: 'makeup', label: 'Makeup', min: 0, max: 18, step: 0.5, unit: 'dB', defaultValue: 3 },
    ],
  },
  gtrSqueeze: {
    type: 'gtrSqueeze', name: 'GTR Squeeze', shortName: 'SQUZ', category: 'Dynamics',
    description: 'Fast guitar-style squeeze that evens out picking dynamics and adds sustain.',
    accent: '#2dd4bf',
    params: [
      { key: 'threshold', label: 'Threshold', min: -60, max: 0, step: 1, unit: 'dB', defaultValue: -24 },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.1, unit: ':1', defaultValue: 8 },
      { key: 'attack', label: 'Attack', min: 0.0005, max: 0.05, step: 0.0005, unit: 's', defaultValue: 0.002 },
      { key: 'release', label: 'Release', min: 0.02, max: 0.6, step: 0.005, unit: 's', defaultValue: 0.09 },
      { key: 'tone', label: 'Tone', min: 1500, max: 14000, step: 50, unit: 'Hz', defaultValue: 6200 },
    ],
  },
  multiBandComp: {
    type: 'multiBandComp', name: 'Multi-Band Comp', shortName: 'MBC', category: 'Dynamics',
    description: 'Three-band compressor for independent low, mid and high dynamic control.',
    accent: '#06b6d4',
    params: [
      { key: 'lowThreshold', label: 'Low Thresh', min: -60, max: 0, step: 1, unit: 'dB', defaultValue: -20 },
      { key: 'midThreshold', label: 'Mid Thresh', min: -60, max: 0, step: 1, unit: 'dB', defaultValue: -22 },
      { key: 'highThreshold', label: 'High Thresh', min: -60, max: 0, step: 1, unit: 'dB', defaultValue: -24 },
      { key: 'ratio', label: 'Ratio', min: 1, max: 20, step: 0.1, unit: ':1', defaultValue: 3 },
      { key: 'attack', label: 'Attack', min: 0.001, max: 0.2, step: 0.001, unit: 's', defaultValue: 0.008 },
      { key: 'release', label: 'Release', min: 0.02, max: 1, step: 0.01, unit: 's', defaultValue: 0.2 },
    ],
  },
  shaper: {
    type: 'shaper', name: 'Shaper', shortName: 'SHP', category: 'Dynamics',
    description: 'Asymmetric waveshaper that adds harmonic edge and density.',
    accent: '#f472b6',
    params: [
      { key: 'drive', label: 'Drive', min: 1, max: 30, step: 0.1, unit: 'x', defaultValue: 4 },
      { key: 'bias', label: 'Bias', min: 0, max: 0.6, step: 0.01, unit: '%', defaultValue: 0.25 },
      { key: 'tone', label: 'Tone', min: 800, max: 14000, step: 50, unit: 'Hz', defaultValue: 6800 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.6 },
    ],
  },
  /* --------------------------------------------------------- Space & Time */
  dDelay: {
    type: 'dDelay', name: 'D-Delay', shortName: 'D-DLY', category: 'Space',
    description: 'Stereo digital delay with feedback, width and tone shaping.',
    accent: '#22d3ee',
    params: [
      { key: 'time', label: 'Time', min: 0.02, max: 1.5, step: 0.005, unit: 's', defaultValue: 0.32 },
      { key: 'feedback', label: 'Feedback', min: 0, max: 0.92, step: 0.01, unit: '%', defaultValue: 0.34 },
      { key: 'width', label: 'Width', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.35 },
      { key: 'tone', label: 'Tone', min: 800, max: 14000, step: 50, unit: 'Hz', defaultValue: 5200 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.24 },
    ],
  },
  filterEcho: {
    type: 'filterEcho', name: 'Filter Echo', shortName: 'F-ECHO', category: 'Space',
    description: 'Resonant band-pass delay for dub-style filtered echoes.',
    accent: '#0ea5e9',
    params: [
      { key: 'time', label: 'Time', min: 0.02, max: 1.5, step: 0.005, unit: 's', defaultValue: 0.3 },
      { key: 'feedback', label: 'Feedback', min: 0, max: 0.9, step: 0.01, unit: '%', defaultValue: 0.5 },
      { key: 'freq', label: 'Freq', min: 120, max: 9000, step: 10, unit: 'Hz', defaultValue: 1100 },
      { key: 'resonance', label: 'Resonance', min: 0.3, max: 18, step: 0.1, unit: 'Q', defaultValue: 3.2 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.28 },
    ],
  },
  vocalVerb: {
    type: 'vocalVerb', name: 'Vocal Verb', shortName: 'V-VERB', category: 'Vocal',
    description: 'Vocal-tuned convolution reverb with pre-delay, tone and air.',
    accent: '#ec4899',
    params: [
      { key: 'decay', label: 'Decay', min: 0.4, max: 8, step: 0.05, unit: 's', defaultValue: 2.4 },
      { key: 'preDelay', label: 'Pre-delay', min: 0, max: 0.4, step: 0.005, unit: 's', defaultValue: 0.025 },
      { key: 'tone', label: 'Tone', min: 800, max: 16000, step: 50, unit: 'Hz', defaultValue: 7800 },
      { key: 'air', label: 'Air', min: -12, max: 12, step: 0.5, unit: 'dB', defaultValue: 3 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.26 },
    ],
  },
  shimmer: {
    type: 'shimmer', name: 'Shimmer', shortName: 'SHIM', category: 'Space',
    description: 'Octave-up regenerating reverb for ethereal, cinematic ambient tails.',
    accent: '#a855f7',
    params: [
      { key: 'decay', label: 'Decay', min: 1, max: 10, step: 0.05, unit: 's', defaultValue: 4.2 },
      { key: 'shimmer', label: 'Shimmer', min: 0, max: 0.7, step: 0.01, unit: '%', defaultValue: 0.35 },
      { key: 'tone', label: 'Tone', min: 800, max: 16000, step: 50, unit: 'Hz', defaultValue: 8800 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.32 },
    ],
  },
  /* --------------------------------------------- Distortion & saturation */
  tapeSim: {
    type: 'tapeSim', name: 'Tape Simulator', shortName: 'TAPE', category: 'Color',
    description: 'Warm tape saturation with wow, flutter and gentle hiss.',
    accent: '#f59e0b',
    params: [
      { key: 'drive', label: 'Drive', min: 1, max: 20, step: 0.1, unit: 'x', defaultValue: 4 },
      { key: 'tone', label: 'Tone', min: 1800, max: 18000, step: 50, unit: 'Hz', defaultValue: 11000 },
      { key: 'wow', label: 'Wow', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.4 },
      { key: 'flutter', label: 'Flutter', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.3 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.85 },
    ],
  },
  deltaDriver: {
    type: 'deltaDriver', name: 'Delta Driver', shortName: 'DELTA', category: 'Color',
    description: 'Transparent overdrive with a mid-focused pre-shape for edge-of-breakup drive.',
    accent: '#fb7185',
    params: drivePedalParams({ drive: 3.2, tone: 7200 }),
  },
  valveScreamer: {
    type: 'valveScreamer', name: 'Valve Screamer', shortName: 'VALVE', category: 'Color',
    description: 'Tube-style screamer with an asymmetric clip and midrange push.',
    accent: '#22c55e',
    params: drivePedalParams({ drive: 6, tone: 6400, bias: 0.09 }),
  },
  distortionPlus: {
    type: 'distortionPlus', name: 'Distortion Plus', shortName: 'DIST+', category: 'Color',
    description: 'Classic hard-clipping distortion with a tight low end.',
    accent: '#f97316',
    params: drivePedalParams({ drive: 9, tone: 5200, tight: 90 }),
  },
  buzzface: {
    type: 'buzzface', name: 'Buzzface', shortName: 'BUZZ', category: 'Color',
    description: 'Fat, biting fuzz with a strong asymmetric bias.',
    accent: '#eab308',
    params: drivePedalParams({ drive: 13, tone: 4200, tight: 120, bias: 0.32 }),
  },
  fuzzScreamer: {
    type: 'fuzzScreamer', name: 'Fuzz Screamer', shortName: 'FUZZ', category: 'Color',
    description: 'Aggressive fuzz with a screaming upper-mid presence.',
    accent: '#ef4444',
    params: drivePedalParams({ drive: 15, tone: 5000, bias: 0.2 }),
  },
  houseOfMetal: {
    type: 'houseOfMetal', name: 'House of Metal', shortName: 'METAL', category: 'Color',
    description: 'High-gain metal distortion with a scooped, tight and brutal voice.',
    accent: '#64748b',
    params: drivePedalParams({ drive: 21, tone: 6200, tight: 150 }),
  },
  mousepro: {
    type: 'mousepro', name: 'Mousepro', shortName: 'MOUSE', category: 'Color',
    description: 'Smooth germanium-style distortion with a creamy top end.',
    accent: '#fbbf24',
    params: drivePedalParams({ drive: 17, tone: 3800, bias: 0.36 }),
  },
  puffPie: {
    type: 'puffPie', name: 'Puff Pie', shortName: 'PUFF', category: 'Color',
    description: 'Spitting octave-fuzz with a folded, synth-like wave.',
    accent: '#d946ef',
    params: drivePedalParams({ drive: 11, tone: 5000, tight: 200 }),
  },
  /* ------------------------------------------------ Modulation & creative */
  phaser: {
    type: 'phaser', name: 'Phaser', shortName: 'PHSR', category: 'Modulation',
    description: 'Six-stage all-pass phaser with feedback for swooshing sweeps.',
    accent: '#a78bfa',
    params: [
      { key: 'rate', label: 'Rate', min: 0.02, max: 8, step: 0.01, unit: 'Hz', defaultValue: 0.35 },
      { key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.5 },
      { key: 'feedback', label: 'Feedback', min: -0.7, max: 0.7, step: 0.01, unit: '%', defaultValue: 0.35 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.5 },
    ],
  },
  vibeToo: {
    type: 'vibeToo', name: 'VibeToo', shortName: 'VIBE', category: 'Modulation',
    description: 'Vibrato/chorus rotary-style modulation for vintage movement.',
    accent: '#c084fc',
    params: [
      { key: 'rate', label: 'Rate', min: 0.05, max: 8, step: 0.01, unit: 'Hz', defaultValue: 1.6 },
      { key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.5 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.6 },
    ],
  },
  flanger: {
    type: 'flanger', name: 'Flanger', shortName: 'FLNG', category: 'Modulation',
    description: 'Stereo through-zero flanger with feedback for jet-plane sweeps.',
    accent: '#8b5cf6',
    params: [
      { key: 'rate', label: 'Rate', min: 0.02, max: 6, step: 0.01, unit: 'Hz', defaultValue: 0.28 },
      { key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.6 },
      { key: 'feedback', label: 'Feedback', min: -0.85, max: 0.85, step: 0.01, unit: '%', defaultValue: 0.42 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.5 },
    ],
  },
  tremolo: {
    type: 'tremolo', name: 'Tremolo', shortName: 'TRM', category: 'Modulation',
    description: 'Amplitude modulation with stereo spread and three LFO shapes.',
    accent: '#7dd3fc',
    params: [
      { key: 'rate', label: 'Rate', min: 0.05, max: 20, step: 0.05, unit: 'Hz', defaultValue: 5 },
      { key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.7 },
      { key: 'stereo', label: 'Stereo', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.8 },
      {
        key: 'shape', label: 'Shape', min: 0, max: 2, step: 1, unit: '', defaultValue: 0,
        options: [{ value: 0, label: 'Sine' }, { value: 1, label: 'Triangle' }, { value: 2, label: 'Square' }],
      },
    ],
  },
  autoPan: {
    type: 'autoPan', name: 'Auto-Pan', shortName: 'A-PAN', category: 'Modulation',
    description: 'Rhythmic left/right panning for animated stereo width.',
    accent: '#60a5fa',
    params: [
      { key: 'rate', label: 'Rate', min: 0.02, max: 10, step: 0.01, unit: 'Hz', defaultValue: 0.8 },
      { key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.85 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 },
    ],
  },
  ottawa: {
    type: 'ottawa', name: 'Ottawa', shortName: 'AWAH', category: 'Modulation',
    description: 'Envelope-following auto-wah with sensitivity, sweep range and drive.',
    accent: '#fb923c',
    params: [
      { key: 'sensitivity', label: 'Sensitivity', min: 0.1, max: 12, step: 0.1, unit: 'x', defaultValue: 2.5 },
      { key: 'low', label: 'Low', min: 80, max: 2500, step: 10, unit: 'Hz', defaultValue: 320 },
      { key: 'high', label: 'High', min: 180, max: 8000, step: 10, unit: 'Hz', defaultValue: 2600 },
      { key: 'resonance', label: 'Resonance', min: 0.5, max: 20, step: 0.1, unit: 'Q', defaultValue: 5 },
      { key: 'drive', label: 'Drive', min: 0.2, max: 20, step: 0.1, unit: 'x', defaultValue: 1.6 },
      { key: 'tone', label: 'Tone', min: 800, max: 16000, step: 50, unit: 'Hz', defaultValue: 8000 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.9 },
    ],
  },
  gater: {
    type: 'gater', name: 'Gater', shortName: 'GATER', category: 'Modulation',
    description: 'Rhythmic trance gate that chops audio into a stutter pattern.',
    accent: '#22d3ee',
    params: [
      { key: 'rate', label: 'Rate', min: 0.2, max: 24, step: 0.1, unit: 'Hz', defaultValue: 8 },
      { key: 'depth', label: 'Depth', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.9 },
      {
        key: 'shape', label: 'Shape', min: 0, max: 2, step: 1, unit: '', defaultValue: 0,
        options: [{ value: 0, label: 'Square' }, { value: 1, label: 'Triangle' }, { value: 2, label: 'Saw' }],
      },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 1 },
    ],
  },
  /* ------------------------------------------------------- Dedicated vocal */
  harmonizer: {
    type: 'harmonizer', name: 'Harmonizer', shortName: 'HARM', category: 'Vocal',
    description: 'Adds a chromatic harmony voice a set interval above or below the take.',
    accent: '#f472b6',
    params: [
      { key: 'interval', label: 'Interval', min: -12, max: 12, step: 1, unit: 'st', defaultValue: 4 },
      { key: 'tone', label: 'Tone', min: 1200, max: 16000, step: 50, unit: 'Hz', defaultValue: 9500 },
      { key: 'mix', label: 'Mix', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.4 },
    ],
  },
  voiceCleaner: {
    type: 'voiceCleaner', name: 'Voice Cleaner', shortName: 'VOXCL', category: 'Vocal',
    description: 'One-knob vocal cleanup: rumble cut, de-harsh, hiss tame and gentle level.',
    accent: '#34d399',
    params: [
      { key: 'reduce', label: 'Cleanup', min: 0, max: 1, step: 0.01, unit: '%', defaultValue: 0.5 },
      { key: 'hpf', label: 'Low Cut', min: 20, max: 400, step: 5, unit: 'Hz', defaultValue: 110 },
      { key: 'compress', label: 'Level', min: 0, max: 12, step: 0.5, unit: 'dB', defaultValue: 2 },
      { key: 'air', label: 'Air', min: -6, max: 9, step: 0.5, unit: 'dB', defaultValue: 2.5 },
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
