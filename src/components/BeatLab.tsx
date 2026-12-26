import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Drum, Eraser, Play, Plus, Sparkles } from 'lucide-react';
import { engine } from '../audio/engine';
import { DRUM_LANES, DRUM_MAP } from '../constants';
import { getStepDuration } from '../projectUtils';
import { useStudio } from '../store/useStudio';
import type { MidiClip } from '../types';

export function BeatLab() {
  const project = useStudio((state) => state.project);
  const selectedTrackId = useStudio((state) => state.selectedTrackId);
  const selectedClipId = useStudio((state) => state.selectedClipId);
  const playhead = useStudio((state) => state.playhead);
  const isPlaying = useStudio((state) => state.isPlaying);
  const addDrumTrack = useStudio((state) => state.addDrumTrack);
  const toggleDrumStep = useStudio((state) => state.toggleDrumStep);
  const clearClipNotes = useStudio((state) => state.clearClipNotes);
  const quantizeClip = useStudio((state) => state.quantizeClip);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [flashStep, setFlashStep] = useState<number | null>(null);

  const track = project.tracks.find((item) => item.id === selectedTrackId && item.type === 'drum');
  const fallbackTrack = track ?? project.tracks.find((item) => item.type === 'drum');
  const selectedClip = fallbackTrack?.clips.find((clip) => clip.id === selectedClipId);
  const clip: MidiClip | undefined =
    selectedClip?.kind === 'midi'
      ? selectedClip
      : fallbackTrack?.clips.find((item): item is MidiClip => item.kind === 'midi');

  useEffect(() => {
    if (!isPlaying || !clip) {
      setFlashStep(null);
      return;
    }
    const stepDuration = getStepDuration(project.bpm);
    const relative = playhead - clip.start;
    if (relative >= 0 && relative < clip.duration) {
      setFlashStep(Math.floor(relative / stepDuration));
    } else {
      setFlashStep(null);
    }
  }, [clip, isPlaying, playhead, project.bpm]);

  if (!fallbackTrack || !clip) {
    return (
      <div className="panel-empty">
        <Drum size={22} />
        <strong>No drum clip selected</strong>
        <span>Add a Beat Lab track to program a beat with synthesized drums and a step sequencer.</span>
        <div className="panel-empty-actions">
          <button className="mini-action primary" onClick={() => addDrumTrack()}>
            <Plus size={13} /> Add Beat Lab track
          </button>
        </div>
      </div>
    );
  }

  const stepDuration = getStepDuration(project.bpm);
  const steps = Math.max(16, Math.min(64, Math.round(clip.duration / stepDuration)));
  const activeTrack = fallbackTrack;

  const hasNote = (pitch: number, step: number): boolean =>
    clip.notes.some(
      (note) => note.pitch === pitch && Math.abs(note.start - step * stepDuration) < stepDuration * 0.25,
    );

  return (
    <div className="beatlab-panel">
      <div className="panel-heading">
        <div className="panel-title-with-icon">
          <div className="panel-track-icon" style={{ background: activeTrack.color }}>
            <Drum size={15} />
          </div>
          <div>
            <span className="eyebrow">Step Sequencer</span>
            <h3>{clip.name}</h3>
          </div>
        </div>
        <div className="panel-heading-actions">
          <span className="panel-hint">{steps} steps · 1/16 grid</span>
          <button className="mini-action" onClick={() => quantizeClip(clip.id)}>
            <Sparkles size={13} />
            Quantize
          </button>
          <button className="mini-action danger" onClick={() => clearClipNotes(clip.id)}>
            <Eraser size={13} />
            Clear
          </button>
        </div>
      </div>

      <div className="beatlab-scroll" ref={scrollRef}>
        <div className="beatlab-grid" style={{ '--beat-steps': steps } as CSSProperties}>
          <div className="beatlab-header-row">
            <div className="beatlab-corner">VOICE</div>
            <div className="beatlab-step-numbers">
              {Array.from({ length: steps }, (_, step) => (
                <span
                  key={step}
                  className={`${step % 4 === 0 ? 'is-beat' : ''} ${flashStep === step ? 'is-current' : ''}`}
                >
                  {step % 4 === 0 ? step / 4 + 1 : ''}
                </span>
              ))}
            </div>
          </div>
          {DRUM_LANES.map((pitch) => {
            const info = DRUM_MAP[pitch];
            return (
              <div key={pitch} className="beatlab-row">
                <button
                  className="beatlab-voice"
                  onPointerDown={(event) => {
                    event.preventDefault();
                    void engine.previewNote(activeTrack, pitch, 0.3);
                  }}
                  title={`Preview ${info.name}`}
                >
                  <span className="voice-dot" style={{ background: info.color }} />
                  <span className="voice-short">{info.short}</span>
                  <span className="voice-name">{info.name}</span>
                  <Play size={11} />
                </button>
                <div className="beatlab-steps">
                  {Array.from({ length: steps }, (_, step) => {
                    const active = hasNote(pitch, step);
                    return (
                      <button
                        key={step}
                        className={`beatlab-step ${active ? 'is-active' : ''} ${step % 4 === 0 ? 'is-beat' : ''} ${flashStep === step ? 'is-current' : ''}`}
                        style={active ? { '--step-color': info.color } as CSSProperties : undefined}
                        onClick={() => {
                          toggleDrumStep(clip.id, pitch, step);
                          if (!active) {
                            void engine.previewNote(activeTrack, pitch, 0.22);
                          }
                        }}
                        aria-label={`${info.name} step ${step + 1}`}
                        aria-pressed={active}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
