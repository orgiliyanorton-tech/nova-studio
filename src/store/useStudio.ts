import { create } from 'zustand';
import { engine } from '../audio/engine';
import { createLoopBuffer, LOOP_BY_ID, loopDuration } from '../audio/loops';
import { createMasterChain, createPlugin } from '../audio/pluginDefs';
import { renderProjectToBuffer } from '../audio/render';
import {
  deleteProject,
  deserializeProject,
  listProjects,
  loadProject,
  saveProject,
  serializeProject,
} from '../audio/storage';
import { computeWaveform } from '../audio/waveform';
import { reduceBackgroundNoise } from '../audio/noiseReduction';
import type { VocalAnalysis } from '../audio/vocalAnalysis';
import { downloadBlob, encodeWav, type WavFormat } from '../audio/wav';
import { analyseMix } from '../audio/loudness';
import { INSTRUMENT_PRESETS, MASTER_PRESETS, NOTE_NAMES, SCALES, VOCAL_CHAINS, clamp, uid } from '../constants';
import { createDemoProject } from '../demo';
import {
  clipColor,
  createEmptyMidiClip,
  defaultInstrument,
  getBarDuration,
  getPlaybackEnd,
  getProjectDuration,
  getStepDuration,
  snapTime,
  trackColor,
} from '../projectUtils';
import type {
  AudioClip,
  AutomationPoint,
  Clip,
  InstrumentSettings,
  MidiClip,
  MidiNote,
  PluginInstance,
  PluginType,
  Project,
  SavedProjectSummary,
  SnapValue,
  Track,
  TrackType,
} from '../types';

export type BottomTab = 'tracks' | 'mixer' | 'piano' | 'fx' | 'master' | 'automation' | 'beat';
export type LeftTab = 'loops' | 'instruments' | 'files' | 'projects';
export type ModalType = 'export' | 'projects' | 'shortcuts' | null;

const defaultBottomTab = (): BottomTab =>
  typeof window !== 'undefined' && window.matchMedia('(max-width: 960px)').matches ? 'tracks' : 'mixer';

interface StudioState {
  project: Project;
  selectedTrackId: string | null;
  selectedClipId: string | null;
  selectedNoteId: string | null;
  playhead: number;
  isPlaying: boolean;
  isRecording: boolean;
  recordingTrackId: string | null;
  recordingStartPosition: number | null;
  zoom: number;
  trackControlsCollapsed: boolean;
  bottomTab: BottomTab;
  leftTab: LeftTab;
  sidebarOpen: boolean;
  libraryPack: string;
  librarySearch: string;
  previewLoopId: string | null;
  toast: string | null;
  history: Project[];
  future: Project[];
  savedProjects: SavedProjectSummary[];
  dirty: boolean;
  lastSavedAt: number | null;
  exporting: boolean;
  modal: ModalType;
  initialized: boolean;

  init: () => Promise<void>;
  newProject: () => void;
  loadDemo: () => void;
  refreshSavedProjects: () => Promise<void>;
  saveCurrentProject: () => Promise<void>;
  loadSavedProject: (id: string) => Promise<void>;
  deleteSavedProject: (id: string) => Promise<void>;
  importProjectFile: (file: File) => Promise<void>;
  exportProjectFile: () => void;
  setProjectName: (name: string) => void;
  setBpm: (bpm: number) => void;
  setKey: (key: string) => void;
  setScale: (scale: string) => void;
  setSnap: (snap: SnapValue) => void;
  toggleLoop: () => void;
  setLoopRange: (start: number, end: number) => void;
  toggleMetronome: () => void;
  setMasterVolume: (volume: number) => void;
  setPlayhead: (time: number) => void;
  play: () => Promise<void>;
  pause: () => void;
  stop: () => void;
  toggleRecord: () => Promise<void>;
  undo: () => void;
  redo: () => void;
  setBottomTab: (tab: BottomTab) => void;
  setLeftTab: (tab: LeftTab) => void;
  setSidebarOpen: (open: boolean) => void;
  toggleSidebar: () => void;
  setLibraryPack: (pack: string) => void;
  setLibrarySearch: (search: string) => void;
  setZoom: (zoom: number) => void;
  toggleTrackControls: () => void;
  setModal: (modal: ModalType) => void;
  setPreviewLoopId: (id: string | null) => void;
  setSelectedNoteId: (id: string | null) => void;
  showToast: (message: string) => void;

  addAudioTrack: () => string;
  addMidiTrack: (presetName?: string) => string;
  addDrumTrack: () => string;
  removeTrack: (trackId: string) => void;
  duplicateTrack: (trackId: string) => void;
  selectTrack: (trackId: string) => void;
  updateTrack: (trackId: string, patch: Partial<Track>) => void;
  toggleMute: (trackId: string) => void;
  toggleSolo: (trackId: string) => void;
  toggleArm: (trackId: string) => void;
  setTrackVolume: (trackId: string, volume: number) => void;
  setTrackPan: (trackId: string, pan: number) => void;
  renameTrack: (trackId: string, name: string) => void;
  setTrackInstrument: (trackId: string, presetName: string) => void;
  updateInstrument: (trackId: string, patch: Partial<InstrumentSettings>) => void;

  addLoopClip: (loopId: string, trackId?: string) => void;
  addLoopToNewTrack: (loopId: string) => void;
  importAudioFiles: (files: File[]) => Promise<void>;
  selectClip: (clipId: string | null) => void;
  updateClip: (clipId: string, patch: Partial<Clip>) => void;
  moveClip: (clipId: string, targetTrackId: string, newStart: number) => void;
  resizeClip: (clipId: string, duration: number) => void;
  trimClipStart: (clipId: string, start: number) => void;
  splitAudioClip: (clipId: string, time: number) => void;
  silenceAudioRange: (clipId: string, start: number, end: number) => void;
  deleteClip: (clipId: string) => void;
  duplicateClip: (clipId: string) => void;
  setClipGain: (clipId: string, gain: number) => void;
  setClipFade: (clipId: string, fadeIn: number, fadeOut: number) => void;
  reduceTrackNoise: (trackId: string) => Promise<void>;

  addNote: (clipId: string, pitch: number, start: number, duration: number, velocity?: number) => void;
  updateNote: (clipId: string, noteId: string, patch: Partial<MidiNote>) => void;
  removeNote: (clipId: string, noteId: string) => void;
  toggleDrumStep: (clipId: string, pitch: number, step: number) => void;
  quantizeClip: (clipId: string) => void;
  clearClipNotes: (clipId: string) => void;

  addPlugin: (target: 'track' | 'master', type: PluginType, trackId?: string) => void;
  removePlugin: (target: 'track' | 'master', pluginId: string, trackId?: string) => void;
  togglePlugin: (target: 'track' | 'master', pluginId: string, trackId?: string) => void;
  updatePluginParam: (
    target: 'track' | 'master',
    pluginId: string,
    key: string,
    value: number,
    trackId?: string,
  ) => void;
  movePlugin: (target: 'track' | 'master', pluginId: string, direction: -1 | 1, trackId?: string) => void;
  reorderPlugin: (target: 'track' | 'master', fromIndex: number, toIndex: number, trackId?: string) => void;
  applyMasterPreset: (presetName: string) => void;
  applyVocalChain: (chainName: string, trackId?: string) => void;
  applyDetectedTuning: (trackId: string, key: string, scale: string) => void;
  applySuggestedVocalMix: (trackId: string, key: string, scale: string, analysis: VocalAnalysis) => void;
  autoMix: () => void;

  addAutomationPoint: (trackId: string, time: number, value: number) => void;
  updateAutomationPoint: (trackId: string, pointId: string, patch: Partial<AutomationPoint>) => void;
  removeAutomationPoint: (trackId: string, pointId: string) => void;
  clearAutomation: (trackId: string) => void;

  exportWav: (format: WavFormat) => Promise<void>;
  exportStems: (format: WavFormat) => Promise<void>;
}

let toastTimer: number | null = null;
let autosaveTimer: number | null = null;
let autosaving = false;

function makeTrack(
  name: string,
  type: TrackType,
  color: string,
  overrides: Partial<Track> = {},
): Track {
  return {
    id: uid('track'),
    name,
    type,
    color,
    volume: type === 'drum' ? 0.9 : 0.8,
    pan: 0,
    mute: false,
    solo: false,
    armed: false,
    plugins: [],
    clips: [],
    instrument: type === 'midi' ? defaultInstrument() : undefined,
    automation: [],
    ...overrides,
  };
}

function mapTrack(project: Project, trackId: string, updater: (track: Track) => Track): Project {
  return {
    ...project,
    tracks: project.tracks.map((track) => (track.id === trackId ? updater(track) : track)),
  };
}

function mapClip(project: Project, clipId: string, updater: (clip: Clip) => Clip): Project {
  return {
    ...project,
    tracks: project.tracks.map((track) => {
      const index = track.clips.findIndex((clip) => clip.id === clipId);
      if (index < 0) {
        return track;
      }
      const clips = [...track.clips];
      clips[index] = updater(clips[index]);
      return { ...track, clips };
    }),
  };
}

function findClip(project: Project, clipId: string): { track: Track; clip: Clip } | null {
  for (const track of project.tracks) {
    const clip = track.clips.find((item) => item.id === clipId);
    if (clip) {
      return { track, clip };
    }
  }
  return null;
}

function cloneClip(clip: Clip, newTrackId?: string, newStart?: number): Clip {
  if (clip.kind === 'audio') {
    return {
      ...clip,
      id: uid('clip'),
      trackId: newTrackId ?? clip.trackId,
      start: newStart ?? clip.start,
    };
  }
  return {
    ...clip,
    id: uid('clip'),
    trackId: newTrackId ?? clip.trackId,
    start: newStart ?? clip.start,
    notes: clip.notes.map((note) => ({ ...note, id: uid('note') })),
  };
}

function refreshLoopClips(project: Project): Project {
  const ctx = engine.ensureContext();
  const cache = new Map<string, AudioBuffer>();
  const tracks = project.tracks.map((track) => ({
    ...track,
    clips: track.clips.map((clip) => {
      if (clip.kind !== 'audio' || !clip.loopId) {
        return clip;
      }
      const loop = LOOP_BY_ID[clip.loopId];
      if (!loop) {
        return clip;
      }
      let buffer = cache.get(loop.id);
      if (!buffer) {
        buffer = createLoopBuffer(ctx, loop, project.bpm);
        cache.set(loop.id, buffer);
        engine.setBuffer(`loop_${loop.id}`, buffer);
      }
      return {
        ...clip,
        bufferId: `loop_${loop.id}`,
        duration: loopDuration(loop, project.bpm),
        sourceBpm: project.bpm,
        waveform: computeWaveform(buffer),
      };
    }),
  }));
  return { ...project, tracks };
}

function buildStarterMidiClip(trackId: string, presetName: string, bpm: number, start: number, color: string): MidiClip {
  const bar = getBarDuration(bpm);
  const step = getStepDuration(bpm);
  const duration = bar * 4;
  const notes: MidiNote[] = [];
  const lower = presetName.toLowerCase();
  if (lower.includes('bass') || lower.includes('sub')) {
    const pattern = [36, 36, 39, 36, 36, 43, 41, 39];
    for (let barIndex = 0; barIndex < 4; barIndex += 1) {
      pattern.forEach((pitch, index) => {
        notes.push({
          id: uid('note'),
          pitch,
          start: barIndex * bar + index * 2 * step,
          duration: step * 1.75,
          velocity: 0.82,
        });
      });
    }
  } else if (lower.includes('pad') || lower.includes('string') || lower.includes('keys')) {
    const chords = [
      [60, 63, 67],
      [56, 60, 63],
      [63, 67, 70],
      [58, 62, 65],
    ];
    chords.forEach((chord, barIndex) => {
      chord.forEach((pitch) => {
        notes.push({
          id: uid('note'),
          pitch,
          start: barIndex * bar,
          duration: bar * 0.96,
          velocity: 0.72,
        });
      });
    });
  } else {
    const pattern = [60, 63, 67, 70, 72, 70, 67, 63];
    for (let barIndex = 0; barIndex < 4; barIndex += 1) {
      for (let stepIndex = 0; stepIndex < 16; stepIndex += 1) {
        notes.push({
          id: uid('note'),
          pitch: pattern[stepIndex % pattern.length],
          start: barIndex * bar + stepIndex * step,
          duration: step * 0.84,
          velocity: stepIndex % 4 === 0 ? 0.82 : 0.68,
        });
      }
    }
  }
  return {
    id: uid('clip'),
    kind: 'midi',
    trackId,
    name: `${presetName} Region`,
    start,
    duration,
    notes,
    color,
  };
}

function buildStarterDrumClip(trackId: string, bpm: number, start: number, color: string): MidiClip {
  const bar = getBarDuration(bpm);
  const step = getStepDuration(bpm);
  const notes: MidiNote[] = [];
  for (let barIndex = 0; barIndex < 2; barIndex += 1) {
    const base = barIndex * bar;
    for (let stepIndex = 0; stepIndex < 16; stepIndex += 1) {
      const add = (pitch: number, velocity = 0.88) => {
        notes.push({
          id: uid('note'),
          pitch,
          start: base + stepIndex * step,
          duration: step * 0.9,
          velocity,
        });
      };
      if (stepIndex === 0 || stepIndex === 8) add(36, 0.96);
      if (stepIndex === 4 || stepIndex === 12) add(38, 0.9);
      if (stepIndex % 2 === 0) add(42, 0.68);
      if (stepIndex === 14) add(46, 0.72);
    }
  }
  return {
    id: uid('clip'),
    kind: 'midi',
    trackId,
    name: 'Beat Lab Region',
    start,
    duration: bar * 2,
    notes,
    color,
  };
}

export function buildMasterPreset(presetName: string): { plugins: PluginInstance[]; masterVolume: number } {
  const preset = MASTER_PRESETS[presetName] ?? MASTER_PRESETS.Streaming;
  const make = (type: PluginType, overrides: Record<string, number> = {}) => {
    const plugin = createPlugin(type);
    plugin.params = { ...plugin.params, ...overrides };
    return plugin;
  };
  if (presetName === 'Clean') {
    return {
      masterVolume: preset.masterVolume,
      plugins: [
        make('eq', { low: 0, mid: 0, high: 0 }),
        make('compressor', { threshold: -18, ratio: 2, attack: 0.02, release: 0.2, makeup: 1 }),
        make('maximizer', { threshold: -10, ceiling: -1, release: 0.12, makeup: 2 }),
      ],
    };
  }
  if (presetName === 'Club') {
    return {
      masterVolume: preset.masterVolume,
      plugins: [
        make('eq', { low: 3, mid: -1.5, high: 2, midFreq: 1800 }),
        make('compressor', { threshold: -16, ratio: 4, attack: 0.005, release: 0.12, makeup: 2.5 }),
        make('maximizer', { threshold: -14, ceiling: -0.5, release: 0.1, makeup: 5 }),
      ],
    };
  }
  if (presetName === 'Warm') {
    return {
      masterVolume: preset.masterVolume,
      plugins: [
        make('eq', { low: 2, mid: -0.5, high: -1, midFreq: 1200 }),
        make('distortion', { drive: 3, tone: 4200, mix: 0.22 }),
        make('compressor', { threshold: -18, ratio: 3, attack: 0.015, release: 0.2, makeup: 2 }),
        make('maximizer', { threshold: -11, ceiling: -0.9, release: 0.14, makeup: 3 }),
      ],
    };
  }
  if (presetName === 'Vocal Pop') {
    return {
      masterVolume: preset.masterVolume,
      plugins: [
        make('eq', { low: -1, mid: 2, high: 2, midFreq: 3200 }),
        make('compressor', { threshold: -18, ratio: 2.5, attack: 0.012, release: 0.16, makeup: 1.5 }),
        make('maximizer', { threshold: -11, ceiling: -0.8, release: 0.12, makeup: 3 }),
      ],
    };
  }
  if (presetName === 'Vocal Warm') {
    return {
      masterVolume: preset.masterVolume,
      plugins: [
        make('eq', { low: 1, mid: 1, high: -0.5, midFreq: 2600 }),
        make('distortion', { drive: 2.5, tone: 4000, mix: 0.18 }),
        make('compressor', { threshold: -18, ratio: 3, attack: 0.015, release: 0.2, makeup: 2 }),
        make('maximizer', { threshold: -11, ceiling: -0.9, release: 0.14, makeup: 3 }),
      ],
    };
  }
  if (presetName === 'Tape Glow') {
    return {
      masterVolume: preset.masterVolume,
      plugins: [
        make('eq', { low: 1.5, mid: -1, high: 1, midFreq: 1600 }),
        make('tapeSim', { drive: 3.5, tone: 12000, wow: 0.35, flutter: 0.25, mix: 0.55 }),
        make('multiBandComp', { lowThreshold: -22, midThreshold: -20, highThreshold: -24, ratio: 2.5, attack: 0.012, release: 0.24 }),
        make('maximizer', { threshold: -12, ceiling: -0.8, release: 0.12, makeup: 3.5 }),
      ],
    };
  }
  if (presetName === 'Loud & Clean') {
    return {
      masterVolume: preset.masterVolume,
      plugins: [
        make('eq', { low: 0.5, mid: -0.5, high: 1, midFreq: 2800 }),
        make('multiBandComp', { lowThreshold: -20, midThreshold: -18, highThreshold: -22, ratio: 3, attack: 0.008, release: 0.18 }),
        make('compressor', { threshold: -18, ratio: 3, attack: 0.01, release: 0.14, makeup: 2 }),
        make('maximizer', { threshold: -13, ceiling: -0.7, release: 0.1, makeup: 5 }),
      ],
    };
  }
  return {
    masterVolume: preset.masterVolume,
    plugins: [
      make('eq', { low: 1.5, mid: -1, high: 1.5, midFreq: 2500 }),
      make('compressor', { threshold: -20, ratio: 3, attack: 0.01, release: 0.15, makeup: 2 }),
      make('maximizer', { threshold: -12, ceiling: -0.8, release: 0.12, makeup: 4 }),
    ],
  };
}

function buildVocalChain(chainName: string, project: Project): PluginInstance[] {
  const chain = VOCAL_CHAINS[chainName] ?? VOCAL_CHAINS['Studio Vocals'];
  const keyIndex = Math.max(0, NOTE_NAMES.indexOf(project.key));
  const scaleIndex = Math.max(0, Object.keys(SCALES).indexOf(project.scale));
  return chain.plugins.map((step) => {
    const plugin = createPlugin(step.type);
    plugin.params = { ...plugin.params, ...(step.params ?? {}) };
    if (step.type === 'autotune') {
      plugin.params.key = keyIndex;
      plugin.params.scale = scaleIndex;
    }
    return plugin;
  });
}

function safeFileName(name: string): string {
  return (
    name
      .trim()
      .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '-')
      .replace(/\s+/g, ' ')
      .slice(0, 80) || 'nova-project'
  );
}

type Getter = () => StudioState;
type Setter = (partial: Partial<StudioState>) => void;

const LAST_PROJECT_KEY = 'nova-studio-last-project';
const TRACK_CONTROLS_KEY = 'nova-studio-track-controls-collapsed';

function readTrackControlsCollapsed(): boolean {
  try {
    return localStorage.getItem(TRACK_CONTROLS_KEY) === '1';
  } catch {
    return false;
  }
}
function rememberProject(id: string): void {
  try { localStorage.setItem(LAST_PROJECT_KEY, id); } catch {}
}

// A continuous fader/knob gesture occupies just one undo step.
let gesture: { pointer: number; last?: Project } | null = null;
export function beginAdjustment(pointer: number) { gesture = { pointer }; }
export function endAdjustment(pointer: number) {
  if (gesture?.pointer === pointer) gesture = null;
}

function commitProject(
  get: Getter,
  set: Setter,
  updater: (project: Project) => Project,
  options: { history?: boolean; sync?: 'graph' | 'mixer' | 'none' } = {},
): Project {
  const current = get().project;
  const updated = updater(current);
  const next: Project = { ...updated, updatedAt: Date.now() };
  const continuing = gesture?.last === current;
  if (gesture) gesture.last = next;
  const history = options.history === false || continuing ? get().history : [...get().history, current].slice(-60);
  const future = options.history === false ? get().future : [];
  set({ project: next, history, future, dirty: true });
  if (options.sync === 'mixer') {
    engine.syncMixer(next);
  } else if (options.sync !== 'none') {
    engine.syncGraph(next);
  }
  return next;
}

function createBlankProject(): Project {
  const bpm = 110;
  const bar = getBarDuration(bpm);
  const audioTrack = makeTrack('Audio 1', 'audio', trackColor(0));
  const keysTrack = makeTrack('Keys', 'midi', trackColor(1), {
    instrument: { ...INSTRUMENT_PRESETS['Neon Keys'] },
  });
  const keysClip = createEmptyMidiClip(keysTrack.id, 0, bar * 4, trackColor(1), 'Keys Region');
  keysTrack.clips = [keysClip];
  return {
    id: uid('project'),
    name: 'Untitled Project',
    bpm,
    timeSignature: [4, 4],
    key: 'C',
    scale: 'Minor',
    masterVolume: 0.9,
    masterPlugins: createMasterChain(),
    tracks: [audioTrack, keysTrack],
    loopEnabled: false,
    loopStart: 0,
    loopEnd: bar * 4,
    metronome: false,
    snap: '1/16',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

const initialProject = createBlankProject();

export const useStudio = create<StudioState>((set, get) => ({
  project: initialProject,
  selectedTrackId: initialProject.tracks[0]?.id ?? null,
  selectedClipId: null,
  selectedNoteId: null,
  playhead: 0,
  isPlaying: false,
  isRecording: false,
  recordingTrackId: null,
  recordingStartPosition: null,
  zoom: 84,
  trackControlsCollapsed: readTrackControlsCollapsed(),
  bottomTab: defaultBottomTab(),
  leftTab: 'loops',
  sidebarOpen: typeof window !== 'undefined' && window.matchMedia('(min-width: 961px)').matches,
  libraryPack: 'All',
  librarySearch: '',
  previewLoopId: null,
  toast: null,
  history: [],
  future: [],
  savedProjects: [],
  dirty: false,
  lastSavedAt: null,
  exporting: false,
  modal: null,
  initialized: false,

  init: async () => {
    if (get().initialized) {
      return;
    }
    set({ initialized: true });
    engine.onPlaybackEnd = () => {
      set({ isPlaying: false, playhead: 0 });
    };
    engine.onRecordingError = () => get().showToast('Recording could not be saved. Check your microphone and try again.');
    engine.onRecorded = (buffer, startPosition, trackId, projectId) => {
      const state = get();
      if (state.project.id !== projectId || !state.project.tracks.some((track) => track.id === trackId)) return;
      const bufferId = uid('rec');
      engine.setBuffer(bufferId, buffer);
      const waveform = computeWaveform(buffer);
      const track = state.project.tracks.find((item) => item.id === trackId);
      const clip: AudioClip = {
        id: uid('clip'),
        kind: 'audio',
        trackId,
        name: 'Vocal Take',
        start: startPosition,
        duration: buffer.duration,
        offset: 0,
        bufferId,
        color: track?.color ?? '#f43f5e',
        gain: 1,
        fadeIn: 0.006,
        fadeOut: 0.006,
        waveform,
      };
      commitProject(
        get,
        set,
        (project) =>
          mapTrack(project, trackId, (item) => ({
            ...item,
            clips: [...item.clips, clip],
          })),
        { history: true, sync: 'none' },
      );
      set((current) => ({
        ...(current.isRecording ? {} : { recordingTrackId: null, recordingStartPosition: null }),
        selectedClipId: clip.id, selectedTrackId: trackId,
      }));
      get().showToast('Recording added to the timeline');
    };

    await get().refreshSavedProjects();
    let lastId: string | null = null;
    try { lastId = localStorage.getItem(LAST_PROJECT_KEY); } catch {}
    const saved = get().savedProjects;
    const projectId = saved.find((item) => item.id === lastId)?.id ?? saved[0]?.id;
    if (projectId) {
      await get().loadSavedProject(projectId);
    } else {
      engine.syncGraph(get().project);
    }

    if (autosaveTimer === null) {
      autosaveTimer = window.setInterval(() => {
        const state = get();
        if (autosaving || !state.dirty || state.exporting || state.isRecording) {
          return;
        }
        autosaving = true;
        void (async () => {
          try {
            const next = { ...state.project, updatedAt: Date.now() };
            await saveProject(next, engine.getBuffers());
            set((current) => current.project === state.project
              ? { dirty: false, lastSavedAt: next.updatedAt }
              : {});
          } catch {
            // Autosave is best-effort; explicit save surfaces errors to the user.
          } finally {
            autosaving = false;
          }
        })();
      }, 2000);
    }
  },

  newProject: () => {
    engine.stop();
    engine.clearBuffers();
    const project = createBlankProject();
    rememberProject(project.id);
    set({
      project,
      selectedTrackId: project.tracks[0]?.id ?? null,
      selectedClipId: null,
      selectedNoteId: null,
      playhead: 0,
      isPlaying: false,
      isRecording: false,
      recordingTrackId: null,
      history: [],
      future: [],
      dirty: true,
      bottomTab: defaultBottomTab(),
      modal: null,
      previewLoopId: null,
    });
    engine.syncGraph(project);
    get().showToast('New project created');
  },

  loadDemo: () => {
    engine.stop();
    engine.clearBuffers();
    const demo = refreshLoopClips(createDemoProject());
    rememberProject(demo.id);
    set({
      project: demo,
      selectedTrackId: demo.tracks[0]?.id ?? null,
      selectedClipId: demo.tracks[0]?.clips[0]?.id ?? null,
      selectedNoteId: null,
      playhead: 0,
      isPlaying: false,
      isRecording: false,
      recordingTrackId: null,
      history: [],
      future: [],
      dirty: false,
      bottomTab: defaultBottomTab(),
      modal: null,
      previewLoopId: null,
    });
    engine.syncGraph(demo);
    get().showToast('Demo session loaded');
  },

  refreshSavedProjects: async () => {
    const savedProjects = await listProjects();
    set({ savedProjects });
  },

  saveCurrentProject: async () => {
    try {
      const original = get().project;
      const next = { ...original, updatedAt: Date.now() };
      await saveProject(next, engine.getBuffers());
      if (get().project.id === original.id) rememberProject(original.id);
      set((current) => current.project === original
        ? { project: next, dirty: false, lastSavedAt: next.updatedAt }
        : {});
      await get().refreshSavedProjects();
      if (get().project.id === original.id) {
        get().showToast(get().dirty ? 'Saved; newer edits are still pending' : 'Project saved to this browser');
      }
    } catch (error) {
      console.error(error);
      get().showToast('Could not save project in this browser');
    }
  },

  loadSavedProject: async (id) => {
    try {
      const ctx = engine.ensureContext();
      const loaded = await loadProject(id, ctx);
      if (!loaded) {
        get().showToast('Project not found');
        return;
      }
      engine.stop();
      engine.clearBuffers();
      loaded.buffers.forEach((buffer, bufferId) => engine.setBuffer(bufferId, buffer));
      const project = refreshLoopClips(loaded.project);
      rememberProject(project.id);
      set({
        project,
        selectedTrackId: project.tracks[0]?.id ?? null,
        selectedClipId: project.tracks[0]?.clips[0]?.id ?? null,
        selectedNoteId: null,
        playhead: 0,
        isPlaying: false,
        isRecording: false,
        recordingTrackId: null,
        history: [],
        future: [],
        dirty: false,
        modal: null,
        bottomTab: defaultBottomTab(),
      });
      engine.syncGraph(project);
      get().showToast(`Loaded “${project.name}”`);
    } catch (error) {
      console.error(error);
      get().showToast('Could not load project');
    }
  },

  deleteSavedProject: async (id) => {
    try {
      await deleteProject(id);
      await get().refreshSavedProjects();
      get().showToast('Saved project deleted');
    } catch {
      get().showToast('Could not delete project');
    }
  },

  importProjectFile: async (file) => {
    try {
      const text = await file.text();
      const ctx = engine.ensureContext();
      const loaded = deserializeProject(text, ctx);
      engine.stop();
      engine.clearBuffers();
      loaded.buffers.forEach((buffer, bufferId) => engine.setBuffer(bufferId, buffer));
      const project = refreshLoopClips(loaded.project);
      rememberProject(project.id);
      set({
        project,
        selectedTrackId: project.tracks[0]?.id ?? null,
        selectedClipId: project.tracks[0]?.clips[0]?.id ?? null,
        selectedNoteId: null,
        playhead: 0,
        isPlaying: false,
        history: [],
        future: [],
        dirty: true,
        modal: null,
        bottomTab: defaultBottomTab(),
      });
      engine.syncGraph(project);
      get().showToast('Project file imported');
    } catch (error) {
      console.error(error);
      get().showToast('That file is not a valid NOVA Studio project');
    }
  },

  exportProjectFile: () => {
    try {
      const project = get().project;
      const json = serializeProject(project, engine.getBuffers());
      const blob = new Blob([json], { type: 'application/json' });
      downloadBlob(blob, `${safeFileName(project.name)}.nova.json`);
      get().showToast('Project file exported');
    } catch (error) {
      console.error(error);
      get().showToast('Project export failed');
    }
  },

  setProjectName: (name) => {
    commitProject(get, set, (project) => ({ ...project, name }), { sync: 'none' });
  },

  setBpm: (bpm) => {
    const current = get().project;
    const nextBpm = clamp(bpm, 40, 240);
    if (Math.abs(nextBpm - current.bpm) < 0.01) {
      return;
    }
    engine.stop();
    const scale = current.bpm / nextBpm;
    const scaled: Project = {
      ...current,
      bpm: nextBpm,
      loopStart: current.loopStart * scale,
      loopEnd: current.loopEnd * scale,
      tracks: current.tracks.map((track) => ({
        ...track,
        clips: track.clips.map((clip) => {
          if (clip.kind === 'midi') {
            return {
              ...clip,
              start: clip.start * scale,
              duration: clip.duration * scale,
              notes: clip.notes.map((note) => ({
                ...note,
                start: note.start * scale,
                duration: note.duration * scale,
              })),
            };
          }
          return { ...clip, start: clip.start * scale };
        }),
      })),
    };
    const refreshed = refreshLoopClips(scaled);
    commitProject(get, set, () => refreshed, { sync: 'graph' });
    set({
      isPlaying: false,
      playhead: Math.min(get().playhead * scale, getProjectDuration(refreshed)),
    });
  },

  setKey: (key) => {
    commitProject(get, set, (project) => ({ ...project, key }), { sync: 'none' });
  },

  setScale: (scale) => {
    commitProject(get, set, (project) => ({ ...project, scale }), { sync: 'none' });
  },

  setSnap: (snap) => {
    commitProject(get, set, (project) => ({ ...project, snap }), { sync: 'none' });
  },

  toggleLoop: () => {
    commitProject(
      get,
      set,
      (project) => ({ ...project, loopEnabled: !project.loopEnabled }),
      { sync: 'none' },
    );
    if (get().isPlaying) {
      void engine.seek(get().project, get().playhead);
    }
  },

  setLoopRange: (start, end) => {
    const duration = getProjectDuration(get().project);
    const safeStart = clamp(start, 0, duration);
    const safeEnd = clamp(end, safeStart + 0.25, Math.max(duration, safeStart + 0.25));
    commitProject(
      get,
      set,
      (project) => ({ ...project, loopStart: safeStart, loopEnd: safeEnd }),
      { sync: 'none' },
    );
  },

  toggleMetronome: () => {
    commitProject(
      get,
      set,
      (project) => ({ ...project, metronome: !project.metronome }),
      { sync: 'none' },
    );
  },

  setMasterVolume: (volume) => {
    commitProject(
      get,
      set,
      (project) => ({ ...project, masterVolume: clamp(volume, 0, 1.5) }),
      { sync: 'mixer' },
    );
  },

  setPlayhead: (time) => {
    const project = get().project;
    const clamped = clamp(time, 0, getProjectDuration(project));
    set({ playhead: clamped });
    if (get().isPlaying) {
      void engine.seek(project, clamped);
    } else {
      engine.setPosition(clamped);
    }
  },

  play: async () => {
    if (get().isPlaying) {
      get().pause();
      return;
    }
    const project = get().project;
    const loopEnabled = project.loopEnabled && project.loopEnd > project.loopStart + 0.05;
    let start = get().playhead;
    if (!loopEnabled && start >= getPlaybackEnd(project) - 0.02) {
      start = 0;
    }
    set({ isPlaying: true, playhead: start });
    try {
      await engine.play(project, start);
    } catch (error) {
      console.error(error);
      set({ isPlaying: false });
      get().showToast('Audio could not start. Click the page and try again.');
    }
  },

  pause: () => {
    if (get().isRecording) { get().stop(); return; }
    const position = engine.pause();
    set({ isPlaying: false, playhead: position });
  },

  stop: () => {
    const wasRecording = get().isRecording;
    const trackId = get().recordingTrackId;
    engine.stop();
    set({
      isPlaying: false,
      isRecording: false,
      playhead: 0,
      recordingTrackId: wasRecording ? trackId : null,
    });
  },

  toggleRecord: async () => {
    if (get().isRecording) {
      engine.stop();
      set({ isPlaying: false, isRecording: false, playhead: 0 });
      return;
    }
    let project = get().project;
    let track = project.tracks.find((item) => item.armed && item.type === 'audio');
    if (!track) {
      track = project.tracks.find((item) => item.id === get().selectedTrackId && item.type === 'audio');
    }
    if (!track) {
      track = project.tracks.find((item) => item.type === 'audio');
    }
    if (!track) {
      const newTrackId = get().addAudioTrack();
      project = get().project;
      track = project.tracks.find((item) => item.id === newTrackId);
    }
    if (!track) {
      return;
    }
    const trackId = track.id;
    const start = get().playhead;
    set({ isRecording: true, recordingTrackId: trackId, recordingStartPosition: start, isPlaying: true, selectedTrackId: trackId });
    try {
      await engine.startRecording(trackId, start, project.id);
      if (!get().isRecording) return;
      await engine.play(get().project, start);
      if (!get().isRecording) engine.stop();
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      console.error(error);
      engine.stop();
      set({ isRecording: false, recordingTrackId: null, isPlaying: false });
      get().showToast('Microphone permission is required to record audio');
    }
  },

  undo: () => {
    const { history, project, future } = get();
    if (history.length === 0) {
      return;
    }
    engine.stop();
    const previous = history[history.length - 1];
    const restored = refreshLoopClips(previous);
    set({
      project: restored,
      history: history.slice(0, -1),
      future: [project, ...future].slice(0, 60),
      playhead: 0,
      isPlaying: false,
      dirty: true,
    });
    engine.syncGraph(restored);
  },

  redo: () => {
    const { history, project, future } = get();
    if (future.length === 0) {
      return;
    }
    engine.stop();
    const next = future[0];
    const restored = refreshLoopClips(next);
    set({
      project: restored,
      history: [...history, project].slice(-60),
      future: future.slice(1),
      playhead: 0,
      isPlaying: false,
      dirty: true,
    });
    engine.syncGraph(restored);
  },

  setBottomTab: (bottomTab) => set({ bottomTab }),
  setLeftTab: (leftTab) => set({ leftTab }),
  setSidebarOpen: (sidebarOpen) => set({ sidebarOpen }),
  toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  setLibraryPack: (libraryPack) => set({ libraryPack }),
  setLibrarySearch: (librarySearch) => set({ librarySearch }),
  setZoom: (zoom) => set({ zoom: clamp(zoom, 36, 220) }),
  toggleTrackControls: () => {
    const collapsed = !get().trackControlsCollapsed;
    try {
      localStorage.setItem(TRACK_CONTROLS_KEY, collapsed ? '1' : '0');
    } catch {
      // Private mode or storage full: the toggle still works for this session.
    }
    set({ trackControlsCollapsed: collapsed });
  },
  setModal: (modal) => {
    set({ modal });
    if (modal === 'projects') {
      void get().refreshSavedProjects();
    }
  },
  setPreviewLoopId: (previewLoopId) => set({ previewLoopId }),
  setSelectedNoteId: (selectedNoteId) => set({ selectedNoteId }),
  showToast: (message) => {
    set({ toast: message });
    if (toastTimer !== null) {
      window.clearTimeout(toastTimer);
    }
    toastTimer = window.setTimeout(() => set({ toast: null }), 2800);
  },

  addAudioTrack: () => {
    const current = get().project;
    const count = current.tracks.filter((track) => track.type === 'audio').length + 1;
    const track = makeTrack(`Audio ${count}`, 'audio', trackColor(current.tracks.length));
    commitProject(get, set, (project) => ({ ...project, tracks: [...project.tracks, track] }), {
      sync: 'graph',
    });
    set({ selectedTrackId: track.id, selectedClipId: null, bottomTab: window.matchMedia('(max-width: 960px)').matches ? 'tracks' : 'mixer' });
    return track.id;
  },

  addMidiTrack: (presetName = 'Neon Keys') => {
    const current = get().project;
    const preset = INSTRUMENT_PRESETS[presetName] ?? INSTRUMENT_PRESETS['Neon Keys'];
    const color = trackColor(current.tracks.length);
    const track = makeTrack(presetName, 'midi', color, {
      instrument: { ...preset },
    });
    const start = snapTime(get().playhead, 'bar', current.bpm);
    const clip = buildStarterMidiClip(track.id, presetName, current.bpm, start, color);
    track.clips = [clip];
    commitProject(get, set, (project) => ({ ...project, tracks: [...project.tracks, track] }), {
      sync: 'graph',
    });
    set({
      selectedTrackId: track.id,
      selectedClipId: clip.id,
      selectedNoteId: null,
      bottomTab: 'piano',
    });
    get().showToast(`${presetName} track added`);
    return track.id;
  },

  addDrumTrack: () => {
    const current = get().project;
    const color = trackColor(current.tracks.length);
    const track = makeTrack(`Beat Lab ${current.tracks.filter((item) => item.type === 'drum').length + 1}`, 'drum', color);
    const start = snapTime(get().playhead, 'bar', current.bpm);
    const clip = buildStarterDrumClip(track.id, current.bpm, start, color);
    track.clips = [clip];
    commitProject(get, set, (project) => ({ ...project, tracks: [...project.tracks, track] }), {
      sync: 'graph',
    });
    set({
      selectedTrackId: track.id,
      selectedClipId: clip.id,
      selectedNoteId: null,
      bottomTab: 'beat',
    });
    get().showToast('Beat Lab drum track added');
    return track.id;
  },

  removeTrack: (trackId) => {
    const current = get().project;
    if (!current.tracks.some((track) => track.id === trackId)) {
      return;
    }
    const next = commitProject(
      get,
      set,
      (project) => ({ ...project, tracks: project.tracks.filter((track) => track.id !== trackId) }),
      { sync: 'graph' },
    );
    if (get().selectedTrackId === trackId) {
      set({
        selectedTrackId: next.tracks[0]?.id ?? null,
        selectedClipId: null,
        selectedNoteId: null,
      });
    }
  },

  duplicateTrack: (trackId) => {
    const current = get().project;
    const index = current.tracks.findIndex((track) => track.id === trackId);
    if (index < 0) {
      return;
    }
    const original = current.tracks[index];
    const newTrack: Track = {
      ...original,
      id: uid('track'),
      name: `${original.name} Copy`,
      color: trackColor(current.tracks.length),
      solo: false,
      armed: false,
      clips: original.clips.map((clip) => cloneClip(clip, undefined, clip.start)),
      plugins: original.plugins.map((plugin) => ({ ...plugin, id: uid('fx'), params: { ...plugin.params } })),
      automation: original.automation.map((point) => ({ ...point, id: uid('auto') })),
    };
    newTrack.clips = newTrack.clips.map((clip) => ({ ...clip, trackId: newTrack.id }));
    const tracks = [...current.tracks];
    tracks.splice(index + 1, 0, newTrack);
    commitProject(get, set, (project) => ({ ...project, tracks }), { sync: 'graph' });
    set({ selectedTrackId: newTrack.id, selectedClipId: newTrack.clips[0]?.id ?? null });
    get().showToast('Track duplicated');
  },

  selectTrack: (trackId) => {
    const project = get().project;
    const track = project.tracks.find((item) => item.id === trackId);
    if (!track) {
      return;
    }
    const selectedClip = get().selectedClipId;
    const clipStillInTrack = selectedClip ? track.clips.some((clip) => clip.id === selectedClip) : false;
    set({
      selectedTrackId: trackId,
      selectedClipId: clipStillInTrack ? selectedClip : null,
      selectedNoteId: null,
    });
  },

  updateTrack: (trackId, patch) => {
    commitProject(get, set, (project) => mapTrack(project, trackId, (track) => ({ ...track, ...patch })), {
      sync: 'graph',
    });
  },

  toggleMute: (trackId) => {
    commitProject(
      get,
      set,
      (project) => mapTrack(project, trackId, (track) => ({ ...track, mute: !track.mute })),
      { sync: 'mixer' },
    );
  },

  toggleSolo: (trackId) => {
    commitProject(
      get,
      set,
      (project) => mapTrack(project, trackId, (track) => ({ ...track, solo: !track.solo })),
      { sync: 'mixer' },
    );
  },

  toggleArm: (trackId) => {
    commitProject(
      get,
      set,
      (project) => mapTrack(project, trackId, (track) => ({ ...track, armed: !track.armed })),
      { sync: 'none' },
    );
  },

  setTrackVolume: (trackId, volume) => {
    commitProject(
      get,
      set,
      (project) => mapTrack(project, trackId, (track) => ({ ...track, volume: clamp(volume, 0, 1.5) })),
      { sync: 'mixer' },
    );
  },

  setTrackPan: (trackId, pan) => {
    commitProject(
      get,
      set,
      (project) => mapTrack(project, trackId, (track) => ({ ...track, pan: clamp(pan, -1, 1) })),
      { sync: 'mixer' },
    );
  },

  renameTrack: (trackId, name) => {
    commitProject(
      get,
      set,
      (project) => mapTrack(project, trackId, (track) => ({ ...track, name })),
      { sync: 'none' },
    );
  },

  setTrackInstrument: (trackId, presetName) => {
    const preset = INSTRUMENT_PRESETS[presetName];
    if (!preset) {
      return;
    }
    commitProject(
      get,
      set,
      (project) =>
        mapTrack(project, trackId, (track) => ({
          ...track,
          instrument: { ...preset },
        })),
      { sync: 'none' },
    );
    get().showToast(`Instrument changed to ${presetName}`);
  },

  updateInstrument: (trackId, patch) => {
    commitProject(
      get,
      set,
      (project) =>
        mapTrack(project, trackId, (track) => ({
          ...track,
          instrument: { ...(track.instrument ?? defaultInstrument()), ...patch },
        })),
      { sync: 'none' },
    );
  },

  addLoopClip: (loopId, trackId) => {
    const loop = LOOP_BY_ID[loopId];
    if (!loop) {
      return;
    }
    const current = get().project;
    let targetId = trackId;
    if (!targetId || !current.tracks.some((track) => track.id === targetId && track.type === 'audio')) {
      const selected = current.tracks.find((track) => track.id === get().selectedTrackId);
      targetId =
        selected?.type === 'audio'
          ? selected.id
          : current.tracks.find((track) => track.type === 'audio')?.id;
    }
    let nextTracks = current.tracks;
    if (!targetId) {
      const newTrack = makeTrack(
        `Audio ${current.tracks.filter((track) => track.type === 'audio').length + 1}`,
        'audio',
        trackColor(current.tracks.length),
      );
      nextTracks = [...current.tracks, newTrack];
      targetId = newTrack.id;
    }
    const ctx = engine.ensureContext();
    const buffer = createLoopBuffer(ctx, loop, current.bpm);
    engine.setBuffer(`loop_${loop.id}`, buffer);
    const start = snapTime(get().playhead, current.snap, current.bpm);
    const clip: AudioClip = {
      id: uid('clip'),
      kind: 'audio',
      trackId: targetId,
      name: loop.name,
      start,
      duration: loopDuration(loop, current.bpm),
      offset: 0,
      bufferId: `loop_${loop.id}`,
      color: loop.color,
      gain: 1,
      fadeIn: 0.01,
      fadeOut: 0.01,
      loopId: loop.id,
      loopBars: loop.bars,
      sourceBpm: current.bpm,
      waveform: computeWaveform(buffer),
    };
    const next: Project = {
      ...current,
      tracks: nextTracks.map((track) =>
        track.id === targetId ? { ...track, clips: [...track.clips, clip] } : track,
      ),
    };
    commitProject(get, set, () => next, { sync: 'none' });
    set({ selectedTrackId: targetId, selectedClipId: clip.id, selectedNoteId: null });
    get().showToast(`Added “${loop.name}”`);
  },

  addLoopToNewTrack: (loopId) => {
    const loop = LOOP_BY_ID[loopId];
    if (!loop) {
      return;
    }
    const current = get().project;
    const color = trackColor(current.tracks.length);
    const track = makeTrack(loop.name, 'audio', color);
    const ctx = engine.ensureContext();
    const buffer = createLoopBuffer(ctx, loop, current.bpm);
    engine.setBuffer(`loop_${loop.id}`, buffer);
    const start = snapTime(get().playhead, current.snap, current.bpm);
    const clip: AudioClip = {
      id: uid('clip'),
      kind: 'audio',
      trackId: track.id,
      name: loop.name,
      start,
      duration: loopDuration(loop, current.bpm),
      offset: 0,
      bufferId: `loop_${loop.id}`,
      color: loop.color,
      gain: 1,
      fadeIn: 0.01,
      fadeOut: 0.01,
      loopId: loop.id,
      loopBars: loop.bars,
      sourceBpm: current.bpm,
      waveform: computeWaveform(buffer),
    };
    track.clips = [clip];
    commitProject(get, set, (project) => ({ ...project, tracks: [...project.tracks, track] }), {
      sync: 'graph',
    });
    set({ selectedTrackId: track.id, selectedClipId: clip.id, selectedNoteId: null });
    get().showToast(`Added “${loop.name}” on a new track`);
  },

  importAudioFiles: async (files) => {
    const ctx = engine.ensureContext();
    for (const file of files) {
      try {
        const arrayBuffer = await file.arrayBuffer();
        const buffer = await ctx.decodeAudioData(arrayBuffer);
        const bufferId = uid('audio');
        engine.setBuffer(bufferId, buffer);
        const waveform = computeWaveform(buffer);
        const current = get().project;
        const track = makeTrack(
          file.name.replace(/\.[^.]+$/, '') || 'Audio',
          'audio',
          trackColor(current.tracks.length),
        );
        const start = snapTime(get().playhead, current.snap, current.bpm);
        const clip: AudioClip = {
          id: uid('clip'),
          kind: 'audio',
          trackId: track.id,
          name: file.name,
          start,
          duration: buffer.duration,
          offset: 0,
          bufferId,
          color: track.color,
          gain: 1,
          fadeIn: 0.006,
          fadeOut: 0.006,
          waveform,
        };
        track.clips = [clip];
        commitProject(get, set, (project) => ({ ...project, tracks: [...project.tracks, track] }), {
          sync: 'graph',
        });
        set({ selectedTrackId: track.id, selectedClipId: clip.id, selectedNoteId: null });
        get().showToast(`Imported “${file.name}”`);
      } catch (error) {
        console.error(error);
        get().showToast(`Could not decode “${file.name}”`);
      }
    }
  },

  selectClip: (clipId) => {
    if (!clipId) {
      set({ selectedClipId: null, selectedNoteId: null });
      return;
    }
    const found = findClip(get().project, clipId);
    if (!found) {
      return;
    }
    const nextState: Partial<StudioState> = {
      selectedClipId: clipId,
      selectedTrackId: found.track.id,
      selectedNoteId: null,
    };
    if (found.clip.kind === 'midi' && !window.matchMedia('(max-width: 960px)').matches) {
      nextState.bottomTab = found.track.type === 'drum' ? 'beat' : 'piano';
    }
    set(nextState);
  },

  updateClip: (clipId, patch) => {
    commitProject(get, set, (project) => mapClip(project, clipId, (clip) => ({ ...clip, ...patch } as Clip)), {
      sync: 'none',
    });
  },

  moveClip: (clipId, targetTrackId, newStart) => {
    const current = get().project;
    const found = findClip(current, clipId);
    const target = current.tracks.find((track) => track.id === targetTrackId);
    if (!found || !target) {
      return;
    }
    if (found.clip.kind === 'audio' && target.type !== 'audio') {
      return;
    }
    if (found.clip.kind === 'midi' && target.type === 'audio') {
      return;
    }
    const safeStart = Math.max(0, newStart);
    const next: Project = {
      ...current,
      tracks: current.tracks.map((track) => {
        if (track.id === found.track.id && track.id !== targetTrackId) {
          return { ...track, clips: track.clips.filter((clip) => clip.id !== clipId) };
        }
        if (track.id === targetTrackId) {
          const existing = track.clips.filter((clip) => clip.id !== clipId);
          return {
            ...track,
            clips: [...existing, { ...found.clip, trackId: targetTrackId, start: safeStart } as Clip],
          };
        }
        return track;
      }),
    };
    commitProject(get, set, () => next, { sync: 'none' });
    set({ selectedTrackId: targetTrackId, selectedClipId: clipId });
  },

  resizeClip: (clipId, duration) => {
    const next = commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) => {
          if (clip.kind === 'audio') {
            const buffer = engine.getBuffer(clip.bufferId);
            const maxDuration = buffer ? Math.max(0.05, buffer.duration - clip.offset) : 64;
            const nextDuration = clamp(duration, 0.05, maxDuration);
            return {
              ...clip,
              duration: nextDuration,
              fadeIn: Math.min(clip.fadeIn, nextDuration),
              fadeOut: Math.min(clip.fadeOut, nextDuration),
            };
          }
          return { ...clip, duration: clamp(duration, 0.05, 128) };
        }),
      { sync: 'none' },
    );
    if (get().isPlaying) void engine.seek(next, engine.getPosition());
  },

  trimClipStart: (clipId, start) => {
    const found = findClip(get().project, clipId);
    if (!found || found.clip.kind !== 'audio') return;
    const clip = found.clip;
    const newStart = clamp(start, Math.max(0, clip.start - clip.offset), clip.start + clip.duration - 0.05);
    const delta = newStart - clip.start;
    if (Math.abs(delta) < 0.001) return;
    const next = commitProject(get, set, (project) => mapClip(project, clipId, () => ({
      ...clip, start: newStart, offset: clip.offset + delta, duration: clip.duration - delta,
      fadeIn: Math.min(clip.fadeIn, clip.duration - delta), fadeOut: Math.min(clip.fadeOut, clip.duration - delta),
    })), { sync: 'none' });
    if (get().isPlaying) void engine.seek(next, engine.getPosition());
  },

  splitAudioClip: (clipId, time) => {
    const found = findClip(get().project, clipId);
    if (!found || found.clip.kind !== 'audio') return;
    const clip = found.clip;
    const cut = time - clip.start;
    if (cut < 0.01 || clip.duration - cut < 0.01) {
      get().showToast('Place the playhead inside the audio clip to split');
      return;
    }
    const right = { ...clip, id: uid('clip'), start: time, offset: clip.offset + cut,
      duration: clip.duration - cut, fadeIn: 0, fadeOut: Math.min(clip.fadeOut, clip.duration - cut) };
    const left = { ...clip, duration: cut, fadeIn: Math.min(clip.fadeIn, cut), fadeOut: 0 };
    const next = commitProject(get, set, (project) => mapTrack(project, found.track.id, (track) => ({
      ...track, clips: track.clips.flatMap((item) => item.id === clipId ? [left, right] : [item]),
    })), { sync: 'none' });
    set({ selectedClipId: right.id });
    if (get().isPlaying) void engine.seek(next, engine.getPosition());
  },

  silenceAudioRange: (clipId, start, end) => {
    const found = findClip(get().project, clipId);
    if (!found || found.clip.kind !== 'audio') return;
    const clip = found.clip;
    const from = clamp(Math.min(start, end), clip.start, clip.start + clip.duration);
    const to = clamp(Math.max(start, end), clip.start, clip.start + clip.duration);
    if (to - from < 0.01) {
      get().showToast('Set a range inside the selected clip first');
      return;
    }
    const parts = [
      { start: clip.start, end: from, silent: false },
      { start: from, end: to, silent: true },
      { start: to, end: clip.start + clip.duration, silent: false },
    ].filter((part) => part.end - part.start > 0.0001).map((part, index) => ({
      ...clip, id: index === 0 ? clip.id : uid('clip'), start: part.start,
      offset: clip.offset + part.start - clip.start, duration: part.end - part.start,
      gain: part.silent ? 0 : clip.gain,
      fadeIn: part.start === clip.start ? Math.min(clip.fadeIn, part.end - part.start) : 0,
      fadeOut: part.end === clip.start + clip.duration ? Math.min(clip.fadeOut, part.end - part.start) : 0,
    }));
    const next = commitProject(get, set, (project) => mapTrack(project, found.track.id, (track) => ({
      ...track, clips: track.clips.flatMap((item) => item.id === clipId ? parts : [item]),
    })), { sync: 'none' });
    set({ selectedClipId: parts.find((part) => part.gain === 0)?.id ?? clipId });
    if (get().isPlaying) void engine.seek(next, engine.getPosition());
  },

  deleteClip: (clipId) => {
    const current = get().project;
    const next: Project = {
      ...current,
      tracks: current.tracks.map((track) => ({
        ...track,
        clips: track.clips.filter((clip) => clip.id !== clipId),
      })),
    };
    commitProject(get, set, () => next, { sync: 'none' });
    if (get().selectedClipId === clipId) {
      set({ selectedClipId: null, selectedNoteId: null });
    }
  },

  duplicateClip: (clipId) => {
    const current = get().project;
    const found = findClip(current, clipId);
    if (!found) {
      return;
    }
    const start = snapTime(found.clip.start + found.clip.duration, current.snap, current.bpm);
    const copy = cloneClip(found.clip, found.track.id, start);
    const next = mapTrack(current, found.track.id, (track) => ({
      ...track,
      clips: [...track.clips, copy],
    }));
    commitProject(get, set, () => next, { sync: 'none' });
    set({ selectedTrackId: found.track.id, selectedClipId: copy.id, selectedNoteId: null });
    get().showToast('Clip duplicated');
  },

  setClipGain: (clipId, gain) => {
    const next = commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) =>
          clip.kind === 'audio' ? { ...clip, gain: clamp(gain, 0, 2) } : clip,
        ),
      { sync: 'none' },
    );
    if (get().isPlaying) void engine.seek(next, engine.getPosition());
  },

  setClipFade: (clipId, fadeIn, fadeOut) => {
    const next = commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) =>
          clip.kind === 'audio'
            ? { ...clip, fadeIn: clamp(fadeIn, 0, 5), fadeOut: clamp(fadeOut, 0, 5) }
            : clip,
        ),
      { sync: 'none' },
    );
    if (get().isPlaying) void engine.seek(next, engine.getPosition());
  },

  reduceTrackNoise: async (trackId) => {
    const original = get().project;
    const track = original.tracks.find((item) => item.id === trackId);
    const clips = track?.clips.filter((clip): clip is AudioClip => clip.kind === 'audio') ?? [];
    if (!clips.length) { get().showToast('Add an audio clip to this track first'); return; }
    const sources = new Map<string, AudioBuffer>();
    for (const clip of clips) {
      const buffer = engine.getBuffer(clip.bufferId);
      if (!buffer) { get().showToast('Audio is unavailable; re-import the missing clip'); return; }
      sources.set(clip.bufferId, buffer);
    }
    get().showToast('Reducing background noise…');
    try {
      const processed = new Map<string, { id: string; buffer: AudioBuffer }>();
      for (const [id, buffer] of sources) {
        processed.set(id, { id: uid('clean'), buffer: await reduceBackgroundNoise(engine.ensureContext(), buffer) });
      }
      if (get().project !== original) { get().showToast('Project changed; run noise reduction again'); return; }
      processed.forEach((result) => engine.setBuffer(result.id, result.buffer));
      const next = commitProject(get, set, (project) => mapTrack(project, trackId, (item) => ({
        ...item, clips: item.clips.map((clip) => {
          if (clip.kind !== 'audio') return clip;
          const result = processed.get(clip.bufferId);
          return result ? { ...clip, bufferId: result.id, waveform: computeWaveform(result.buffer), loopId: undefined } : clip;
        }),
      })), { sync: 'none' });
      if (get().isPlaying) void engine.seek(next, engine.getPosition());
      get().showToast('Noise gate applied to track. Undo to restore the original.');
    } catch (error) {
      console.error(error);
      get().showToast('Noise reduction failed; the original audio is unchanged');
    }
  },

  addNote: (clipId, pitch, start, duration, velocity = 0.8) => {
    commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) => {
          if (clip.kind !== 'midi') {
            return clip;
          }
          const note: MidiNote = {
            id: uid('note'),
            pitch: clamp(Math.round(pitch), 0, 127),
            start: Math.max(0, start),
            duration: Math.max(0.02, duration),
            velocity: clamp(velocity, 0.05, 1),
          };
          return { ...clip, notes: [...clip.notes, note] };
        }),
      { sync: 'none' },
    );
  },

  updateNote: (clipId, noteId, patch) => {
    commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) =>
          clip.kind === 'midi'
            ? {
                ...clip,
                notes: clip.notes.map((note) => (note.id === noteId ? { ...note, ...patch } : note)),
              }
            : clip,
        ),
      { sync: 'none' },
    );
  },

  removeNote: (clipId, noteId) => {
    commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) =>
          clip.kind === 'midi' ? { ...clip, notes: clip.notes.filter((note) => note.id !== noteId) } : clip,
        ),
      { sync: 'none' },
    );
    if (get().selectedNoteId === noteId) {
      set({ selectedNoteId: null });
    }
  },

  toggleDrumStep: (clipId, pitch, step) => {
    const current = get().project;
    const stepDuration = getStepDuration(current.bpm);
    const targetStart = step * stepDuration;
    commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) => {
          if (clip.kind !== 'midi') {
            return clip;
          }
          const existing = clip.notes.find(
            (note) => note.pitch === pitch && Math.abs(note.start - targetStart) < stepDuration * 0.25,
          );
          if (existing) {
            return { ...clip, notes: clip.notes.filter((note) => note.id !== existing.id) };
          }
          return {
            ...clip,
            notes: [
              ...clip.notes,
              {
                id: uid('note'),
                pitch,
                start: targetStart,
                duration: stepDuration * 0.9,
                velocity: 0.9,
              },
            ],
          };
        }),
      { sync: 'none' },
    );
  },

  quantizeClip: (clipId) => {
    const step = getStepDuration(get().project.bpm);
    commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) =>
          clip.kind === 'midi'
            ? {
                ...clip,
                notes: clip.notes.map((note) => ({
                  ...note,
                  start: Math.max(0, Math.round(note.start / step) * step),
                  duration: Math.max(step, Math.round(note.duration / step) * step),
                })),
              }
            : clip,
        ),
      { sync: 'none' },
    );
    get().showToast('Notes quantized to 1/16');
  },

  clearClipNotes: (clipId) => {
    commitProject(
      get,
      set,
      (project) =>
        mapClip(project, clipId, (clip) => (clip.kind === 'midi' ? { ...clip, notes: [] } : clip)),
      { sync: 'none' },
    );
  },

  addPlugin: (target, type, trackId) => {
    const plugin = createPlugin(type);
    if (type === 'autotune') {
      const currentProject = get().project;
      plugin.params.key = Math.max(0, NOTE_NAMES.indexOf(currentProject.key));
      plugin.params.scale = Math.max(0, Object.keys(SCALES).indexOf(currentProject.scale));
    }
    if (target === 'master') {
      commitProject(
        get,
        set,
        (project) => ({ ...project, masterPlugins: [...project.masterPlugins, plugin] }),
        { sync: 'graph' },
      );
      set({ bottomTab: 'master' });
      return;
    }
    const id = trackId ?? get().selectedTrackId;
    if (!id) {
      return;
    }
    commitProject(
      get,
      set,
      (project) => mapTrack(project, id, (track) => ({ ...track, plugins: [...track.plugins, plugin] })),
      { sync: 'graph' },
    );
    set({ bottomTab: 'fx', selectedTrackId: id });
  },

  removePlugin: (target, pluginId, trackId) => {
    if (target === 'master') {
      commitProject(
        get,
        set,
        (project) => ({
          ...project,
          masterPlugins: project.masterPlugins.filter((plugin) => plugin.id !== pluginId),
        }),
        { sync: 'graph' },
      );
      return;
    }
    const id = trackId ?? get().selectedTrackId;
    if (!id) {
      return;
    }
    commitProject(
      get,
      set,
      (project) =>
        mapTrack(project, id, (track) => ({
          ...track,
          plugins: track.plugins.filter((plugin) => plugin.id !== pluginId),
        })),
      { sync: 'graph' },
    );
  },

  togglePlugin: (target, pluginId, trackId) => {
    const toggle = (plugins: PluginInstance[]) =>
      plugins.map((plugin) => (plugin.id === pluginId ? { ...plugin, enabled: !plugin.enabled } : plugin));
    if (target === 'master') {
      commitProject(
        get,
        set,
        (project) => ({ ...project, masterPlugins: toggle(project.masterPlugins) }),
        { sync: 'graph' },
      );
      return;
    }
    const id = trackId ?? get().selectedTrackId;
    if (!id) {
      return;
    }
    commitProject(
      get,
      set,
      (project) => mapTrack(project, id, (track) => ({ ...track, plugins: toggle(track.plugins) })),
      { sync: 'graph' },
    );
  },

  updatePluginParam: (target, pluginId, key, value, trackId) => {
    let updatedParams: Record<string, number> | null = null;
    const update = (plugins: PluginInstance[]) =>
      plugins.map((plugin) => {
        if (plugin.id !== pluginId) {
          return plugin;
        }
        const params = { ...plugin.params, [key]: value };
        updatedParams = params;
        return { ...plugin, params };
      });
    if (target === 'master') {
      commitProject(
        get,
        set,
        (project) => ({ ...project, masterPlugins: update(project.masterPlugins) }),
        { sync: 'none' },
      );
      if (updatedParams) {
        engine.updatePluginParams('master', pluginId, updatedParams);
      }
      return;
    }
    const id = trackId ?? get().selectedTrackId;
    if (!id) {
      return;
    }
    commitProject(
      get,
      set,
      (project) => mapTrack(project, id, (track) => ({ ...track, plugins: update(track.plugins) })),
      { sync: 'none' },
    );
    if (updatedParams) {
      engine.updatePluginParams('track', pluginId, updatedParams, id);
    }
  },

  movePlugin: (target, pluginId, direction, trackId) => {
    const move = (plugins: PluginInstance[]) => {
      const index = plugins.findIndex((plugin) => plugin.id === pluginId);
      const nextIndex = index + direction;
      if (index < 0 || nextIndex < 0 || nextIndex >= plugins.length) {
        return plugins;
      }
      const next = [...plugins];
      [next[index], next[nextIndex]] = [next[nextIndex], next[index]];
      return next;
    };
    if (target === 'master') {
      commitProject(
        get,
        set,
        (project) => ({ ...project, masterPlugins: move(project.masterPlugins) }),
        { sync: 'graph' },
      );
      return;
    }
    const id = trackId ?? get().selectedTrackId;
    if (!id) {
      return;
    }
    commitProject(
      get,
      set,
      (project) => mapTrack(project, id, (track) => ({ ...track, plugins: move(track.plugins) })),
      { sync: 'graph' },
    );
  },

  reorderPlugin: (target, fromIndex, toIndex, trackId) => {
    const reorder = (plugins: PluginInstance[]) => {
      if (
        fromIndex === toIndex ||
        fromIndex < 0 ||
        toIndex < 0 ||
        fromIndex >= plugins.length ||
        toIndex >= plugins.length
      ) {
        return plugins;
      }
      const next = [...plugins];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    };
    if (target === 'master') {
      commitProject(
        get,
        set,
        (project) => ({ ...project, masterPlugins: reorder(project.masterPlugins) }),
        { sync: 'graph' },
      );
      return;
    }
    const id = trackId ?? get().selectedTrackId;
    if (!id) {
      return;
    }
    commitProject(
      get,
      set,
      (project) => mapTrack(project, id, (track) => ({ ...track, plugins: reorder(track.plugins) })),
      { sync: 'graph' },
    );
  },

  applyMasterPreset: (presetName) => {
    const preset = buildMasterPreset(presetName);
    commitProject(
      get,
      set,
      (project) => ({
        ...project,
        masterPlugins: preset.plugins,
        masterVolume: preset.masterVolume,
      }),
      { sync: 'graph' },
    );
    set({ bottomTab: 'master' });
    get().showToast(`${presetName} master preset applied`);
  },

  applyVocalChain: (chainName, trackId) => {
    const id = trackId ?? get().selectedTrackId;
    if (!id) {
      return;
    }
    const plugins = buildVocalChain(chainName, get().project);
    commitProject(
      get,
      set,
      (project) => mapTrack(project, id, (track) => ({ ...track, plugins })),
      { sync: 'graph' },
    );
    set({ bottomTab: 'fx', selectedTrackId: id });
    get().showToast(`${chainName} vocal chain applied`);
  },

  applyDetectedTuning: (trackId, key, scale) => {
    if (!NOTE_NAMES.includes(key) || !Object.hasOwn(SCALES, scale)) return;
    const track = get().project.tracks.find((item) => item.id === trackId);
    if (!track || track.type !== 'audio') return;
    const params = { key: NOTE_NAMES.indexOf(key), scale: Object.keys(SCALES).indexOf(scale) };
    commitProject(get, set, (project) => mapTrack(project, trackId, (current) => {
      const existing = current.plugins.some((plugin) => plugin.type === 'autotune');
      const newTuning = createPlugin('autotune');
      const plugins = existing
        ? current.plugins.map((plugin) => plugin.type === 'autotune'
          ? { ...plugin, enabled: true, params: { ...plugin.params, ...params } }
          : plugin)
        : [...current.plugins, { ...newTuning, params: { ...newTuning.params, ...params } }];
      return { ...current, plugins };
    }), { sync: 'graph' });
    get().showToast(`AutoPitch set to ${key} ${scale}`);
  },

  applySuggestedVocalMix: (trackId, key, scale, analysis) => {
    if (!NOTE_NAMES.includes(key) || !Object.hasOwn(SCALES, scale)) return;
    const track = get().project.tracks.find((item) => item.id === trackId);
    if (!track || track.type !== 'audio') return;
    const tuningProject = { ...get().project, key, scale };
    const plugins = buildVocalChain('Studio Vocals', tuningProject).map((plugin) => {
      if (plugin.type === 'vocalEq') {
        return { ...plugin, params: { ...plugin.params, hpf: clamp(analysis.frequency * 0.65, 65, 120) } };
      }
      if (plugin.type === 'vocalComp') {
        return { ...plugin, params: { ...plugin.params, threshold: clamp(analysis.rmsDb + 6, -36, -12), makeup: 1.5 } };
      }
      return plugin;
    });
    const master = buildMasterPreset('Clean');
    const gain = clamp(10 ** ((-20 - analysis.rmsDb) / 20), 0.25, 1);
    commitProject(get, set, (project) => ({
      ...mapTrack(project, trackId, (current) => ({ ...current, plugins, volume: gain })),
      masterPlugins: master.plugins,
      masterVolume: master.masterVolume,
    }), { sync: 'graph' });
    get().showToast('Vocal and clean master starting point applied — Undo restores the previous chain');
  },

  autoMix: () => {
    let midiIndex = 0;
    commitProject(
      get,
      set,
      (project) => ({
        ...project,
        tracks: project.tracks.map((track) => {
          if (track.type === 'drum') {
            return { ...track, volume: 0.9, pan: 0 };
          }
          if (track.type === 'midi') {
            const preset = (track.instrument?.preset ?? '').toLowerCase();
            const isBass = preset.includes('bass') || preset.includes('sub');
            const isPad = preset.includes('pad') || preset.includes('string');
            const pan = isBass ? 0 : isPad ? -0.08 : midiIndex++ % 2 === 0 ? -0.18 : 0.18;
            return {
              ...track,
              volume: isBass ? 0.78 : isPad ? 0.58 : 0.72,
              pan,
            };
          }
          const name = track.name.toLowerCase();
          const isDrums = name.includes('drum') || name.includes('beat') || name.includes('perc');
          const isBass = name.includes('bass') || name.includes('sub');
          const isVocal = name.includes('vocal') || name.includes('voice');
          return {
            ...track,
            volume: isDrums ? 0.9 : isBass ? 0.82 : isVocal ? 0.8 : 0.72,
          };
        }),
      }),
      { sync: 'mixer' },
    );
    get().showToast('Auto Mix balanced your session');
  },

  addAutomationPoint: (trackId, time, value) => {
    const point: AutomationPoint = {
      id: uid('auto'),
      time: Math.max(0, time),
      value: clamp(value, 0, 1),
    };
    commitProject(
      get,
      set,
      (project) =>
        mapTrack(project, trackId, (track) => ({
          ...track,
          automation: [...track.automation, point].sort((a, b) => a.time - b.time),
        })),
      { sync: 'graph' },
    );
  },

  updateAutomationPoint: (trackId, pointId, patch) => {
    commitProject(
      get,
      set,
      (project) =>
        mapTrack(project, trackId, (track) => ({
          ...track,
          automation: track.automation
            .map((point) =>
              point.id === pointId
                ? {
                    ...point,
                    ...patch,
                    time: patch.time !== undefined ? Math.max(0, patch.time) : point.time,
                    value: patch.value !== undefined ? clamp(patch.value, 0, 1) : point.value,
                  }
                : point,
            )
            .sort((a, b) => a.time - b.time),
        })),
      { sync: 'graph' },
    );
  },

  removeAutomationPoint: (trackId, pointId) => {
    commitProject(
      get,
      set,
      (project) =>
        mapTrack(project, trackId, (track) => ({
          ...track,
          automation: track.automation.filter((point) => point.id !== pointId),
        })),
      { sync: 'graph' },
    );
  },

  clearAutomation: (trackId) => {
    commitProject(
      get,
      set,
      (project) => mapTrack(project, trackId, (track) => ({ ...track, automation: [] })),
      { sync: 'graph' },
    );
  },

  exportWav: async ({ sampleRate, bits }) => {
    if (get().exporting) {
      return;
    }
    set({ exporting: true, modal: null });
    get().showToast('Rendering high-quality WAV mixdown…');
    await new Promise((resolve) => window.setTimeout(resolve, 60));
    try {
      const project = get().project;
      const buffer = await renderProjectToBuffer(project, engine.getBuffers(), { sampleRate });
      let report = '';
      if (sampleRate === 48000) {
        try {
          const { lufs, peakDb } = analyseMix(buffer);
          report = ` · ${lufs.toFixed(1)} LUFS-I est. · ${peakDb.toFixed(1)} dBFS${peakDb > 0 ? ' (clipped)' : ''}`;
        } catch { report = ' · No measurable signal'; }
      }
      const blob = encodeWav(buffer, bits);
      downloadBlob(blob, `${safeFileName(project.name)}.wav`);
      get().showToast(`WAV exported${report}`);
    } catch (error) {
      console.error(error);
      get().showToast(error instanceof Error && error.message === 'No audible clips to export' ? error.message : 'Mixdown export failed');
    } finally {
      set({ exporting: false });
    }
  },

  exportStems: async ({ sampleRate, bits }) => {
    if (get().exporting) {
      return;
    }
    set({ exporting: true, modal: null });
    get().showToast('Rendering stems…');
    await new Promise((resolve) => window.setTimeout(resolve, 60));
    try {
      const project = get().project;
      const tracks = project.tracks.filter((track) => track.clips.length > 0);
      for (let index = 0; index < tracks.length; index += 1) {
        const track = tracks[index];
        get().showToast(`Rendering stem ${index + 1}/${tracks.length}: ${track.name}`);
        const buffer = await renderProjectToBuffer(project, engine.getBuffers(), {
          sampleRate, trackIds: [track.id],
          tailSeconds: 1.5,
        });
        const blob = encodeWav(buffer, bits);
        downloadBlob(blob, `${safeFileName(project.name)} — ${safeFileName(track.name)}.wav`);
        await new Promise((resolve) => window.setTimeout(resolve, 220));
      }
      get().showToast(`${tracks.length} stems exported`);
    } catch (error) {
      console.error(error);
      get().showToast(error instanceof Error && error.message === 'No audible clips to export' ? error.message : 'Stem export failed');
    } finally {
      set({ exporting: false });
    }
  },
}));
