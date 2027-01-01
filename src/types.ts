export type TrackType = 'audio' | 'midi' | 'drum';
export type Waveform = 'sine' | 'triangle' | 'sawtooth' | 'square';
export type PluginType =
  | 'eq'
  | 'compressor'
  | 'reverb'
  | 'delay'
  | 'chorus'
  | 'distortion'
  | 'filter'
  | 'bitcrusher'
  | 'maximizer'
  | 'studioReverb'
  | 'deesser'
  | 'vocalEq'
  | 'vocalComp'
  | 'noiseGate'
  | 'parametricEq'
  | 'stereoWidth'
  | 'autotune'
  | 'digiComp'
  | 'fbkComp'
  | 'gtrSqueeze'
  | 'multiBandComp'
  | 'shaper'
  | 'dDelay'
  | 'filterEcho'
  | 'vocalVerb'
  | 'shimmer'
  | 'tapeSim'
  | 'deltaDriver'
  | 'valveScreamer'
  | 'distortionPlus'
  | 'buzzface'
  | 'fuzzScreamer'
  | 'houseOfMetal'
  | 'mousepro'
  | 'puffPie'
  | 'phaser'
  | 'vibeToo'
  | 'flanger'
  | 'tremolo'
  | 'autoPan'
  | 'ottawa'
  | 'gater'
  | 'harmonizer'
  | 'voiceCleaner';

export interface PluginInstance {
  id: string;
  type: PluginType;
  enabled: boolean;
  params: Record<string, number>;
}

export interface AutomationPoint {
  id: string;
  time: number;
  value: number;
}

export interface AudioClip {
  id: string;
  kind: 'audio';
  trackId: string;
  name: string;
  start: number;
  duration: number;
  offset: number;
  bufferId: string;
  color: string;
  gain: number;
  fadeIn: number;
  fadeOut: number;
  loopId?: string;
  loopBars?: number;
  sourceBpm?: number;
  waveform?: number[];
}

export interface MidiNote {
  id: string;
  pitch: number;
  start: number;
  duration: number;
  velocity: number;
}

export interface MidiClip {
  id: string;
  kind: 'midi';
  trackId: string;
  name: string;
  start: number;
  duration: number;
  notes: MidiNote[];
  color: string;
}

export type Clip = AudioClip | MidiClip;

export interface InstrumentSettings {
  preset: string;
  waveform: Waveform;
  attack: number;
  decay: number;
  sustain: number;
  release: number;
  cutoff: number;
  resonance: number;
  octave: number;
  detune: number;
}

export interface Track {
  id: string;
  name: string;
  type: TrackType;
  color: string;
  volume: number;
  pan: number;
  mute: boolean;
  solo: boolean;
  armed: boolean;
  plugins: PluginInstance[];
  clips: Clip[];
  instrument?: InstrumentSettings;
  automation: AutomationPoint[];
}

export interface Project {
  id: string;
  name: string;
  bpm: number;
  timeSignature: [number, number];
  key: string;
  scale: string;
  masterVolume: number;
  masterPlugins: PluginInstance[];
  tracks: Track[];
  loopEnabled: boolean;
  loopStart: number;
  loopEnd: number;
  metronome: boolean;
  snap: SnapValue;
  createdAt: number;
  updatedAt: number;
}

export type SnapValue = 'off' | 'bar' | '1/4' | '1/8' | '1/16';

export interface LoopDefinition {
  id: string;
  name: string;
  pack: string;
  genre: string;
  kind: 'drums' | 'bass' | 'chords' | 'arp' | 'pad' | 'perc';
  bars: number;
  color: string;
  bpm: number;
  description: string;
  pattern: string;
  drumMap?: number[];
  swing?: number;
  root?: number;
  scale?: number[];
  steps?: number;
}

export interface PluginParamDefinition {
  key: string;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  defaultValue: number;
  options?: { value: number; label: string }[];
}

export interface PluginDefinition {
  type: PluginType;
  name: string;
  shortName: string;
  category: 'EQ' | 'Dynamics' | 'Space' | 'Modulation' | 'Color' | 'Master' | 'Vocal';
  description: string;
  accent: string;
  params: PluginParamDefinition[];
}

export interface AudioBufferSnapshot {
  id: string;
  sampleRate: number;
  length: number;
  numberOfChannels: number;
  channels: Float32Array[];
}

export interface SavedProjectSummary {
  id: string;
  name: string;
  bpm: number;
  tracks: number;
  updatedAt: number;
}
