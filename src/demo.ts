import { createMasterChain, createPlugin } from './audio/pluginDefs';
import { LOOP_BY_ID, loopDuration } from './audio/loops';
import { INSTRUMENT_PRESETS, uid } from './constants';
import { getBarDuration, getStepDuration } from './projectUtils';
import type { AudioClip, MidiClip, MidiNote, PluginInstance, PluginType, Project, Track } from './types';

function fx(type: PluginType, overrides: Record<string, number> = {}): PluginInstance {
  const plugin = createPlugin(type);
  plugin.params = { ...plugin.params, ...overrides };
  return plugin;
}

function loopClip(
  loopId: string,
  trackId: string,
  start: number,
  bpm: number,
  color: string,
  gain = 1,
): AudioClip {
  const loop = LOOP_BY_ID[loopId];
  return {
    id: uid('clip'),
    kind: 'audio',
    trackId,
    name: loop.name,
    start,
    duration: loopDuration(loop, bpm),
    offset: 0,
    bufferId: `loop_${loop.id}`,
    color,
    gain,
    fadeIn: 0.012,
    fadeOut: 0.012,
    loopId: loop.id,
    loopBars: loop.bars,
    sourceBpm: bpm,
  };
}

function makeTrack(
  name: string,
  type: Track['type'],
  color: string,
  overrides: Partial<Track> = {},
): Track {
  return {
    id: uid('track'),
    name,
    type,
    color,
    volume: 0.82,
    pan: 0,
    mute: false,
    solo: false,
    armed: false,
    plugins: [],
    clips: [],
    automation: [],
    ...overrides,
  };
}

export function createDemoProject(): Project {
  const bpm = 110;
  const bar = getBarDuration(bpm);
  const step = getStepDuration(bpm);
  const loopLength = bar * 4;

  const drums = makeTrack('Neon Drums', 'audio', '#8b5cf6', {
    volume: 0.9,
    plugins: [
      fx('eq', { low: 2.2, mid: -0.8, high: 1.5, midFreq: 2400 }),
      fx('compressor', { threshold: -16, ratio: 3.2, attack: 0.012, release: 0.16, makeup: 1.6 }),
    ],
  });
  drums.clips = [
    loopClip('neon-drums', drums.id, 0, bpm, '#8b5cf6', 0.92),
    loopClip('neon-drums', drums.id, loopLength / 2, bpm, '#8b5cf6', 0.92),
  ];

  const bass = makeTrack('Midnight Bass', 'audio', '#ec4899', {
    volume: 0.82,
    plugins: [
      fx('eq', { low: 3, mid: -1, high: -2.2, midFreq: 900 }),
      fx('compressor', { threshold: -18, ratio: 4, attack: 0.01, release: 0.15, makeup: 2 }),
    ],
  });
  bass.clips = [
    loopClip('midnight-bass', bass.id, 0, bpm, '#ec4899', 0.9),
    loopClip('midnight-bass', bass.id, loopLength / 2, bpm, '#ec4899', 0.9),
  ];

  const keys = makeTrack('Velvet Keys', 'audio', '#a855f7', {
    volume: 0.68,
    pan: -0.16,
    plugins: [
      fx('reverb', { mix: 0.24, decay: 2.5, preDelay: 0.02, tone: 6800 }),
      fx('chorus', { mix: 0.28, rate: 0.55, depth: 0.5, delay: 0.018 }),
    ],
  });
  keys.clips = [loopClip('velvet-keys', keys.id, 0, bpm, '#a855f7', 0.86)];

  const arp = makeTrack('Glass Arp', 'midi', '#06b6d4', {
    volume: 0.7,
    pan: 0.2,
    instrument: { ...INSTRUMENT_PRESETS['Glass Pluck'] },
    plugins: [
      fx('delay', { time: step * 3, feedback: 0.3, mix: 0.22, tone: 5200 }),
      fx('reverb', { mix: 0.17, decay: 2.1, preDelay: 0.015, tone: 7800 }),
    ],
  });
  const arpNotes: MidiNote[] = [];
  const arpPitches = [60, 63, 67, 70, 72, 70, 67, 63];
  for (let barIndex = 0; barIndex < 4; barIndex += 1) {
    for (let stepIndex = 0; stepIndex < 16; stepIndex += 1) {
      arpNotes.push({
        id: uid('note'),
        pitch: arpPitches[stepIndex % arpPitches.length],
        start: barIndex * bar + stepIndex * step,
        duration: step * 0.84,
        velocity: stepIndex % 4 === 0 ? 0.82 : 0.68,
      });
    }
  }
  const arpClip: MidiClip = {
    id: uid('clip'),
    kind: 'midi',
    trackId: arp.id,
    name: 'Glass Arp — 4 Bars',
    start: 0,
    duration: loopLength,
    notes: arpNotes,
    color: '#06b6d4',
  };
  arp.clips = [arpClip];

  const pad = makeTrack('Warm Pad', 'midi', '#3b82f6', {
    volume: 0.56,
    pan: 0.04,
    instrument: { ...INSTRUMENT_PRESETS['Warm Pad'] },
    plugins: [
      fx('chorus', { mix: 0.34, rate: 0.42, depth: 0.62, delay: 0.022 }),
      fx('reverb', { mix: 0.36, decay: 3.4, preDelay: 0.03, tone: 5600 }),
    ],
  });
  const chords = [
    [60, 63, 67],
    [56, 60, 63],
    [63, 67, 70],
    [58, 62, 65],
  ];
  const padNotes: MidiNote[] = [];
  chords.forEach((chord, barIndex) => {
    chord.forEach((pitch) => {
      padNotes.push({
        id: uid('note'),
        pitch,
        start: barIndex * bar,
        duration: bar * 0.98,
        velocity: 0.7,
      });
    });
  });
  const padClip: MidiClip = {
    id: uid('clip'),
    kind: 'midi',
    trackId: pad.id,
    name: 'Midnight Chords',
    start: 0,
    duration: loopLength,
    notes: padNotes,
    color: '#3b82f6',
  };
  pad.clips = [padClip];

  return {
    id: uid('project'),
    name: 'Neon Nights — Demo Session',
    bpm,
    timeSignature: [4, 4],
    key: 'C',
    scale: 'Minor',
    masterVolume: 0.65,
    masterPlugins: createMasterChain(),
    tracks: [drums, bass, keys, arp, pad],
    loopEnabled: false,
    loopStart: 0,
    loopEnd: loopLength,
    metronome: false,
    snap: '1/16',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}
