import { defaultInstrument, getPlaybackEnd, getProjectDuration } from '../projectUtils';
import type { LoopDefinition, Project, Track } from '../types';
import { scheduleAutomation } from './automation';
import { buildEffectChain, setEffectTempo, type EffectChain } from './effects';
import { createLoopBuffer } from './loops';
import { scheduleTrack } from './render';
import { scheduleSynthNote, triggerDrum } from './synth';
import { OutputMonitor } from './outputMonitor';
import { ensureWorklet } from './worklets';

interface TrackNodes {
  input: GainNode;
  chain: EffectChain;
  automationGain: GainNode;
  fader: GainNode;
  panner: StereoPannerNode;
  analyser: AnalyserNode;
}

const analyserBuffers = new WeakMap<AnalyserNode, Uint8Array<ArrayBuffer>>();

function rmsFromAnalyser(analyser: AnalyserNode): number {
  let data = analyserBuffers.get(analyser);
  if (!data || data.length !== analyser.fftSize) {
    data = new Uint8Array(analyser.fftSize);
    analyserBuffers.set(analyser, data);
  }
  analyser.getByteTimeDomainData(data);
  let sum = 0;
  for (let index = 0; index < data.length; index += 1) {
    const normalized = (data[index] - 128) / 128;
    sum += normalized * normalized;
  }
  return Math.min(1, Math.sqrt(sum / data.length) * 2.2);
}

function scheduleMetronomeWindow(
  ctx: BaseAudioContext,
  destination: AudioNode,
  bpm: number,
  from: number,
  to: number,
  when: number,
): void {
  const beatDuration = 60 / Math.max(30, bpm);
  const firstBeat = Math.ceil((from - 0.0001) / beatDuration);
  const lastBeat = Math.floor((to + 0.0001) / beatDuration);
  for (let beat = firstBeat; beat <= lastBeat; beat += 1) {
    const beatTime = beat * beatDuration;
    if (beatTime < from - 0.0001 || beatTime >= to - 0.0001) {
      continue;
    }
    const startTime = when + (beatTime - from);
    const accent = beat % 4 === 0;
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = accent ? 1560 : 1040;
    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(accent ? 0.32 : 0.2, startTime + 0.002);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.045);
    oscillator.connect(gain).connect(destination);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.06);
  }
}

export class AudioEngine {
  ctx: AudioContext | null = null;
  private masterInput: GainNode | null = null;
  private metronomeGain: GainNode | null = null;
  private masterChain: EffectChain | null = null;
  private masterGain: GainNode | null = null;
  private masterAnalyser: AnalyserNode | null = null;
  private trackNodes = new Map<string, TrackNodes>();
  private buffers = new Map<string, AudioBuffer>();
  private project: Project | null = null;
  private playing = false;
  private scheduledTrackIds = new Set<string>();
  private startCtxTime = 0;
  private startPosition = 0;
  private endTimer: number | null = null;
  private loopTimer: number | null = null;
  private previewSource: AudioBufferSourceNode | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recordStream: MediaStream | null = null;
  private recordSource: MediaStreamAudioSourceNode | null = null;
  private recordAnalyser: AnalyserNode | null = null;
  private recordStartedAt = 0;
  private recordingToken = 0;
  recording = false;
  onPlaybackEnd: (() => void) | null = null;
  onRecorded: ((buffer: AudioBuffer, startPosition: number, trackId: string, projectId: string) => void) | null = null;
  onRecordingError: (() => void) | null = null;

  ensureContext(): AudioContext {
    if (this.ctx) {
      return this.ctx;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctor({ latencyHint: 'interactive' });
    this.ctx = ctx;
    this.masterInput = ctx.createGain();
    this.metronomeGain = ctx.createGain();
    this.metronomeGain.gain.value = 0.55;
    this.metronomeGain.connect(ctx.destination);
    void ensureWorklet(ctx).then(() => {
      if (this.project) {
        this.syncGraph(this.project);
      }
    });
    return ctx;
  }

  async resume(): Promise<void> {
    const ctx = this.ensureContext();
    if (ctx.state !== 'running') {
      await ctx.resume();
    }
  }

  setBuffer(id: string, buffer: AudioBuffer): void {
    this.buffers.set(id, buffer);
  }

  getBuffer(id: string): AudioBuffer | undefined {
    return this.buffers.get(id);
  }

  getBuffers(): Map<string, AudioBuffer> {
    return this.buffers;
  }

  removeBuffer(id: string): void {
    this.buffers.delete(id);
  }

  clearBuffers(): void {
    this.buffers.clear();
  }

  private monitor: OutputMonitor | null = null;
  private before = false;
  private mono = false;

  setMonitor(before: boolean, mono: boolean) {
    this.before = before;
    this.mono = mono;
    this.monitor?.set(before, mono);
  }

  outputLevels() {
    return this.playing ? this.monitor?.levels() : undefined;
  }

  private rebuildMaster(project: Project): void {
    const ctx = this.ensureContext();
    if (!this.masterInput) {
      return;
    }
    if (this.masterChain) {
      this.masterChain.dispose();
    }
    this.masterGain?.disconnect();
    this.masterAnalyser?.disconnect();
    this.monitor?.dispose();
    this.masterInput.disconnect();

    const chain = buildEffectChain(ctx, project.masterPlugins);
    const gain = ctx.createGain();
    const analyser = ctx.createAnalyser();
    gain.gain.value = project.masterVolume;
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.77;
    this.masterInput.connect(chain.input);
    this.monitor = new OutputMonitor(ctx, this.masterInput, chain.output, gain, analyser, this.before, this.mono);
    this.masterChain = chain;
    this.masterGain = gain;
    this.masterAnalyser = analyser;
  }

  private ensureGraph(project: Project): void {
    const ctx = this.ensureContext();
    this.rebuildMaster(project);

    const oldInputs = new Map<string, GainNode>();
    for (const [trackId, nodes] of this.trackNodes) {
      oldInputs.set(trackId, nodes.input);
      nodes.chain.dispose();
      nodes.automationGain.disconnect();
      nodes.fader.disconnect();
      nodes.panner.disconnect();
      nodes.analyser.disconnect();
      nodes.input.disconnect();
    }
    this.trackNodes.clear();

    const soloActive = project.tracks.some((track) => track.solo);
    const activeTrackIds = new Set(project.tracks.map((track) => track.id));
    for (const [trackId, input] of oldInputs) {
      if (!activeTrackIds.has(trackId)) {
        input.disconnect();
      }
    }

    for (const track of project.tracks) {
      const input = oldInputs.get(track.id) ?? ctx.createGain();
      input.disconnect();
      const chain = buildEffectChain(ctx, track.plugins);
      const automationGain = ctx.createGain();
      const fader = ctx.createGain();
      const panner = ctx.createStereoPanner();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.72;
      input.connect(chain.input);
      chain.output.connect(automationGain).connect(fader).connect(panner).connect(analyser).connect(this.masterInput!);
      const muted = track.mute || (soloActive && !track.solo);
      fader.gain.value = muted ? 0 : track.volume;
      panner.pan.value = track.pan;
      automationGain.gain.value = 1;
      this.trackNodes.set(track.id, { input, chain, automationGain, fader, panner, analyser });
    }
  }

  syncGraph(project: Project): void {
    this.project = project;
    setEffectTempo(project.bpm);
    if (!this.ctx) {
      return;
    }
    this.ensureGraph(project);
    if (this.playing) {
      const position = this.getPosition();
      const end = project.loopEnabled ? project.loopEnd : getProjectDuration(project);
      const when = this.ctx.currentTime + 0.04;
      const liveIds = new Set(project.tracks.map((track) => track.id));
      for (const id of this.scheduledTrackIds) {
        if (!liveIds.has(id)) {
          this.scheduledTrackIds.delete(id);
        }
      }
      for (const track of project.tracks) {
        const node = this.trackNodes.get(track.id);
        if (!node) {
          continue;
        }
        scheduleAutomation(node.automationGain.gain, track.automation, when, position, end);
        // Tracks created while the transport is rolling still start sounding immediately.
        if (!this.scheduledTrackIds.has(track.id)) {
          this.scheduledTrackIds.add(track.id);
          scheduleTrack(this.ctx, node.input, track, this.buffers, when, position, end);
        }
      }
    }
  }

  syncMixer(project: Project): void {
    this.project = project;
    if (!this.ctx) {
      return;
    }
    const soloActive = project.tracks.some((track) => track.solo);
    const now = this.ctx.currentTime;
    for (const track of project.tracks) {
      const node = this.trackNodes.get(track.id);
      if (!node) {
        continue;
      }
      const muted = track.mute || (soloActive && !track.solo);
      node.fader.gain.setTargetAtTime(muted ? 0 : track.volume, now, 0.015);
      node.panner.pan.setTargetAtTime(track.pan, now, 0.015);
    }
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(project.masterVolume, now, 0.015);
    }
  }

  updatePluginParams(
    target: 'track' | 'master',
    pluginId: string,
    params: Record<string, number>,
    trackId?: string,
  ): void {
    if (target === 'master') {
      this.masterChain?.instances.get(pluginId)?.update(params);
      return;
    }
    if (!trackId) {
      return;
    }
    this.trackNodes.get(trackId)?.chain.instances.get(pluginId)?.update(params);
  }

  private disposeGraph(): void {
    if (this.endTimer !== null) {
      window.clearTimeout(this.endTimer);
      this.endTimer = null;
    }
    if (this.loopTimer !== null) {
      window.clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    for (const nodes of this.trackNodes.values()) {
      nodes.chain.dispose();
      nodes.automationGain.disconnect();
      nodes.fader.disconnect();
      nodes.panner.disconnect();
      nodes.analyser.disconnect();
      nodes.input.disconnect();
    }
    this.trackNodes.clear();
    this.scheduledTrackIds.clear();
    this.masterChain?.dispose();
    this.masterGain?.disconnect();
    this.masterAnalyser?.disconnect();
    this.masterInput?.disconnect();
    this.monitor?.dispose();
    this.monitor = null;
    this.masterChain = null;
    this.masterGain = null;
    this.masterAnalyser = null;
  }

  private scheduleWindow(project: Project, from: number, to: number, when: number): void {
    if (!this.ctx) {
      return;
    }
    const end = Math.min(to, getProjectDuration(project));
    if (end <= from + 0.005) {
      return;
    }
    for (const track of project.tracks) {
      const node = this.trackNodes.get(track.id);
      if (!node) {
        continue;
      }
      scheduleAutomation(node.automationGain.gain, track.automation, when, from, end);
      scheduleTrack(this.ctx, node.input, track, this.buffers, when, from, end);
    }
    if (project.metronome && this.metronomeGain) {
      scheduleMetronomeWindow(this.ctx, this.metronomeGain, project.bpm, from, end, when);
    }
  }

  async play(project: Project, fromPosition = 0): Promise<void> {
    await this.resume();
    this.stopInternal();
    this.project = project;
    const ctx = this.ensureContext();
    this.ensureGraph(project);
    const loopEnabled = project.loopEnabled && project.loopEnd > project.loopStart + 0.05;
    let position = Math.max(0, fromPosition);
    if (loopEnabled && position >= project.loopEnd - 0.01) {
      position = project.loopStart;
    }
    const projectEnd = getProjectDuration(project);
    const stopEnd = getPlaybackEnd(project);
    const firstEnd = loopEnabled ? project.loopEnd : projectEnd;
    const when = ctx.currentTime + 0.06;
    this.startCtxTime = when;
    this.startPosition = position;
    this.playing = true;
    this.scheduledTrackIds = new Set(project.tracks.map((track) => track.id));
    this.scheduleWindow(project, position, firstEnd, when);

    if (loopEnabled) {
      const loopLength = project.loopEnd - project.loopStart;
      // Queue loop iterations well ahead so timer throttling (background tabs) cannot leave gaps.
      const lookahead = 1.5;
      let nextWhen = when + Math.max(0.01, project.loopEnd - position);
      const scheduleNextLoop = () => {
        if (!this.playing || !this.ctx) {
          return;
        }
        while (nextWhen - this.ctx.currentTime < lookahead) {
          this.scheduleWindow(project, project.loopStart, project.loopEnd, nextWhen);
          nextWhen += loopLength;
        }
        const delay = Math.max(40, (nextWhen - this.ctx.currentTime - lookahead) * 1000);
        this.loopTimer = window.setTimeout(scheduleNextLoop, delay);
      };
      scheduleNextLoop();
    } else if (!this.recording) {
      const remaining = Math.max(0, stopEnd - position);
      this.endTimer = window.setTimeout(() => {
        if (!this.playing) {
          return;
        }
        this.stopInternal();
        this.startPosition = 0;
        this.onPlaybackEnd?.();
      }, remaining * 1000 + 120);
    }
  }

  private stopInternal(): void {
    this.playing = false;
    this.disposeGraph();
  }

  getPosition(audible = false): number {
    if (!this.playing || !this.ctx || !this.project) {
      return this.startPosition;
    }
    const timestamp = audible && typeof this.ctx.getOutputTimestamp === 'function'
      ? this.ctx.getOutputTimestamp()
      : null;
    const outputTime = timestamp?.contextTime;
    const clock = outputTime !== undefined && outputTime > 0 ? outputTime : this.ctx.currentTime;
    const elapsed = Math.max(0, clock - this.startCtxTime);
    const raw = this.startPosition + elapsed;
    if (this.recording) return raw;
    const loopEnabled = this.project.loopEnabled && this.project.loopEnd > this.project.loopStart + 0.05;
    if (loopEnabled && raw >= this.project.loopEnd) {
      const loopLength = this.project.loopEnd - this.project.loopStart;
      return this.project.loopStart + ((raw - this.project.loopEnd) % loopLength);
    }
    if (!loopEnabled) {
      return Math.min(raw, getPlaybackEnd(this.project));
    }
    return raw;
  }

  isPlaying(): boolean {
    return this.playing;
  }

  pause(): number {
    const position = this.getPosition();
    this.stopInternal();
    this.startPosition = position;
    return position;
  }

  stop(): void {
    this.stopRecording();
    this.stopInternal();
    this.startPosition = 0;
  }

  async seek(project: Project, position: number): Promise<void> {
    this.project = project;
    if (this.playing) {
      await this.play(project, position);
    } else {
      this.startPosition = Math.max(0, position);
    }
  }

  setPosition(position: number): void {
    this.startPosition = Math.max(0, position);
  }

  getTrackLevels(): Record<string, number> {
    const levels: Record<string, number> = {};
    for (const [trackId, nodes] of this.trackNodes) {
      levels[trackId] = this.playing ? rmsFromAnalyser(nodes.analyser) : 0;
    }
    return levels;
  }

  getMasterLevel(): number {
    if (!this.masterAnalyser || !this.playing) {
      return 0;
    }
    return rmsFromAnalyser(this.masterAnalyser);
  }

  getMasterAnalyser(): AnalyserNode | null {
    return this.masterAnalyser;
  }

  async previewNote(track: Track, pitch: number, duration = 0.32): Promise<void> {
    await this.resume();
    if (!this.ctx) {
      return;
    }
    const destination = this.trackNodes.get(track.id)?.input ?? this.masterInput;
    if (!destination) {
      return;
    }
    const when = this.ctx.currentTime + 0.01;
    if (track.type === 'drum') {
      triggerDrum(this.ctx, destination, pitch, when, 0.92);
    } else {
      scheduleSynthNote(this.ctx, destination, track.instrument ?? defaultInstrument(), pitch, when, duration, 0.86);
    }
  }

  async previewLoop(loop: LoopDefinition, bpm: number): Promise<void> {
    await this.resume();
    if (!this.ctx || !this.masterInput) {
      return;
    }
    this.stopPreview();
    const buffer = createLoopBuffer(this.ctx, loop, bpm);
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    source.buffer = buffer;
    gain.gain.value = 0.85;
    source.connect(gain).connect(this.masterInput);
    source.start();
    this.previewSource = source;
  }

  stopPreview(): void {
    if (this.previewSource) {
      try {
        this.previewSource.stop();
      } catch {
        // Source may have already ended.
      }
      this.previewSource.disconnect();
      this.previewSource = null;
    }
  }

  async startRecording(trackId: string, startPosition: number, projectId: string): Promise<void> {
    const token = ++this.recordingToken;
    await this.resume();
    if (token !== this.recordingToken) throw new DOMException('Recording cancelled', 'AbortError');
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error('Microphone recording is not supported in this browser.');
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
    if (token !== this.recordingToken) {
      stream.getTracks().forEach((track) => track.stop());
      throw new DOMException('Recording cancelled', 'AbortError');
    }
    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(stream);
      this.recordSource = this.ensureContext().createMediaStreamSource(stream);
      this.recordAnalyser = this.ensureContext().createAnalyser();
      this.recordAnalyser.fftSize = 2048;
      this.recordSource.connect(this.recordAnalyser);
    } catch (error) {
      stream.getTracks().forEach((track) => track.stop());
      this.recordSource?.disconnect();
      this.recordSource = null;
      this.recordAnalyser = null;
      throw error;
    }
    const chunks: Blob[] = [];
    recorder.ondataavailable = (event) => {
      if (event.data.size > 0) {
        chunks.push(event.data);
      }
    };
    recorder.onstop = async () => {
      const mimeType = recorder.mimeType || 'audio/webm';
      const blob = new Blob(chunks, { type: mimeType });
      stream.getTracks().forEach((track) => track.stop());
      if (this.mediaRecorder === recorder) {
        this.recordStream = null;
        this.mediaRecorder = null;
        this.recording = false;
      }
      if (!this.ctx || blob.size === 0) {
        this.onRecordingError?.();
        return;
      }
      try {
        const arrayBuffer = await blob.arrayBuffer();
        const audioBuffer = await this.ctx.decodeAudioData(arrayBuffer);
        this.onRecorded?.(audioBuffer, startPosition, trackId, projectId);
      } catch (error) {
        console.error('Unable to decode microphone recording', error);
        this.onRecordingError?.();
      }
    };
    this.mediaRecorder = recorder;
    this.recordStream = stream;
    this.recording = true;
    try {
      recorder.start(100);
      this.recordStartedAt = this.ensureContext().currentTime;
    } catch (error) {
      this.stopRecording();
      stream.getTracks().forEach((track) => track.stop());
      this.mediaRecorder = null;
      this.recordStream = null;
      throw error;
    }
  }

  getRecordingElapsed(): number | null {
    return this.recording && this.ctx ? Math.max(0, this.ctx.currentTime - this.recordStartedAt) : null;
  }

  getRecordingSnapshot(): { elapsed: number; peak: number } | null {
    if (!this.recording || !this.ctx || !this.recordAnalyser) return null;
    const data = new Float32Array(this.recordAnalyser.fftSize);
    this.recordAnalyser.getFloatTimeDomainData(data);
    let peak = 0;
    for (let index = 0; index < data.length; index += 1) peak = Math.max(peak, Math.abs(data[index]));
    return { elapsed: this.getRecordingElapsed() ?? 0, peak: Math.min(1, peak) };
  }

  stopRecording(): void {
    this.recordingToken += 1;
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    this.recordSource?.disconnect();
    this.recordSource = null;
    this.recordAnalyser?.disconnect();
    this.recordAnalyser = null;
    this.recordStream?.getTracks().forEach((track) => track.stop());
    this.recording = false;
  }
}

export const engine = new AudioEngine();
