import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Activity,
  AudioWaveform,
  ChevronDown,
  ChevronUp,
  Copy,
  Drum,
  Ellipsis,
  Minus,
  Piano,
  Plus,
  ScanLine,
  Scissors,
  ScissorsLineDashed,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { KEYS, SCALES, clamp } from '../constants';
import { engine } from '../audio/engine';
import { computeWaveform } from '../audio/waveform';
import {
  getBarDuration,
  getProjectDuration,
  getStepDuration,
  snapTime,
} from '../projectUtils';
import { useStudio } from '../store/useStudio';
import type { AudioClip, Clip, MidiClip, SnapValue, Track } from '../types';

const SNAP_OPTIONS: { value: SnapValue; label: string }[] = [
  { value: 'bar', label: '1 Bar' },
  { value: '1/4', label: '1/4' },
  { value: '1/8', label: '1/8' },
  { value: '1/16', label: '1/16' },
  { value: 'off', label: 'Off' },
];

const TRACK_HEADER_WIDTH = 224;
const TRACK_ROW_HEIGHT = 88;

function findClipInProject(project: ReturnType<typeof useStudio.getState>['project'], clipId: string): { track: Track; clip: Clip } | null {
  for (const track of project.tracks) {
    const clip = track.clips.find((item) => item.id === clipId);
    if (clip) {
      return { track, clip };
    }
  }
  return null;
}

const waveformCache = new WeakMap<AudioBuffer, number[]>();
const waveformNormCache = new WeakMap<AudioBuffer, number>();

function RecordingPreview({ start, zoom }: { start: number; zoom: number }) {
  const [preview, setPreview] = useState<{ elapsed: number; peak: number; points: { time: number; peak: number }[] } | null>(null);
  const points = useRef<{ time: number; peak: number }[]>([]);
  useEffect(() => {
    let frame = 0;
    let lastUpdate = 0;
    const update = (timestamp: number) => {
      if (timestamp - lastUpdate >= 100) {
        const snapshot = engine.getRecordingSnapshot();
        if (snapshot) {
          points.current.push({ time: snapshot.elapsed, peak: snapshot.peak });
          if (points.current.length > 2400) points.current = points.current.filter((_, index) => index % 2 === 0);
          setPreview({ ...snapshot, points: [...points.current] });
        }
        lastUpdate = timestamp;
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, []);
  const elapsed = preview?.elapsed ?? 0;
  return (
    <div className="recording-preview" style={{ left: start * zoom, width: Math.max(28, elapsed * zoom) }} aria-label={preview ? `Recording ${elapsed.toFixed(1)} seconds` : 'Waiting for microphone'}>
      <div className="recording-preview-label"><span className="recording-preview-dot" />{preview ? `REC ${elapsed.toFixed(1)}s${preview.peak < 0.005 ? ' · quiet input' : ''}` : 'Waiting for microphone…'}</div>
      {preview && <svg className="recording-waveform" viewBox={`0 0 ${Math.max(0.01, elapsed)} 100`} preserveAspectRatio="none" aria-hidden="true">
        {preview.points.map((point, index) => <line key={index} x1={point.time} x2={point.time} y1={50 - point.peak * 46} y2={50 + point.peak * 46} />)}
      </svg>}
    </div>
  );
}

const WAVEFORM_BAR_PX = 3;

function ClipWaveform({
  clip,
  displayOffset,
  displayDuration,
  zoom,
}: {
  clip: AudioClip;
  displayOffset: number;
  displayDuration: number;
  zoom: number;
}) {
  const buffer = engine.getBuffer(clip.bufferId);
  let waveform = buffer ? waveformCache.get(buffer) : undefined;
  if (buffer && !waveform) {
    const targetBuckets = Math.min(8192, Math.max(1024, Math.ceil(buffer.duration * 72)));
    waveform = computeWaveform(buffer, targetBuckets);
    waveformCache.set(buffer, waveform);
  }
  let norm = buffer ? waveformNormCache.get(buffer) : undefined;
  if (waveform && buffer && norm === undefined) {
    let loudest = 0;
    for (let i = 0; i < waveform.length; i += 1) {
      if (waveform[i] > loudest) loudest = waveform[i];
    }
    norm = loudest > 0.05 ? Math.min(3, 0.92 / loudest) : 1;
    waveformNormCache.set(buffer, norm);
  }

  const pxWidth = Math.max(1, displayDuration * zoom);
  const offsetPx = Math.max(0, displayOffset * zoom);

  if (!waveform || !buffer || buffer.duration <= 0) {
    return null;
  }

  const fullPx = Math.max(1, buffer.duration * zoom);
  const totalBars = Math.max(1, Math.ceil(fullPx / WAVEFORM_BAR_PX));
  const firstBar = Math.max(0, Math.floor(offsetPx / WAVEFORM_BAR_PX));
  const lastBar = Math.min(totalBars - 1, Math.ceil((offsetPx + pxWidth) / WAVEFORM_BAR_PX));
  const gainScale = clamp(clip.gain, 0, 2) * (norm ?? 1);

  const topPoints: string[] = [];
  const bottomPoints: string[] = [];
  const coreTopPoints: string[] = [];
  const coreBottomPoints: string[] = [];
  for (let bar = firstBar; bar <= lastBar; bar += 1) {
    const barStartSec = (bar * WAVEFORM_BAR_PX) / zoom;
    const barEndSec = ((bar + 1) * WAVEFORM_BAR_PX) / zoom;
    const startIdx = Math.floor((barStartSec / buffer.duration) * waveform.length);
    const endIdx = Math.max(startIdx + 1, Math.ceil((barEndSec / buffer.duration) * waveform.length));
    let peak = 0;
    const clampedStart = Math.max(0, startIdx);
    const clampedEnd = Math.min(waveform.length, endIdx);
    for (let pos = clampedStart; pos < clampedEnd; pos += 1) {
      if (waveform[pos] > peak) {
        peak = waveform[pos];
      }
    }
    const amp = Math.min(1, peak * gainScale) * 50;
    const x = bar * WAVEFORM_BAR_PX + WAVEFORM_BAR_PX * 0.5;
    const amplitude = Math.max(2.2, amp);
    const core = Math.max(1.2, amplitude * 0.42);
    topPoints.push(`${x} ${50 - amplitude}`);
    bottomPoints.push(`${x} ${50 + amplitude}`);
    coreTopPoints.push(`${x} ${50 - core}`);
    coreBottomPoints.push(`${x} ${50 + core}`);
  }

  const waveformPath = topPoints.length > 0
    ? `M ${topPoints.join(' L ')} L ${bottomPoints.reverse().join(' L ')} Z`
    : '';
  const corePath = coreTopPoints.length > 0
    ? `M ${coreTopPoints.join(' L ')} L ${coreBottomPoints.reverse().join(' L ')} Z`
    : '';

  return (
    <svg
      className="clip-waveform"
      style={{ width: `${pxWidth}px` }}
      viewBox={`${offsetPx} 0 ${pxWidth} 100`}
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      {waveformPath && <path className="clip-waveform-envelope" d={waveformPath} />}
      {corePath && <path className="clip-waveform-core" d={corePath} />}
    </svg>
  );
}

function ClipMidiPreview({
  clip,
  displayDuration,
  zoom,
}: {
  clip: MidiClip;
  displayDuration: number;
  zoom: number;
}) {
  if (clip.notes.length === 0) {
    return <div className="clip-empty-notes">Empty MIDI region</div>;
  }
  const pitches = clip.notes.map((note) => note.pitch);
  const minPitch = Math.min(...pitches);
  const maxPitch = Math.max(...pitches);
  const range = Math.max(1, maxPitch - minPitch);
  return (
    <div className="clip-midi-preview" aria-hidden="true">
      {clip.notes
        .filter((note) => note.start < displayDuration)
        .slice(0, 180)
        .map((note) => {
          const leftPx = Math.max(0, note.start * zoom);
          const visibleDur = Math.max(0, Math.min(note.duration, displayDuration - note.start));
          const widthPx = Math.max(2, visibleDur * zoom);
          const bottom = ((note.pitch - minPitch) / range) * 78 + 4;
          return (
            <span
              key={note.id}
              style={{
                left: `${leftPx}px`,
                width: `${widthPx}px`,
                bottom: `${bottom}%`,
              }}
            />
          );
        })}
    </div>
  );
}

interface ClipViewProps {
  clip: Clip;
  track: Track;
  displayStart: number;
  displayDuration: number;
  displayOffset: number;
  selected: boolean;
  dragging: boolean;
  isPreview?: boolean;
  zoom: number;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>, clip: Clip, track: Track) => void;
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onContextMenu: (event: React.MouseEvent<HTMLDivElement>, clip: Clip, track: Track) => void;
  onResizePointerDown: (event: ReactPointerEvent<HTMLDivElement>, clip: Clip) => void;
  onTrimPointerDown: (event: ReactPointerEvent<HTMLDivElement>, clip: Clip) => void;
  onResizePointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void;
  onResizePointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void;
  fadePreview: { clipId: string; fadeIn: number; fadeOut: number } | null;
  onFadeStart: (event: ReactPointerEvent<HTMLButtonElement>, clip: AudioClip, edge: 'in' | 'out') => void;
  onFadeMove: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onFadeEnd: (event: ReactPointerEvent<HTMLButtonElement>) => void;
  onFadeKey: (event: ReactKeyboardEvent<HTMLButtonElement>, clip: AudioClip, edge: 'in' | 'out') => void;
}

function ClipView({
  clip,
  track,
  displayStart,
  displayDuration,
  displayOffset,
  selected,
  dragging,
  isPreview = false,
  zoom,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onContextMenu,
  onResizePointerDown,
  onTrimPointerDown,
  onResizePointerMove,
  onResizePointerUp,
  fadePreview,
  onFadeStart,
  onFadeMove,
  onFadeEnd,
  onFadeKey,
}: ClipViewProps) {
  const color = clip.color || track.color;
  const Icon = clip.kind === 'audio' ? AudioWaveform : track.type === 'drum' ? Drum : Piano;
  return (
    <div
      className={`timeline-clip ${selected ? 'is-selected' : ''} ${dragging ? 'is-dragging' : ''} ${isPreview ? 'is-drag-preview' : ''} ${clip.kind}`}
      style={
        {
          left: displayStart * zoom,
          width: Math.max(18, displayDuration * zoom),
          '--clip-color': color,
        } as CSSProperties
      }
      onPointerDown={(event) => onPointerDown(event, clip, track)}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onContextMenu={(event) => onContextMenu(event, clip, track)}
      title={`${clip.name} — drag to move, drag the right edge to resize`}
    >
      <div className="clip-header">
        <Icon size={11} />
        <span>{clip.name}</span>
        {clip.kind === 'audio' && clip.loopId && <em>LOOP</em>}
      </div>
      {clip.kind === 'audio' ? (
        <ClipWaveform clip={clip} displayOffset={displayOffset} displayDuration={displayDuration} zoom={zoom} />
      ) : (
        <ClipMidiPreview clip={clip} displayDuration={displayDuration} zoom={zoom} />
      )}
      {clip.kind === 'audio' && (() => {
        const safeDuration = Math.max(0.05, displayDuration);
        const fadeIn = Math.min(safeDuration, fadePreview?.clipId === clip.id ? fadePreview.fadeIn : clip.fadeIn);
        const fadeOut = Math.min(safeDuration, fadePreview?.clipId === clip.id ? fadePreview.fadeOut : clip.fadeOut);
        const inPercent = clamp((fadeIn / safeDuration) * 100, 0, 100);
        const outPercent = clamp((fadeOut / safeDuration) * 100, 0, 100);
        return <>
          <svg className="clip-fade-overlay" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {fadeIn > 0 && <path d={`M 0 100 L ${inPercent} 0`} />}
            {fadeOut > 0 && <path d={`M ${100 - outPercent} 0 L 100 100`} />}
          </svg>
          <button className="clip-fade-handle" style={{ left: `clamp(10px, ${inPercent}%, calc(100% - 10px))` }} aria-label={`Fade in ${fadeIn.toFixed(2)} seconds`} title="Drag to adjust fade in" onPointerDown={(event) => onFadeStart(event, clip, 'in')} onPointerMove={onFadeMove} onPointerUp={onFadeEnd} onPointerCancel={onFadeEnd} onKeyDown={(event) => onFadeKey(event, clip, 'in')} />
          <button className="clip-fade-handle" style={{ left: `clamp(10px, ${100 - outPercent}%, calc(100% - 10px))` }} aria-label={`Fade out ${fadeOut.toFixed(2)} seconds`} title="Drag to adjust fade out" onPointerDown={(event) => onFadeStart(event, clip, 'out')} onPointerMove={onFadeMove} onPointerUp={onFadeEnd} onPointerCancel={onFadeEnd} onKeyDown={(event) => onFadeKey(event, clip, 'out')} />
        </>;
      })()}
      {clip.kind === 'audio' && <div className="clip-resize-handle clip-trim-start" onPointerDown={(event) => onTrimPointerDown(event, clip)} onPointerMove={onResizePointerMove} onPointerUp={onResizePointerUp} onPointerCancel={onResizePointerUp} title="Drag to trim clip start" />}
      <div
        className="clip-resize-handle"
        onPointerDown={(event) => onResizePointerDown(event, clip)}
        onPointerMove={onResizePointerMove}
        onPointerUp={onResizePointerUp}
        onPointerCancel={onResizePointerUp}
        title="Drag to resize clip"
      />
    </div>
  );
}

function TrackNameInput({
  trackId,
  name,
  onRename,
}: {
  trackId: string;
  name: string;
  onRename: (trackId: string, name: string) => void;
}) {
  const [draft, setDraft] = useState(name);
  const cancelRename = useRef(false);

  useEffect(() => {
    setDraft(name);
  }, [name]);

  const commit = () => {
    if (cancelRename.current) {
      cancelRename.current = false;
      return;
    }
    const trimmed = draft.trim();
    if (trimmed && trimmed !== name) {
      onRename(trackId, trimmed);
    } else if (!trimmed) {
      setDraft(name);
    }
  };

  return (
    <input
      className="track-name-input"
      value={draft}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          event.currentTarget.blur();
        } else if (event.key === 'Escape') {
          cancelRename.current = true;
          setDraft(name);
          event.currentTarget.blur();
        }
      }}
      onPointerDown={(event) => event.stopPropagation()}
      aria-label={`Rename ${name}`}
      spellCheck={false}
    />
  );
}

const NEW_TRACK_DROP_ID = '__new_track__';

export function Arrangement() {
  const project = useStudio((state) => state.project);
  const selectedTrackId = useStudio((state) => state.selectedTrackId);
  const selectedClipId = useStudio((state) => state.selectedClipId);
  const playhead = useStudio((state) => state.playhead);
  const isPlaying = useStudio((state) => state.isPlaying);
  const isRecording = useStudio((state) => state.isRecording);
  const recordingTrackId = useStudio((state) => state.recordingTrackId);
  const recordingStartPosition = useStudio((state) => state.recordingStartPosition);
  const zoom = useStudio((state) => state.zoom);
  const setZoom = useStudio((state) => state.setZoom);
  const setBpm = useStudio((state) => state.setBpm);
  const setKey = useStudio((state) => state.setKey);
  const setScale = useStudio((state) => state.setScale);
  const setSnap = useStudio((state) => state.setSnap);
  const setPlayhead = useStudio((state) => state.setPlayhead);
  const setLoopRange = useStudio((state) => state.setLoopRange);
  const selectTrack = useStudio((state) => state.selectTrack);
  const selectClip = useStudio((state) => state.selectClip);
  const addAudioTrack = useStudio((state) => state.addAudioTrack);
  const addMidiTrack = useStudio((state) => state.addMidiTrack);
  const addDrumTrack = useStudio((state) => state.addDrumTrack);
  const removeTrack = useStudio((state) => state.removeTrack);
  const duplicateTrack = useStudio((state) => state.duplicateTrack);
  const duplicateClip = useStudio((state) => state.duplicateClip);
  const trackControlsCollapsed = useStudio((state) => state.trackControlsCollapsed);
  const toggleTrackControls = useStudio((state) => state.toggleTrackControls);
  const toggleMute = useStudio((state) => state.toggleMute);
  const toggleSolo = useStudio((state) => state.toggleSolo);
  const toggleArm = useStudio((state) => state.toggleArm);
  const setTrackVolume = useStudio((state) => state.setTrackVolume);
  const renameTrack = useStudio((state) => state.renameTrack);
  const setBottomTab = useStudio((state) => state.setBottomTab);
  const moveClip = useStudio((state) => state.moveClip);
  const resizeClip = useStudio((state) => state.resizeClip);
  const trimClipStart = useStudio((state) => state.trimClipStart);
  const deleteClip = useStudio((state) => state.deleteClip);
  const splitAudioClip = useStudio((state) => state.splitAudioClip);
  const silenceAudioRange = useStudio((state) => state.silenceAudioRange);
  const setClipFade = useStudio((state) => state.setClipFade);
  const setClipGain = useStudio((state) => state.setClipGain);
  const reduceTrackNoise = useStudio((state) => state.reduceTrackNoise);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const rulerRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    clipId: string;
    startX: number;
    startY: number;
    originalStart: number;
    originalTrackId: string;
    targetTrackId: string;
    newStart: number;
    moved: boolean;
  } | null>(null);
  const resizeRef = useRef<{
    clipId: string;
    startX: number;
    originalDuration: number;
    newDuration: number;
    originalStart: number;
    minStart: number;
    maxDuration: number;
    left: boolean;
  } | null>(null);
  const seekRef = useRef<{ pointerId: number; clientX: number; frame: number; lastTimestamp: number; lastTime: number | null } | null>(null);
  const fadeRef = useRef<{ clipId: string; startX: number; edge: 'in' | 'out'; fadeIn: number; fadeOut: number; duration: number; nextIn: number; nextOut: number } | null>(null);
  const longPressRef = useRef<number | null>(null);
  const longPressPoint = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggered = useRef(false);
  const loopDragRef = useRef<'start' | 'end' | null>(null);
  const [dragPreview, setDragPreview] = useState<{ clipId: string; targetTrackId: string; start: number; snapEdge?: number } | null>(null);
  const [resizePreview, setResizePreview] = useState<{ clipId: string; duration: number; left: boolean } | null>(null);
  const [rangeStart, setRangeStart] = useState<number | null>(null);
  const [rangeEnd, setRangeEnd] = useState<number | null>(null);
  const [fadePreview, setFadePreview] = useState<{ clipId: string; fadeIn: number; fadeOut: number } | null>(null);
  const [trackMenu, setTrackMenu] = useState<{ trackId: string; clipId?: string; time?: number; x: number; y: number; touch: boolean } | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [bpmDraft, setBpmDraft] = useState(String(project.bpm));
  const selectedAudio = selectedClipId ? findClipInProject(project, selectedClipId)?.clip : null;
  const audioClip = selectedAudio?.kind === 'audio' ? selectedAudio : null;

  useEffect(() => { setBpmDraft(String(project.bpm)); }, [project.bpm]);

  const commitBpm = () => {
    const parsed = Number.parseFloat(bpmDraft);
    if (Number.isFinite(parsed)) {
      const next = clamp(parsed, 40, 240);
      setBpm(next);
      setBpmDraft(String(next));
    } else {
      setBpmDraft(String(project.bpm));
    }
  };

  useEffect(() => { setRangeStart(null); setRangeEnd(null); }, [selectedClipId]);
  useEffect(() => () => { if (seekRef.current) cancelAnimationFrame(seekRef.current.frame); }, []);

  const closeLongPress = () => { if (longPressRef.current !== null) window.clearTimeout(longPressRef.current); longPressRef.current = null; };
  useEffect(() => () => closeLongPress(), []);
  useEffect(() => {
    if (!trackMenu) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setTrackMenu(null); };
    const closeOnResize = () => setTrackMenu(null);
    window.addEventListener('keydown', close);
    window.addEventListener('resize', closeOnResize);
    return () => {
      window.removeEventListener('keydown', close);
      window.removeEventListener('resize', closeOnResize);
    };
  }, [trackMenu]);

  const openTrackMenu = (trackId: string, x: number, y: number, clipId?: string, time?: number, touch = false) => {
    selectTrack(trackId);
    setTrackMenu({
      trackId,
      clipId,
      time,
      touch: touch || window.matchMedia('(max-width: 960px) and (pointer: coarse), (max-width: 560px)').matches,
      x,
      y,
    });
  };

  const timeAtClientX = (node: Element | null, clientX: number): number | undefined => {
    const rect = node?.closest('.track-lane')?.getBoundingClientRect();
    if (!rect) {
      return undefined;
    }
    return Math.max(0, (clientX - rect.left) / zoom);
  };

  const handleClipContextMenu: ClipViewProps['onContextMenu'] = (event, clip, track) => {
    event.preventDefault();
    event.stopPropagation();
    if ((event.nativeEvent as PointerEvent).pointerType === 'touch' || longPressTriggered.current) return;
    closeLongPress();
    selectClip(clip.id);
    openTrackMenu(track.id, event.clientX, event.clientY, clip.id, timeAtClientX(event.currentTarget, event.clientX));
  };

  const startFade = (event: ReactPointerEvent<HTMLButtonElement>, clip: AudioClip, edge: 'in' | 'out') => {
    event.stopPropagation(); event.preventDefault();
    selectClip(clip.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    fadeRef.current = { clipId: clip.id, startX: event.clientX, edge, fadeIn: clip.fadeIn, fadeOut: clip.fadeOut, duration: clip.duration, nextIn: clip.fadeIn, nextOut: clip.fadeOut };
  };
  const moveFade = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const fade = fadeRef.current;
    if (!fade) return;
    const delta = (event.clientX - fade.startX) / zoom;
    if (fade.edge === 'in') fade.nextIn = clamp(fade.fadeIn + delta, 0, Math.min(5, fade.duration));
    else fade.nextOut = clamp(fade.fadeOut - delta, 0, Math.min(5, fade.duration));
    setFadePreview({ clipId: fade.clipId, fadeIn: fade.nextIn, fadeOut: fade.nextOut });
  };
  const endFade = (event: ReactPointerEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    const fade = fadeRef.current;
    fadeRef.current = null;
    setFadePreview(null);
    if (fade && (fade.fadeIn !== fade.nextIn || fade.fadeOut !== fade.nextOut)) setClipFade(fade.clipId, fade.nextIn, fade.nextOut);
  };
  const fadeKey = (event: ReactKeyboardEvent<HTMLButtonElement>, clip: AudioClip, edge: 'in' | 'out') => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault(); event.stopPropagation();
    const delta = event.key === 'ArrowRight' ? 0.1 : -0.1;
    if (edge === 'in') setClipFade(clip.id, clamp(clip.fadeIn + delta, 0, Math.min(5, clip.duration)), clip.fadeOut);
    else setClipFade(clip.id, clip.fadeIn, clamp(clip.fadeOut - delta, 0, Math.min(5, clip.duration)));
  };

  const barDuration = getBarDuration(project.bpm);
  const projectDuration = getProjectDuration(project);
  const timelineSeconds = Math.max(projectDuration + barDuration * 4, isRecording ? playhead + barDuration * 4 : 0, 24);
  const timelineWidth = timelineSeconds * zoom;
  const barCount = Math.max(1, Math.ceil(timelineSeconds / barDuration) + 1);
  const draggedClipInfo = useMemo(
    () => (dragPreview ? findClipInProject(project, dragPreview.clipId) : null),
    [dragPreview, project],
  );

  useEffect(() => {
    if (!isPlaying || !scrollRef.current || seekRef.current) {
      return;
    }
    const scroll = scrollRef.current;
    const headerWidth =
      scroll.querySelector<HTMLElement>('.ruler-corner')?.getBoundingClientRect().width ?? TRACK_HEADER_WIDTH;
    const visibleWidth = Math.max(1, scroll.clientWidth - headerWidth);
    const x = headerWidth + playhead * zoom - scroll.scrollLeft;
    if (x > headerWidth + visibleWidth * 0.85) {
      scroll.scrollLeft = Math.max(0, playhead * zoom - visibleWidth * 0.5);
    } else if (x < headerWidth + visibleWidth * 0.15) {
      scroll.scrollLeft = Math.max(0, playhead * zoom - visibleWidth * 0.15);
    }
  }, [isPlaying, playhead, zoom]);

  useEffect(() => {
    // Page zoom stays off everywhere; the timeline is the only surface that zooms.
    const zoomTimeline = (nextZoom: number, clientX: number, timeline: HTMLElement) => {
      const state = useStudio.getState();
      const clamped = clamp(nextZoom, 36, 220);
      if (Math.abs(clamped - state.zoom) < 0.01) {
        return;
      }
      const bounds = timeline.getBoundingClientRect();
      const headerWidth =
        timeline.querySelector<HTMLElement>('.ruler-corner')?.getBoundingClientRect().width ??
        TRACK_HEADER_WIDTH;
      const pointerOffset = clientX - bounds.left;
      const anchorTime = Math.max(0, pointerOffset + timeline.scrollLeft - headerWidth) / state.zoom;
      state.setZoom(clamped);
      const keepAnchor = () => {
        timeline.scrollLeft = Math.max(0, anchorTime * clamped + headerWidth - pointerOffset);
      };
      requestAnimationFrame(() => {
        keepAnchor();
        requestAnimationFrame(keepAnchor);
      });
    };

    const timelineAt = (target: EventTarget | null): HTMLElement | null => {
      const node = target instanceof Element ? target.closest('.arrangement-scroll') : null;
      return node instanceof HTMLElement ? node : null;
    };

    let pinch: { distance: number; zoom: number } | null = null;
    const spread = (touches: TouchList) =>
      Math.hypot(touches[0].clientX - touches[1].clientX, touches[0].clientY - touches[1].clientY);
    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length > 1) {
        closeLongPress();
        if (dragRef.current) {
          dragRef.current = null;
          setDragPreview(null);
        }
      }
      pinch =
        event.touches.length === 2
          ? { distance: spread(event.touches), zoom: useStudio.getState().zoom }
          : null;
    };
    const onTouchMove = (event: TouchEvent) => {
      if (event.touches.length < 2) {
        return;
      }
      event.preventDefault();
      if (!pinch || pinch.distance < 12) {
        return;
      }
      const timeline = timelineAt(event.target);
      if (!timeline) {
        return;
      }
      const center = (event.touches[0].clientX + event.touches[1].clientX) / 2;
      zoomTimeline(pinch.zoom * (spread(event.touches) / pinch.distance), center, timeline);
    };
    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length < 2) {
        pinch = null;
      }
    };
    const onWheel = (event: WheelEvent) => {
      if (!event.ctrlKey && !event.metaKey) {
        return;
      }
      // Swallow the browser's own zoom, then zoom the timeline when the pointer is over it.
      event.preventDefault();
      const timeline = timelineAt(event.target);
      if (!timeline) {
        return;
      }
      zoomTimeline(useStudio.getState().zoom * Math.exp(-event.deltaY * 0.0018), event.clientX, timeline);
    };
    const blockPageZoom = (event: Event) => event.preventDefault();

    document.addEventListener('touchstart', onTouchStart, { passive: true });
    document.addEventListener('touchmove', onTouchMove, { passive: false });
    document.addEventListener('touchend', onTouchEnd);
    document.addEventListener('touchcancel', onTouchEnd);
    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('gesturestart', blockPageZoom);
    window.addEventListener('gesturechange', blockPageZoom);
    window.addEventListener('gestureend', blockPageZoom);
    return () => {
      document.removeEventListener('touchstart', onTouchStart);
      document.removeEventListener('touchmove', onTouchMove);
      document.removeEventListener('touchend', onTouchEnd);
      document.removeEventListener('touchcancel', onTouchEnd);
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('gesturestart', blockPageZoom);
      window.removeEventListener('gesturechange', blockPageZoom);
      window.removeEventListener('gestureend', blockPageZoom);
    };
  }, []);

  const timeFromRulerPointer = (clientX: number): number => {
    const rect = rulerRef.current?.getBoundingClientRect();
    if (!rect) {
      return 0;
    }
    return Math.max(0, (clientX - rect.left) / zoom);
  };

  const updateSeekPosition = (clientX: number) => {
    const seek = seekRef.current;
    const scroll = scrollRef.current;
    if (!seek || !scroll) return;
    const bounds = scroll.getBoundingClientRect();
    const headerWidth = scroll.querySelector<HTMLElement>('.ruler-corner')?.getBoundingClientRect().width ?? TRACK_HEADER_WIDTH;
    const pointerX = clamp(clientX, bounds.left + headerWidth, bounds.left + scroll.clientWidth);
    const time = clamp(snapTime(timeFromRulerPointer(pointerX), project.snap, project.bpm), 0, getProjectDuration(useStudio.getState().project));
    if (time !== seek.lastTime) {
      seek.lastTime = time;
      setPlayhead(time);
    }
  };

  const animateSeekScroll = (timestamp: number) => {
    const seek = seekRef.current;
    const scroll = scrollRef.current;
    if (!seek || !scroll) return;
    const bounds = scroll.getBoundingClientRect();
    const headerWidth = scroll.querySelector<HTMLElement>('.ruler-corner')?.getBoundingClientRect().width ?? TRACK_HEADER_WIDTH;
    const left = bounds.left + headerWidth;
    const right = bounds.left + scroll.clientWidth;
    const edge = Math.min(64, Math.max(1, (right - left) / 3));
    const direction = seek.clientX < left + edge
      ? -clamp((left + edge - seek.clientX) / edge, 0, 1)
      : seek.clientX > right - edge ? clamp((seek.clientX - right + edge) / edge, 0, 1) : 0;
    const elapsed = seek.lastTimestamp ? Math.min((timestamp - seek.lastTimestamp) / 1000, 0.05) : 0;
    seek.lastTimestamp = timestamp;
    const previousScroll = scroll.scrollLeft;
    scroll.scrollLeft += direction * 420 * elapsed;
    if (scroll.scrollLeft !== previousScroll) updateSeekPosition(seek.clientX);
    seek.frame = requestAnimationFrame(animateSeekScroll);
  };

  const stopSeek = () => {
    if (!seekRef.current) return;
    cancelAnimationFrame(seekRef.current.frame);
    seekRef.current = null;
  };

  const handleRulerPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || seekRef.current) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    seekRef.current = { pointerId: event.pointerId, clientX: event.clientX, frame: 0, lastTimestamp: 0, lastTime: null };
    updateSeekPosition(event.clientX);
    seekRef.current.frame = requestAnimationFrame(animateSeekScroll);
  };

  const handleRulerPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!seekRef.current || seekRef.current.pointerId !== event.pointerId) {
      return;
    }
    seekRef.current.clientX = event.clientX;
    updateSeekPosition(event.clientX);
  };

  const handleRulerPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (seekRef.current?.pointerId !== event.pointerId) return;
    stopSeek();
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
  };

  const handleLoopPointerDown = (event: ReactPointerEvent<HTMLDivElement>, edge: 'start' | 'end') => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    loopDragRef.current = edge;
  };

  const handleLoopPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!loopDragRef.current) {
      return;
    }
    const time = snapTime(timeFromRulerPointer(event.clientX), project.snap, project.bpm);
    if (loopDragRef.current === 'start') {
      setLoopRange(Math.min(time, project.loopEnd - 0.25), project.loopEnd);
    } else {
      setLoopRange(project.loopStart, Math.max(time, project.loopStart + 0.25));
    }
  };

  const handleLoopPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    loopDragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
  };

  const handleLanePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('.timeline-clip')) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const raw = (event.clientX - rect.left) / zoom;
    setPlayhead(snapTime(raw, project.snap, project.bpm));
  };

  const handleClipPointerDown = (event: ReactPointerEvent<HTMLDivElement>, clip: Clip, track: Track) => {
    if ((event.target as HTMLElement).closest('.clip-resize-handle')) {
      return;
    }
    event.stopPropagation();
    if (event.button !== 0 || !event.isPrimary) return;
    selectClip(clip.id);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail on synthetic or already-released pointers.
    }
    dragRef.current = {
      clipId: clip.id,
      startX: event.clientX,
      startY: event.clientY,
      originalStart: clip.start,
      originalTrackId: track.id,
      targetTrackId: track.id,
      newStart: clip.start,
      moved: false,
    };
    setDragPreview({ clipId: clip.id, targetTrackId: track.id, start: clip.start });
    if (event.pointerType === 'touch') {
      closeLongPress();
      longPressTriggered.current = false;
      const { clientX, clientY } = event;
      const pressedTime = timeAtClientX(event.currentTarget, clientX);
      longPressRef.current = window.setTimeout(() => {
        longPressTriggered.current = true;
        dragRef.current = null;
        setDragPreview(null);
        openTrackMenu(track.id, clientX, clientY, clip.id, pressedTime, true);
        longPressRef.current = null;
      }, 600);
    }
  };

  const handleClipPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || !event.isPrimary) {
      return;
    }
    if (!drag.moved && Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 4) return;
    closeLongPress();
    drag.moved = true;
    const deltaX = (event.clientX - drag.startX) / zoom;
    const rawStart = Math.max(0, drag.originalStart + deltaX);
    let targetTrackId = drag.originalTrackId;
    const rows = scrollRef.current?.querySelectorAll<HTMLElement>('.track-row[data-track-id]');
    let lastRowBottom = -Infinity;
    rows?.forEach((row) => {
      const rect = row.getBoundingClientRect();
      if (rect.bottom > lastRowBottom) lastRowBottom = rect.bottom;
      if (event.clientY >= rect.top && event.clientY <= rect.bottom) {
        const id = row.dataset.trackId;
        if (id) {
          targetTrackId = id;
        }
      }
    });
    const dropZone = scrollRef.current?.querySelector<HTMLElement>('.new-track-dropzone');
    const dropRect = dropZone?.getBoundingClientRect();
    if (
      (dropRect && event.clientY >= dropRect.top && event.clientY <= dropRect.bottom) ||
      (lastRowBottom > -Infinity && event.clientY > lastRowBottom + 4)
    ) {
      targetTrackId = NEW_TRACK_DROP_ID;
    }
    const original = findClipInProject(project, drag.clipId)?.clip;
    const targetTrack = targetTrackId === NEW_TRACK_DROP_ID
      ? undefined
      : project.tracks.find((track) => track.id === targetTrackId);
    if (original && targetTrack) {
      if (original.kind === 'audio' && targetTrack.type !== 'audio') {
        targetTrackId = drag.originalTrackId;
      } else if (original.kind === 'midi' && targetTrack.type === 'audio') {
        targetTrackId = drag.originalTrackId;
      }
    }
    let newStart = snapTime(rawStart, project.snap, project.bpm);
    let snapEdge: number | undefined;
    if (original) {
      let closestDistance = 10 / zoom;
      const edges = [0, ...project.tracks.flatMap((track) => track.clips.filter((clip) => clip.id !== original.id).flatMap((clip) => [clip.start, clip.start + clip.duration]))];
      for (const edge of edges) {
        for (const candidate of [edge, edge - original.duration]) {
          const distance = Math.abs(candidate - rawStart);
          if (candidate >= 0 && distance <= closestDistance) {
            closestDistance = distance;
            newStart = candidate;
            snapEdge = edge;
          }
        }
      }
    }
    drag.targetTrackId = targetTrackId;
    drag.newStart = newStart;
    setDragPreview({ clipId: drag.clipId, targetTrackId, start: newStart, snapEdge });
  };

  const handleClipPointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!event.isPrimary) return;
    closeLongPress();
    const held = longPressTriggered.current;
    longPressTriggered.current = false;
    const drag = dragRef.current;
    dragRef.current = null;
    setDragPreview(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
    if (held || !drag || event.type === 'pointercancel') {
      return;
    }
    if (drag.moved && drag.targetTrackId === NEW_TRACK_DROP_ID) {
      const found = findClipInProject(project, drag.clipId);
      if (found) {
        const newTrackId =
          found.track.type === 'drum'
            ? addDrumTrack()
            : found.clip.kind === 'midi'
              ? addMidiTrack()
              : addAudioTrack();
        moveClip(drag.clipId, newTrackId, drag.newStart);
      }
    } else if (drag.moved && (drag.targetTrackId !== drag.originalTrackId || Math.abs(drag.newStart - drag.originalStart) > 0.001)) {
      moveClip(drag.clipId, drag.targetTrackId, drag.newStart);
    } else {
      const rect = event.currentTarget.getBoundingClientRect();
      setPlayhead(snapTime(drag.originalStart + (event.clientX - rect.left) / zoom, project.snap, project.bpm));
    }
  };

  const startResize = (event: ReactPointerEvent<HTMLDivElement>, clip: Clip, left: boolean) => {
    event.preventDefault();
    event.stopPropagation();
    selectClip(clip.id);
    event.currentTarget.setPointerCapture(event.pointerId);
    const bufferDuration = clip.kind === 'audio' ? engine.getBuffer(clip.bufferId)?.duration : undefined;
    const maxDuration =
      clip.kind === 'audio'
        ? bufferDuration
          ? Math.max(0.05, bufferDuration - clip.offset)
          : 64
        : 128;
    resizeRef.current = {
      clipId: clip.id,
      startX: event.clientX,
      originalDuration: clip.duration,
      newDuration: clip.duration,
      originalStart: clip.start,
      minStart: clip.kind === 'audio' ? Math.max(0, clip.start - clip.offset) : clip.start,
      maxDuration,
      left,
    };
    setResizePreview({ clipId: clip.id, duration: clip.duration, left });
  };

  const handleResizePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const resize = resizeRef.current;
    if (!resize) {
      return;
    }
    const delta = (event.clientX - resize.startX) / zoom;
    const edge = resize.left ? resize.originalStart : resize.originalStart + resize.originalDuration;
    const target = snapTime(edge + delta, project.snap, project.bpm);
    const next = resize.left
      ? resize.originalDuration - (clamp(target, resize.minStart, resize.originalStart + resize.originalDuration - 0.05) - resize.originalStart)
      : clamp(target - resize.originalStart, 0.05, resize.maxDuration);
    resize.newDuration = next;
    setResizePreview({ clipId: resize.clipId, duration: next, left: resize.left });
  };

  const handleResizePointerUp = (event: ReactPointerEvent<HTMLDivElement>) => {
    const resize = resizeRef.current;
    resizeRef.current = null;
    setResizePreview(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
    if (resize) {
      if (resize.left) trimClipStart(resize.clipId, resize.originalStart + resize.originalDuration - resize.newDuration);
      else resizeClip(resize.clipId, resize.newDuration);
    }
  };

  return (
    <section className={`arrangement-panel ${trackControlsCollapsed ? 'tracks-collapsed' : ''}`}>
      <div className={`arrangement-toolbar ${settingsOpen ? 'settings-open' : ''}`}>
        <div className="arrangement-add-tracks">
          <button className="toolbar-button add-track-btn" onClick={() => addAudioTrack()} title="Add Audio track">
            <Plus size={12} />
            <AudioWaveform size={14} />
            <span>Audio</span>
          </button>
          <button className="toolbar-button add-track-btn" onClick={() => addMidiTrack()} title="Add MIDI instrument track">
            <Plus size={12} />
            <Piano size={14} />
            <span>MIDI</span>
          </button>
          <button className="toolbar-button add-track-btn" onClick={() => addDrumTrack()} title="Add Beat Lab drum track">
            <Plus size={12} />
            <Drum size={14} />
            <span>Drums</span>
          </button>
          <span className="track-count-pill">
            {project.tracks.length} {project.tracks.length === 1 ? 'track' : 'tracks'}
          </span>
        </div>

        <div className="arrangement-actions">
          <button className="icon-button timeline-settings-toggle" aria-label="Timeline settings" aria-expanded={settingsOpen} aria-controls="timeline-settings" title="Timeline settings" onClick={() => setSettingsOpen(!settingsOpen)}>
            <SlidersHorizontal size={16} />
          </button>
          <div className="session-settings" id="timeline-settings">
            <label className="setting-chip bpm-chip">
              <span>BPM</span>
              <input
                value={bpmDraft}
                onChange={(event) => setBpmDraft(event.target.value)}
                onBlur={commitBpm}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    commitBpm();
                    event.currentTarget.blur();
                  }
                }}
                inputMode="decimal"
                aria-label="Tempo in BPM"
              />
            </label>
            <label className="setting-chip">
              <span>KEY</span>
              <select value={project.key} onChange={(event) => setKey(event.target.value)} aria-label="Key">
                {KEYS.map((key) => (
                  <option key={key} value={key}>
                    {key}
                  </option>
                ))}
              </select>
            </label>
            <label className="setting-chip">
              <span>SCALE</span>
              <select value={project.scale} onChange={(event) => setScale(event.target.value)} aria-label="Scale">
                {Object.keys(SCALES).map((scale) => (
                  <option key={scale} value={scale}>
                    {scale}
                  </option>
                ))}
              </select>
            </label>
            <label className="setting-chip">
              <span>SNAP</span>
              <select
                value={project.snap}
                onChange={(event) => setSnap(event.target.value as SnapValue)}
                aria-label="Snap grid"
              >
                {SNAP_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="zoom-control">
            <button
              className="icon-button subtle"
              onClick={() => setZoom(zoom - 12)}
              title="Zoom out"
              aria-label="Zoom out"
            >
              <ZoomOut size={14} />
            </button>
            <input
              type="range"
              min={36}
              max={220}
              step={2}
              value={zoom}
              onChange={(event) => setZoom(Number(event.target.value))}
              aria-label="Timeline zoom"
            />
            <button
              className="icon-button subtle"
              onClick={() => setZoom(zoom + 12)}
              title="Zoom in"
              aria-label="Zoom in"
            >
              <ZoomIn size={14} />
            </button>
          </div>
        </div>
      </div>

      {selectedAudio && (
        <div className="clip-edit-toolbar" aria-label="Clip editing">
          <span className="clip-edit-badge">{selectedAudio.name}</span>
          {selectedAudio.kind === 'midi' && (
            <button className="mini-action primary" onClick={() => setBottomTab(project.tracks.find(t => t.id === selectedAudio.trackId)?.type === 'drum' ? 'beat' : 'piano')}>
              Edit notes
            </button>
          )}
          {audioClip && (
            <>
              <button className="mini-action primary" onClick={() => splitAudioClip(audioClip.id, playhead)}>
                Split
              </button>
              <button className="mini-action" onClick={() => setRangeStart(playhead)}>Set start</button>
              <button className="mini-action" onClick={() => setRangeEnd(playhead)}>Set end</button>
              <button
                className="mini-action"
                disabled={rangeStart === null || rangeEnd === null}
                onClick={() => {
                  if (rangeStart !== null && rangeEnd !== null) silenceAudioRange(audioClip.id, rangeStart, rangeEnd);
                  setRangeStart(null);
                  setRangeEnd(null);
                }}
              >
                Silence
              </button>
              {(rangeStart !== null || rangeEnd !== null) && (
                <button className="mini-action" onClick={() => { setRangeStart(null); setRangeEnd(null); }}>
                  Clear
                </button>
              )}
              {rangeStart !== null && (
                <span className="clip-edit-range">
                  {rangeStart.toFixed(2)}s – {rangeEnd === null ? '…' : `${rangeEnd.toFixed(2)}s`}
                </span>
              )}
              <label>
                Gain
                <input
                  type="number"
                  min="0"
                  max="200"
                  step="5"
                  value={Math.round(audioClip.gain * 100)}
                  onChange={(event) => setClipGain(audioClip.id, Number(event.target.value) / 100)}
                />
                %
              </label>
              <label>
                In
                <input
                  type="number"
                  min="0"
                  max={Math.min(5, audioClip.duration)}
                  step="0.05"
                  value={Number(audioClip.fadeIn.toFixed(2))}
                  onChange={(event) => setClipFade(audioClip.id, Number(event.target.value), audioClip.fadeOut)}
                />
                s
              </label>
              <label>
                Out
                <input
                  type="number"
                  min="0"
                  max={Math.min(5, audioClip.duration)}
                  step="0.05"
                  value={Number(audioClip.fadeOut.toFixed(2))}
                  onChange={(event) => setClipFade(audioClip.id, audioClip.fadeIn, Number(event.target.value))}
                />
                s
              </label>
            </>
          )}
          <button
            className="mini-action danger"
            onClick={() => deleteClip(selectedAudio.id)}
            title="Delete selected clip"
          >
            <Trash2 size={13} />
            Delete
          </button>
          <button
            className="mini-action clip-edit-close"
            onClick={() => selectClip(null)}
            title="Done editing clip"
          >
            Done
          </button>
        </div>
      )}

      <div className="arrangement-scroll" ref={scrollRef} onContextMenu={(event) => {
        if (!(event.target as HTMLElement).closest('input')) event.preventDefault();
      }}>
        <div className="timeline-content" style={{ width: `calc(var(--track-header-w) + ${timelineWidth}px)` }}>
          <div className="ruler-row">
            <div className="ruler-corner" style={{ width: 'var(--track-header-w)' }}>
              <span className="ruler-corner-label">TIMELINE</span>
              <span className="ruler-corner-zoom">{Math.round(zoom)} px/s</span>
              <button
                type="button"
                className={`track-controls-toggle ${trackControlsCollapsed ? 'is-collapsed' : ''}`}
                aria-pressed={!trackControlsCollapsed}
                aria-label={trackControlsCollapsed ? 'Expand track controls' : 'Collapse track controls'}
                title={trackControlsCollapsed ? 'Show volume, mute, solo & record for all tracks' : 'Hide volume, mute, solo & record for all tracks'}
                onClick={(event) => { event.stopPropagation(); toggleTrackControls(); }}
              >
                {trackControlsCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
              </button>
            </div>
            <div
              ref={rulerRef}
              className="timeline-ruler"
              style={{ width: timelineWidth }}
              onPointerDown={handleRulerPointerDown}
              onPointerMove={handleRulerPointerMove}
              onPointerUp={handleRulerPointerUp}
              onPointerCancel={handleRulerPointerUp}
              onLostPointerCapture={stopSeek}
            >
              {Array.from({ length: barCount }, (_, index) => (
                <div
                  key={index}
                  className="ruler-bar"
                  style={{ width: barDuration * zoom }}
                >
                  <span>{index + 1}</span>
                  <i />
                  <i />
                  <i />
                </div>
              ))}
              <div
                className="loop-region"
                style={{
                  left: project.loopStart * zoom,
                  width: Math.max(12, (project.loopEnd - project.loopStart) * zoom),
                }}
              >
                <div
                  className="loop-handle start"
                  onPointerDown={(event) => handleLoopPointerDown(event, 'start')}
                  onPointerMove={handleLoopPointerMove}
                  onPointerUp={handleLoopPointerUp}
                  onPointerCancel={handleLoopPointerUp}
                  title="Drag loop start"
                />
                <span>LOOP</span>
                <div
                  className="loop-handle end"
                  onPointerDown={(event) => handleLoopPointerDown(event, 'end')}
                  onPointerMove={handleLoopPointerMove}
                  onPointerUp={handleLoopPointerUp}
                  onPointerCancel={handleLoopPointerUp}
                  title="Drag loop end"
                />
              </div>
              <div className="ruler-playhead" style={{ left: playhead * zoom }} />
            </div>
          </div>

          {project.tracks.map((track) => {
            const isSelected = selectedTrackId === track.id;
            const TrackIcon = track.type === 'audio' ? AudioWaveform : track.type === 'drum' ? Drum : Piano;
            return (
              <div
                key={track.id}
                className={`track-row ${isSelected ? 'is-selected' : ''}`}
                data-track-id={track.id}
                style={{ height: 'var(--track-row-h)' }}
              >
                <div
                  className={`track-header ${isSelected ? 'is-selected' : ''}`}
                  style={{ width: 'var(--track-header-w)', '--track-color': track.color } as CSSProperties}
                  onPointerDown={(event) => {
                    selectTrack(track.id);
                    if (event.pointerType !== 'touch' || (event.target as HTMLElement).closest('button, input')) return;
                    closeLongPress();
                    const { clientX, clientY } = event;
                    longPressPoint.current = { x: clientX, y: clientY };
                    longPressRef.current = window.setTimeout(() => { openTrackMenu(track.id, clientX, clientY, undefined, undefined, true); longPressRef.current = null; }, 600);
                  }}
                  onPointerMove={(event) => { const point = longPressPoint.current; if (point && Math.hypot(event.clientX - point.x, event.clientY - point.y) > 10) closeLongPress(); }}
                  onPointerUp={closeLongPress}
                  onPointerCancel={closeLongPress}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    if ((event.nativeEvent as PointerEvent).pointerType === 'touch') return;
                    closeLongPress();
                    openTrackMenu(track.id, event.clientX, event.clientY);
                  }}
                >
                  <div className="track-color-strip" />
                  <div className="track-header-main">
                    <div className="track-identity">
                      <div className="track-icon">
                        <TrackIcon size={14} />
                      </div>
                      <TrackNameInput trackId={track.id} name={track.name} onRename={renameTrack} />
                    </div>
                    <div className="track-volume-row" onPointerDown={(event) => event.stopPropagation()}>
                      <input
                        type="range"
                        className="track-volume-slider"
                        min={0}
                        max={1.5}
                        step={0.01}
                        value={track.volume}
                        onChange={(event) => setTrackVolume(track.id, Number(event.target.value))}
                        onDoubleClick={() => setTrackVolume(track.id, 0.8)}
                        aria-label={`${track.name} volume`}
                        title="Track volume · Double-click to reset"
                      />
                      <span
                        className="track-volume-value"
                        onDoubleClick={() => setTrackVolume(track.id, 0.8)}
                        title="Double-click to reset volume"
                      >
                        {Math.round(track.volume * 100)}%
                      </span>
                    </div>
                    <div className="track-controls">
                      <button className="track-tool actions-tool" aria-label={`Actions for ${track.name}`} title="Track actions" onClick={(event) => { event.stopPropagation(); const rect = event.currentTarget.getBoundingClientRect(); openTrackMenu(track.id, rect.left, rect.bottom, undefined, undefined, (event.nativeEvent as PointerEvent).pointerType === 'touch'); }}><Ellipsis size={15} /></button>
                      <button
                        className={`track-toggle ${track.mute ? 'is-mute' : ''}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleMute(track.id);
                        }}
                        title="Mute track"
                      >
                        M
                      </button>
                      <button
                        className={`track-toggle ${track.solo ? 'is-solo' : ''}`}
                        onClick={(event) => {
                          event.stopPropagation();
                          toggleSolo(track.id);
                        }}
                        title="Solo track"
                      >
                        S
                      </button>
                      {track.type === 'audio' && (
                        <button
                          className={`track-toggle ${track.armed ? 'is-armed' : ''}`}
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleArm(track.id);
                          }}
                          title="Arm for recording"
                        >
                          <span className="arm-dot" />
                        </button>
                      )}
                      <button
                        className="track-tool fx-tool"
                        onClick={(event) => {
                          event.stopPropagation();
                          selectTrack(track.id);
                          setBottomTab('fx');
                        }}
                        title="Open effects rack"
                      >
                        <SlidersHorizontal size={13} />
                        <span>{track.plugins.length}</span>
                      </button>
                      <button
                        className="track-tool automation-tool"
                        onClick={(event) => {
                          event.stopPropagation();
                          selectTrack(track.id);
                          setBottomTab('automation');
                        }}
                        title="Open automation"
                      >
                        <Activity size={13} />
                      </button>
                      <button
                        className="track-tool danger delete-tool"
                        onClick={(event) => {
                          event.stopPropagation();
                          removeTrack(track.id);
                        }}
                        title="Delete track"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>

                <div
                  className="track-lane"
                  style={
                    {
                      width: timelineWidth,
                      '--bar-width': `${barDuration * zoom}px`,
                      '--beat-width': `${(barDuration * zoom) / 4}px`,
                    } as CSSProperties
                  }
                  onPointerDown={handleLanePointerDown}
                >
                  <div
                    className="lane-loop-region"
                    style={{
                      left: project.loopStart * zoom,
                      width: Math.max(12, (project.loopEnd - project.loopStart) * zoom),
                    }}
                  />
                  {selectedTrackId === track.id && rangeStart !== null && rangeEnd !== null && <div className="edit-range" style={{ left: Math.min(rangeStart, rangeEnd) * zoom, width: Math.abs(rangeEnd - rangeStart) * zoom }} />}
                  {isRecording && recordingTrackId === track.id && recordingStartPosition !== null && <RecordingPreview start={recordingStartPosition} zoom={zoom} />}
                  {track.clips.map((clip) => {
                    const isDragSource = dragPreview?.clipId === clip.id;
                    const isSameTrackPreview = Boolean(isDragSource && dragPreview?.targetTrackId === track.id);
                    const isResizingThis = resizePreview?.clipId === clip.id;
                    const displayDuration = isResizingThis ? resizePreview.duration : clip.duration;
                    const leftTrimDelta = isResizingThis && resizePreview.left ? clip.duration - displayDuration : 0;
                    const displayStart = isResizingThis && resizePreview.left
                      ? clip.start + leftTrimDelta
                      : isSameTrackPreview && dragPreview
                        ? dragPreview.start
                        : clip.start;
                    const displayOffset = clip.kind === 'audio' ? clip.offset + leftTrimDelta : 0;
                    return (
                      <ClipView
                        key={clip.id}
                        clip={clip}
                        track={track}
                        displayStart={displayStart}
                        displayDuration={displayDuration}
                        displayOffset={displayOffset}
                        selected={selectedClipId === clip.id}
                        dragging={Boolean(isDragSource && !isSameTrackPreview)}
                        isPreview={isSameTrackPreview}
                        zoom={zoom}
                        onPointerDown={handleClipPointerDown}
                        onPointerMove={handleClipPointerMove}
                        onPointerUp={handleClipPointerUp}
                        onContextMenu={handleClipContextMenu}
                        onResizePointerDown={(event, item) => startResize(event, item, false)}
                        onTrimPointerDown={(event, item) => startResize(event, item, true)}
                        onResizePointerMove={handleResizePointerMove}
                        onResizePointerUp={handleResizePointerUp}
                        fadePreview={fadePreview} onFadeStart={startFade} onFadeMove={moveFade} onFadeEnd={endFade} onFadeKey={fadeKey}
                      />
                    );
                  })}
                  {dragPreview?.targetTrackId === track.id &&
                    draggedClipInfo &&
                    draggedClipInfo.track.id !== track.id && (
                    <ClipView
                      clip={draggedClipInfo.clip}
                      track={track}
                      displayStart={dragPreview.start}
                      displayDuration={draggedClipInfo.clip.duration}
                      displayOffset={draggedClipInfo.clip.kind === 'audio' ? draggedClipInfo.clip.offset : 0}
                      selected
                      dragging={false}
                      isPreview
                      zoom={zoom}
                      onPointerDown={handleClipPointerDown}
                      onPointerMove={handleClipPointerMove}
                      onPointerUp={handleClipPointerUp}
                      onContextMenu={handleClipContextMenu}
                      onResizePointerDown={(event, item) => startResize(event, item, false)}
                      onTrimPointerDown={(event, item) => startResize(event, item, true)}
                      onResizePointerMove={handleResizePointerMove}
                      onResizePointerUp={handleResizePointerUp}
                      fadePreview={fadePreview} onFadeStart={startFade} onFadeMove={moveFade} onFadeEnd={endFade} onFadeKey={fadeKey}
                    />
                  )}
                </div>
              </div>
            );
          })}

          {dragPreview && draggedClipInfo && (
            <div
              className={`track-row new-track-dropzone ${dragPreview.targetTrackId === NEW_TRACK_DROP_ID ? 'is-active' : ''}`}
              style={{ width: `calc(var(--track-header-w) + ${timelineWidth}px)` }}
            >
              <div className="track-header" style={{ width: 'var(--track-header-w)' }}>
                <span className="new-track-drop-label">
                  <Plus size={14} />
                  Drop to create new track
                </span>
                <div className="new-track-skeleton-bars" aria-hidden="true">
                  <span />
                  <span />
                </div>
              </div>
              <div className="track-lane" style={{ width: timelineWidth }}>
                {dragPreview.targetTrackId === NEW_TRACK_DROP_ID && (
                  <div
                    className="new-track-clip-skeleton"
                    style={{
                      left: dragPreview.start * zoom,
                      width: Math.max(36, draggedClipInfo.clip.duration * zoom),
                    }}
                  >
                    {draggedClipInfo.clip.name}
                  </div>
                )}
              </div>
            </div>
          )}

          {project.tracks.length === 0 && (
            <div className="empty-arrangement" style={{ width: `calc(var(--track-header-w) + ${timelineWidth}px)` }}>
              <div className="empty-arrangement-card">
                <div className="empty-arrangement-icon">
                  <AudioWaveform size={24} />
                </div>
                <strong>Your session is empty</strong>
                <span>Add an audio track, a MIDI instrument, or a Beat Lab drum track to begin.</span>
                <div className="empty-arrangement-actions">
                  <button className="mini-action primary" onClick={() => addAudioTrack()}>
                    <Plus size={13} /> Audio track
                  </button>
                  <button className="mini-action" onClick={() => addMidiTrack()}>
                    <Piano size={13} /> MIDI track
                  </button>
                  <button className="mini-action" onClick={() => addDrumTrack()}>
                    <Drum size={13} /> Drum track
                  </button>
                </div>
              </div>
            </div>
          )}

          {project.tracks.length > 0 && (
            <div className="tracks-spacer" aria-hidden="true">
              <div className="track-header-spacer" style={{ width: 'var(--track-header-w)' }} />
            </div>
          )}

          {dragPreview?.snapEdge !== undefined && (
            <div className="clip-snap-guide" aria-hidden="true" style={{ left: `calc(var(--track-header-w) + ${dragPreview.snapEdge * zoom}px)` }} />
          )}
          <div className="playhead" style={{ left: `calc(var(--track-header-w) + ${playhead * zoom}px)` }}>
            <div className="playhead-cap" />
          </div>
        </div>
      </div>
      {trackMenu && (() => {
        const menuTrack = project.tracks.find((item) => item.id === trackMenu.trackId);
        const menuClip = trackMenu.clipId ? findClipInProject(project, trackMenu.clipId)?.clip ?? null : null;
        const pressTime = trackMenu.time ?? null;
        const pressInside = Boolean(
          menuClip && pressTime !== null && pressTime > menuClip.start + 0.02 && pressTime < menuClip.start + menuClip.duration - 0.02,
        );
        const playheadInside = Boolean(
          menuClip && playhead > menuClip.start + 0.02 && playhead < menuClip.start + menuClip.duration - 0.02,
        );
        return (
          <>
            <div className="track-menu-backdrop" onClick={() => setTrackMenu(null)} />
            <div
              className={`track-context-menu ${trackMenu.touch ? 'is-touch' : ''}`}
              style={{ '--menu-x': `${trackMenu.x}px`, '--menu-y': `${trackMenu.y}px` } as CSSProperties}
              role="menu"
              aria-label={trackMenu.clipId ? 'Clip actions' : 'Track actions'}
            >
              <strong>{menuClip ? menuClip.name : menuTrack?.name ?? 'Track'}</strong>
              {trackMenu.clipId && (
                <>
                  {menuClip?.kind === 'audio' ? (
                    <>
                      <button
                        role="menuitem"
                        disabled={!pressInside}
                        title="Split here"
                        aria-label="Split here"
                        onClick={() => {
                          const clipId = trackMenu.clipId;
                          if (!clipId || pressTime === null) return;
                          setTrackMenu(null);
                          setPlayhead(pressTime);
                          splitAudioClip(clipId, pressTime);
                        }}
                      >
                        <Scissors size={16} /><span>Split here</span>
                      </button>
                      <button
                        role="menuitem"
                        disabled={!playheadInside}
                        title="Split at playhead"
                        aria-label="Split at playhead"
                        onClick={() => {
                          const clipId = trackMenu.clipId;
                          if (!clipId) return;
                          setTrackMenu(null);
                          splitAudioClip(clipId, playhead);
                        }}
                      >
                        <ScissorsLineDashed size={16} /><span>Split at playhead</span>
                      </button>
                    </>
                  ) : (
                    <button
                      role="menuitem"
                      aria-label="Edit notes"
                      title="Edit notes"
                      onClick={() => {
                        setTrackMenu(null);
                        setBottomTab(menuTrack?.type === 'drum' ? 'beat' : 'piano');
                      }}
                    >
                      <Piano size={16} /><span>Edit notes</span>
                    </button>
                  )}
                  <button
                    role="menuitem"
                    aria-label="Duplicate clip"
                    title="Duplicate clip"
                    onClick={() => {
                      const clipId = trackMenu.clipId;
                      setTrackMenu(null);
                      if (clipId) duplicateClip(clipId);
                    }}
                  >
                    <Copy size={16} /><span>Duplicate clip</span>
                  </button>
                  <button
                    role="menuitem"
                    className="danger"
                    aria-label="Delete clip"
                    title="Delete clip"
                    onClick={() => {
                      const clipId = trackMenu.clipId;
                      setTrackMenu(null);
                      if (clipId) deleteClip(clipId);
                    }}
                  >
                    <Trash2 size={16} /><span>Delete clip</span>
                  </button>
                  <small>
                    {menuClip?.kind === 'audio'
                      ? 'Long-press or right-click a clip for quick edits'
                      : 'MIDI clip'}
                  </small>
                </>
              )}
              {menuTrack?.type === 'audio' && (
                <>
                  <button role="menuitem" title="Reduce background noise" aria-label="Reduce background noise" onClick={() => { const id = trackMenu.trackId; setTrackMenu(null); void reduceTrackNoise(id); }}><ScanLine size={16} /><span>Reduce background noise</span></button>
                  <small>Gentle noise gate · reversible with Undo</small>
                </>
              )}
              {menuTrack && (
                <>
                  <button role="menuitem" title="Open effects rack" aria-label="Open effects rack" onClick={() => { const id = trackMenu.trackId; setTrackMenu(null); selectTrack(id); setBottomTab('fx'); }}><Sparkles size={16} /><span>Open effects rack</span></button>
                  <button role="menuitem" title="Open automation" aria-label="Open automation" onClick={() => { const id = trackMenu.trackId; setTrackMenu(null); selectTrack(id); setBottomTab('automation'); }}><Activity size={16} /><span>Open automation</span></button>
                  <button role="menuitem" title="Duplicate track" aria-label="Duplicate track" onClick={() => { const id = trackMenu.trackId; setTrackMenu(null); duplicateTrack(id); }}><Copy size={16} /><span>Duplicate track</span></button>
                  {!trackMenu.clipId && <button role="menuitem" className="danger" title="Delete track" aria-label="Delete track" onClick={() => { const id = trackMenu.trackId; setTrackMenu(null); removeTrack(id); }}><Trash2 size={16} /><span>Delete track</span></button>}
                </>
              )}
            </div>
          </>
        );
      })()}
    </section>
  );
}
