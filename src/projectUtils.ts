import { CLIP_COLORS, INSTRUMENT_PRESETS, TRACK_COLORS, clamp } from './constants';
import type { Clip, MidiClip, Project, SnapValue, Track } from './types';

export function getClipEnd(clip: Clip): number {
  return clip.start + clip.duration;
}

export function getTrackEnd(track: Track): number {
  return track.clips.reduce((maximum, clip) => Math.max(maximum, getClipEnd(clip)), 0);
}

export function getContentEnd(project: Project): number {
  return project.tracks.reduce((maximum, track) => Math.max(maximum, getTrackEnd(track)), 0);
}

export function getProjectDuration(project: Project): number {
  return Math.max(8, getContentEnd(project), project.loopEnd);
}

// The span the transport actually plays through: the loop region while looping,
// otherwise the end of the audible clips. Keeping this separate from
// getProjectDuration stops the seek bar from running past the music (and from
// wrapping back to the start before the bar is full).
export function getPlaybackEnd(project: Project): number {
  if (project.loopEnabled && project.loopEnd > project.loopStart + 0.05) {
    return project.loopEnd;
  }
  const contentEnd = getContentEnd(project);
  return contentEnd > 0.05 ? contentEnd : getProjectDuration(project);
}

export function getBarDuration(bpm: number): number {
  return (4 * 60) / Math.max(30, bpm);
}

export function getBeatDuration(bpm: number): number {
  return 60 / Math.max(30, bpm);
}

export function getStepDuration(bpm: number): number {
  return 15 / Math.max(30, bpm);
}

export function getSnapSeconds(snap: SnapValue, bpm: number): number {
  switch (snap) {
    case 'bar':
      return getBarDuration(bpm);
    case '1/4':
      return getBeatDuration(bpm);
    case '1/8':
      return getBeatDuration(bpm) / 2;
    case '1/16':
      return getBeatDuration(bpm) / 4;
    case 'off':
    default:
      return 0;
  }
}

export function snapTime(time: number, snap: SnapValue, bpm: number): number {
  const grid = getSnapSeconds(snap, bpm);
  if (grid <= 0) {
    return Math.max(0, time);
  }
  return Math.max(0, Math.round(time / grid) * grid);
}

export function trackColor(index: number): string {
  return TRACK_COLORS[index % TRACK_COLORS.length];
}

export function clipColor(index: number): string {
  return CLIP_COLORS[index % CLIP_COLORS.length];
}

export function defaultInstrument() {
  return { ...INSTRUMENT_PRESETS['Neon Keys'] };
}

export function createEmptyMidiClip(trackId: string, start: number, duration: number, color: string, name = 'MIDI Region'): MidiClip {
  return {
    id: `clip_${Math.random().toString(36).slice(2, 10)}`,
    kind: 'midi',
    trackId,
    name,
    start,
    duration,
    notes: [],
    color,
  };
}

export function getSelectedClip(project: Project, clipId: string | null): { track: Track; clip: Clip } | null {
  if (!clipId) {
    return null;
  }
  for (const track of project.tracks) {
    const clip = track.clips.find((item) => item.id === clipId);
    if (clip) {
      return { track, clip };
    }
  }
  return null;
}

export function getSelectedTrack(project: Project, trackId: string | null): Track | null {
  if (!trackId) {
    return null;
  }
  return project.tracks.find((track) => track.id === trackId) ?? null;
}

export function clampVolume(volume: number): number {
  return clamp(volume, 0, 1.5);
}

export function getNoteName(pitch: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return `${names[pitch % 12]}${Math.floor(pitch / 12) - 1}`;
}
