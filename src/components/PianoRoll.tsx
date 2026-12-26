import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { Eraser, Piano, Plus, Sparkles, Wand2 } from 'lucide-react';
import { engine } from '../audio/engine';
import { INSTRUMENT_PRESETS, MIDI_NOTE_NAMES, clamp } from '../constants';
import { getBarDuration, getStepDuration, snapTime } from '../projectUtils';
import { useStudio } from '../store/useStudio';
import type { MidiClip, MidiNote, Track } from '../types';

const LOW_PITCH = 24;
const HIGH_PITCH = 95;
const ROW_HEIGHT = 12;
const PIXELS_PER_SECOND = 128;
const BLACK_KEYS = new Set([1, 3, 6, 8, 10]);

interface NotePreview {
  noteId: string;
  start: number;
  pitch: number;
  duration: number;
}

interface NoteDrag {
  noteId: string;
  mode: 'move' | 'resize';
  startX: number;
  startY: number;
  originalStart: number;
  originalPitch: number;
  originalDuration: number;
  newStart: number;
  newPitch: number;
  newDuration: number;
}

function isBlackKey(pitch: number): boolean {
  return BLACK_KEYS.has(((pitch % 12) + 12) % 12);
}

export function PianoRoll() {
  const project = useStudio((state) => state.project);
  const selectedTrackId = useStudio((state) => state.selectedTrackId);
  const selectedClipId = useStudio((state) => state.selectedClipId);
  const selectedNoteId = useStudio((state) => state.selectedNoteId);
  const playhead = useStudio((state) => state.playhead);
  const setSelectedNoteId = useStudio((state) => state.setSelectedNoteId);
  const selectClip = useStudio((state) => state.selectClip);
  const addNote = useStudio((state) => state.addNote);
  const updateNote = useStudio((state) => state.updateNote);
  const removeNote = useStudio((state) => state.removeNote);
  const quantizeClip = useStudio((state) => state.quantizeClip);
  const clearClipNotes = useStudio((state) => state.clearClipNotes);
  const setTrackInstrument = useStudio((state) => state.setTrackInstrument);
  const setBottomTab = useStudio((state) => state.setBottomTab);
  const addMidiTrack = useStudio((state) => state.addMidiTrack);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<NoteDrag | null>(null);
  const [notePreview, setNotePreview] = useState<NotePreview | null>(null);
  const [newVelocity, setNewVelocity] = useState(0.8);

  const track = project.tracks.find((item) => item.id === selectedTrackId);
  const selectedClip = track?.clips.find((clip) => clip.id === selectedClipId);
  const midiClip =
    selectedClip?.kind === 'midi'
      ? selectedClip
      : track?.clips.find((clip): clip is MidiClip => clip.kind === 'midi');

  useEffect(() => {
    if (!scrollRef.current) {
      return;
    }
    scrollRef.current.scrollTop = Math.max(0, (HIGH_PITCH - 72) * ROW_HEIGHT - 36);
    scrollRef.current.scrollLeft = 0;
  }, [midiClip?.id, selectedTrackId]);

  if (!track || track.type === 'drum') {
    return (
      <div className="panel-empty">
        <Piano size={22} />
        <strong>{track?.type === 'drum' ? 'This is a Beat Lab drum track' : 'Select a MIDI track to edit notes'}</strong>
        <span>
          {track?.type === 'drum'
            ? 'Use the Beat Lab step sequencer for drum programming.'
            : 'Add an instrument from the library or select a MIDI clip on the timeline.'}
        </span>
        <div className="panel-empty-actions">
          {track?.type === 'drum' ? (
            <button className="mini-action primary" onClick={() => setBottomTab('beat')}>
              Open Beat Lab
            </button>
          ) : (
            <button className="mini-action primary" onClick={() => addMidiTrack()}>
              <Plus size={13} /> Add MIDI track
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!midiClip) {
    return (
      <div className="panel-empty">
        <Piano size={22} />
        <strong>No MIDI region in this track</strong>
        <span>Select a MIDI clip or add an instrument track from the library to start writing notes.</span>
        <div className="panel-empty-actions">
          <button className="mini-action primary" onClick={() => addMidiTrack()}>
            <Plus size={13} /> Add MIDI track
          </button>
        </div>
      </div>
    );
  }

  const clip = midiClip;
  const barDuration = getBarDuration(project.bpm);
  const stepDuration = getStepDuration(project.bpm);
  const gridWidth = Math.max(520, clip.duration * PIXELS_PER_SECOND);
  const gridHeight = (HIGH_PITCH - LOW_PITCH + 1) * ROW_HEIGHT;
  const pitches = Array.from({ length: HIGH_PITCH - LOW_PITCH + 1 }, (_, index) => HIGH_PITCH - index);
  const noteColor = clip.color || track.color;

  const previewFor = (note: MidiNote): MidiNote => {
    if (!notePreview || notePreview.noteId !== note.id) {
      return note;
    }
    return {
      ...note,
      start: notePreview.start,
      pitch: notePreview.pitch,
      duration: notePreview.duration,
    };
  };

  const startNoteDrag = (event: ReactPointerEvent<HTMLDivElement>, note: MidiNote, mode: 'move' | 'resize') => {
    event.preventDefault();
    event.stopPropagation();
    setSelectedNoteId(note.id);
    if (selectedClipId !== clip.id) {
      selectClip(clip.id);
    }
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      noteId: note.id,
      mode,
      startX: event.clientX,
      startY: event.clientY,
      originalStart: note.start,
      originalPitch: note.pitch,
      originalDuration: note.duration,
      newStart: note.start,
      newPitch: note.pitch,
      newDuration: note.duration,
    };
    setNotePreview({ noteId: note.id, start: note.start, pitch: note.pitch, duration: note.duration });
  };

  const moveNoteDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) {
      return;
    }
    if (drag.mode === 'move') {
      const deltaX = (event.clientX - drag.startX) / PIXELS_PER_SECOND;
      const deltaY = (event.clientY - drag.startY) / ROW_HEIGHT;
      drag.newStart = snapTime(drag.originalStart + deltaX, project.snap, project.bpm);
      drag.newPitch = clamp(Math.round(drag.originalPitch - deltaY), 0, 127);
    } else {
      const deltaX = (event.clientX - drag.startX) / PIXELS_PER_SECOND;
      let nextDuration = drag.originalDuration + deltaX;
      if (project.snap !== 'off') {
        nextDuration = snapTime(nextDuration, project.snap, project.bpm);
      }
      drag.newDuration = Math.max(stepDuration * 0.5, nextDuration);
    }
    setNotePreview({
      noteId: drag.noteId,
      start: drag.newStart,
      pitch: drag.newPitch,
      duration: drag.newDuration,
    });
  };

  const endNoteDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    dragRef.current = null;
    setNotePreview(null);
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
    if (!drag) {
      return;
    }
    if (drag.mode === 'move') {
      if (
        Math.abs(drag.newStart - drag.originalStart) > 0.001 ||
        drag.newPitch !== drag.originalPitch
      ) {
        updateNote(clip.id, drag.noteId, { start: drag.newStart, pitch: drag.newPitch });
      }
    } else if (Math.abs(drag.newDuration - drag.originalDuration) > 0.001) {
      updateNote(clip.id, drag.noteId, { duration: drag.newDuration });
    }
  };

  const handleGridPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('.piano-note')) {
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const rawTime = (event.clientX - rect.left) / PIXELS_PER_SECOND;
    const time = snapTime(rawTime, project.snap, project.bpm);
    const row = Math.floor((event.clientY - rect.top) / ROW_HEIGHT);
    const pitch = clamp(HIGH_PITCH - row, LOW_PITCH, HIGH_PITCH);
    const duration = stepDuration;
    addNote(clip.id, pitch, time, duration, newVelocity);
    void engine.previewNote(track, pitch, Math.min(0.4, duration));
  };

  return (
    <div className="piano-roll-panel">
      <div className="panel-heading">
        <div className="panel-title-with-icon">
          <div className="panel-track-icon" style={{ background: track.color }}>
            <Piano size={15} />
          </div>
          <div>
            <span className="eyebrow">MIDI Editor</span>
            <h3>{clip.name}</h3>
          </div>
        </div>
        <div className="panel-heading-actions piano-roll-actions">
          <label className="instrument-select-inline">
            <span>Instrument</span>
            <select
              value={track.instrument?.preset ?? 'Neon Keys'}
              onChange={(event) => setTrackInstrument(track.id, event.target.value)}
              aria-label="Instrument preset"
            >
              {Object.keys(INSTRUMENT_PRESETS).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="velocity-control">
            <span>Vel</span>
            <input
              type="range"
              min={0.2}
              max={1}
              step={0.05}
              value={newVelocity}
              onChange={(event) => setNewVelocity(Number(event.target.value))}
              aria-label="New note velocity"
            />
            <em>{Math.round(newVelocity * 100)}</em>
          </label>
          <span className="note-count">{clip.notes.length} notes</span>
          <button className="mini-action" onClick={() => quantizeClip(clip.id)} title="Quantize notes to 1/16">
            <Wand2 size={13} />
            Quantize
          </button>
          <button className="mini-action danger" onClick={() => clearClipNotes(clip.id)} title="Remove all notes">
            <Eraser size={13} />
            Clear
          </button>
        </div>
      </div>

      <div className="piano-roll-scroll" ref={scrollRef}>
        <div
          className="piano-roll-inner"
          style={{ width: 66 + gridWidth, height: gridHeight }}
        >
          <div className="piano-keys" style={{ width: 66, height: gridHeight }}>
            {pitches.map((pitch) => (
              <button
                key={pitch}
                className={`piano-key ${isBlackKey(pitch) ? 'is-black' : ''}`}
                style={{ height: ROW_HEIGHT }}
                onPointerDown={(event) => {
                  event.preventDefault();
                  event.stopPropagation();
                  void engine.previewNote(track, pitch, 0.28);
                }}
                title={MIDI_NOTE_NAMES[pitch]}
              >
                {pitch % 12 === 0 && <span>{MIDI_NOTE_NAMES[pitch]}</span>}
              </button>
            ))}
          </div>
          <div
            className="piano-grid"
            style={
              {
                width: gridWidth,
                height: gridHeight,
                '--piano-row': `${ROW_HEIGHT}px`,
                '--piano-bar': `${barDuration * PIXELS_PER_SECOND}px`,
                '--piano-step': `${stepDuration * PIXELS_PER_SECOND}px`,
              } as CSSProperties
            }
            onPointerDown={handleGridPointerDown}
          >
            {clip.notes.map((note) => {
              const display = previewFor(note);
              const isSelected = selectedNoteId === note.id;
              const left = display.start * PIXELS_PER_SECOND;
              const top = (HIGH_PITCH - display.pitch) * ROW_HEIGHT + 1;
              const width = Math.max(8, display.duration * PIXELS_PER_SECOND);
              return (
                <div
                  key={note.id}
                  className={`piano-note ${isSelected ? 'is-selected' : ''}`}
                  style={{
                    left,
                    top,
                    width,
                    height: ROW_HEIGHT - 2,
                    background: noteColor,
                  }}
                  onPointerDown={(event) => startNoteDrag(event, note, 'move')}
                  onPointerMove={moveNoteDrag}
                  onPointerUp={endNoteDrag}
                  onPointerCancel={endNoteDrag}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    removeNote(clip.id, note.id);
                  }}
                  title={`${MIDI_NOTE_NAMES[display.pitch]} · drag to move · right-click to delete`}
                >
                  <span className="piano-note-label">{MIDI_NOTE_NAMES[display.pitch]}</span>
                  <div
                    className="piano-note-resize"
                    onPointerDown={(event) => startNoteDrag(event, note, 'resize')}
                    onPointerMove={moveNoteDrag}
                    onPointerUp={endNoteDrag}
                    onPointerCancel={endNoteDrag}
                  />
                </div>
              );
            })}
            <div
              className="piano-playhead"
              style={{ left: Math.max(0, (playhead - clip.start) * PIXELS_PER_SECOND) }}
            />
          </div>
        </div>
      </div>
      <div className="piano-roll-footer">
        <span>
          <Sparkles size={12} /> Click the grid to add a note · drag notes to move · drag the right edge to resize · right-click to delete
        </span>
        <span>{project.key} {project.scale}</span>
      </div>
    </div>
  );
}
