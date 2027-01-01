import { defaultInstrument } from '../projectUtils';
import type { AudioClip, Project, Track } from '../types';
import { scheduleAutomation } from './automation';
import { buildEffectChain, setEffectTempo } from './effects';
import { scheduleSynthNote, triggerDrum } from './synth';
import { ensureWorklet } from './worklets';

function scheduleAudioClip(
  ctx: BaseAudioContext,
  destination: AudioNode,
  clip: AudioClip,
  buffer: AudioBuffer,
  when: number,
  startPosition: number,
  endPosition: number,
): void {
  const clipStart = clip.start;
  const clipEnd = clip.start + clip.duration;
  const windowStart = Math.max(clipStart, startPosition);
  const windowEnd = Math.min(clipEnd, endPosition);
  if (windowEnd <= windowStart + 0.005) {
    return;
  }
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  source.buffer = buffer;
  const offset = clip.offset + (windowStart - clipStart);
  const playDuration = windowEnd - windowStart;
  const whenOffset = when + (windowStart - startPosition);

  const baseGain = Math.max(0, clip.gain);
  const fadeIn = Math.min(clip.duration, Math.max(0, clip.fadeIn));
  const fadeOut = Math.min(clip.duration, Math.max(0, clip.fadeOut));
  const relativeStart = windowStart - clipStart;
  const relativeEnd = windowEnd - clipStart;
  const envelope = (time: number) => baseGain * Math.min(
    1, fadeIn > 0 ? time / fadeIn : 1, fadeOut > 0 ? (clip.duration - time) / fadeOut : 1,
  );
  const crossing = fadeIn && fadeOut ? clip.duration * fadeIn / (fadeIn + fadeOut) : 0;
  const points = [fadeIn, clip.duration - fadeOut, crossing, relativeEnd]
    .filter((time) => time > relativeStart && time <= relativeEnd)
    .sort((first, second) => first - second);
  gain.gain.setValueAtTime(Math.max(0, envelope(relativeStart)), whenOffset);
  for (const point of points) {
    gain.gain.linearRampToValueAtTime(Math.max(0, envelope(point)), whenOffset + point - relativeStart);
  }

  source.connect(gain).connect(destination);
  source.start(whenOffset, Math.max(0, offset), playDuration);
}

function scheduleMidiClip(
  ctx: BaseAudioContext,
  destination: AudioNode,
  track: Track,
  clip: Extract<Track['clips'][number], { kind: 'midi' }>,
  when: number,
  startPosition: number,
  endPosition: number,
): void {
  const clipStart = clip.start;
  const clipEnd = clip.start + clip.duration;
  const windowStart = Math.max(clipStart, startPosition);
  const windowEnd = Math.min(clipEnd, endPosition);
  if (windowEnd <= windowStart + 0.005) {
    return;
  }
  const instrument = track.instrument ?? defaultInstrument();
  for (const note of clip.notes) {
    const noteStart = clipStart + note.start;
    const noteEnd = noteStart + note.duration;
    if (noteEnd <= windowStart || noteStart >= windowEnd) {
      continue;
    }
    const playStart = Math.max(noteStart, windowStart);
    const playEnd = Math.min(noteEnd, windowEnd);
    const noteDuration = playEnd - playStart;
    if (noteDuration <= 0.012) {
      continue;
    }
    const whenTime = when + (playStart - startPosition);
    if (track.type === 'drum') {
      triggerDrum(ctx, destination, note.pitch, whenTime, note.velocity);
    } else {
      scheduleSynthNote(ctx, destination, instrument, note.pitch, whenTime, noteDuration, note.velocity);
    }
  }
}

export function scheduleTrack(
  ctx: BaseAudioContext,
  destination: AudioNode,
  track: Track,
  buffers: Map<string, AudioBuffer>,
  when: number,
  startPosition: number,
  endPosition: number,
): void {
  for (const clip of track.clips) {
    if (clip.kind === 'audio') {
      const buffer = buffers.get(clip.bufferId);
      if (buffer) {
        scheduleAudioClip(ctx, destination, clip, buffer, when, startPosition, endPosition);
      }
    } else {
      scheduleMidiClip(ctx, destination, track, clip, when, startPosition, endPosition);
    }
  }
}

export function getExportContentEnd(project: Project, buffers: Map<string, AudioBuffer>): number {
  const soloActive = project.tracks.some((track) => track.solo);
  let end = 0;
  for (const track of project.tracks) {
    if (track.mute || (soloActive && !track.solo) || track.volume <= 0) continue;
    for (const clip of track.clips) {
      if (clip.kind === 'audio') {
        const buffer = buffers.get(clip.bufferId);
        if (!buffer || clip.gain <= 0) continue;
        const available = Math.max(0, buffer.duration - clip.offset);
        if (available > 0) end = Math.max(end, clip.start + Math.min(clip.duration, available));
      } else {
        for (const note of clip.notes) {
          if (note.velocity <= 0 || note.start >= clip.duration || note.start + note.duration <= 0) continue;
          end = Math.max(end, clip.start + Math.min(clip.duration, note.start + note.duration));
        }
      }
    }
  }
  return end;
}

export function trimExportTail(buffer: AudioBuffer, contentEnd: number): AudioBuffer {
  const minimumLength = Math.min(buffer.length, Math.ceil(contentEnd * buffer.sampleRate));
  const channels = Array.from({ length: buffer.numberOfChannels }, (_, index) => buffer.getChannelData(index));
  const threshold = 0.0001;
  let lastAudible = buffer.length - 1;
  while (lastAudible >= minimumLength && channels.every((channel) => Math.abs(channel[lastAudible]) < threshold)) {
    lastAudible -= 1;
  }
  const padding = Math.ceil(buffer.sampleRate * 0.05);
  const length = lastAudible < minimumLength
    ? minimumLength
    : Math.min(buffer.length, lastAudible + 1 + padding);
  if (length >= buffer.length) return buffer;
  const trimmed = new AudioBuffer({ length: Math.max(1, length), numberOfChannels: buffer.numberOfChannels, sampleRate: buffer.sampleRate });
  channels.forEach((channel, index) => trimmed.copyToChannel(channel.subarray(0, length), index));
  return trimmed;
}

export async function renderProjectToBuffer(
  project: Project,
  buffers: Map<string, AudioBuffer>,
  options: { sampleRate?: number; tailSeconds?: number; trackIds?: string[] } = {},
): Promise<AudioBuffer> {
  const sampleRate = options.sampleRate ?? 44100;
  const tailSeconds = options.tailSeconds ?? 2.5;
  const contentEnd = getExportContentEnd(project, buffers);
  if (contentEnd <= 0) throw new Error('No audible clips to export');
  setEffectTempo(project.bpm);
  const duration = contentEnd + Math.max(0, tailSeconds);
  const ctx = new OfflineAudioContext(2, Math.ceil(duration * sampleRate), sampleRate);
  await ensureWorklet(ctx);
  const masterInput = ctx.createGain();
  const masterChain = buildEffectChain(ctx, project.masterPlugins);
  const masterGain = ctx.createGain();
  masterGain.gain.value = project.masterVolume;
  masterInput.connect(masterChain.input);
  masterChain.output.connect(masterGain).connect(ctx.destination);

  const soloActive = project.tracks.some((track) => track.solo);
  const allowedTrackIds = options.trackIds ? new Set(options.trackIds) : null;

  project.tracks.forEach((track) => {
    if (allowedTrackIds && !allowedTrackIds.has(track.id)) {
      return;
    }
    const input = ctx.createGain();
    const chain = buildEffectChain(ctx, track.plugins);
    const automationGain = ctx.createGain();
    const fader = ctx.createGain();
    const panner = ctx.createStereoPanner();
    input.connect(chain.input);
    chain.output.connect(automationGain).connect(fader).connect(panner).connect(masterInput);
    const muted = track.mute || (soloActive && !track.solo);
    fader.gain.value = muted ? 0 : track.volume;
    panner.pan.value = track.pan;
    scheduleAutomation(automationGain.gain, track.automation, 0, 0, duration);
    scheduleTrack(ctx, input, track, buffers, 0, 0, duration);
  });

  return trimExportTail(await ctx.startRendering(), contentEnd);
}
