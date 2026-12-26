import { useEffect, useRef, useState } from 'react';
import {
  AudioWaveform,
  Circle,
  Cloud,
  CloudOff,
  Download,
  FolderOpen,
  Keyboard,
  PanelLeft,
  Pause,
  Play,
  Redo2,
  Repeat2,
  Save,
  Square,
  Timer,
  Undo2,
} from 'lucide-react';
import { KEYS, SCALES, clamp } from '../constants';
import { useStudio } from '../store/useStudio';
import type { SnapValue } from '../types';

const SNAP_OPTIONS: { value: SnapValue; label: string }[] = [
  { value: 'bar', label: '1 Bar' },
  { value: '1/4', label: '1/4' },
  { value: '1/8', label: '1/8' },
  { value: '1/16', label: '1/16' },
  { value: 'off', label: 'Off' },
];

function formatBarBeat(seconds: number, bpm: number): string {
  const safeSeconds = Math.max(0, seconds);
  const beatDuration = 60 / Math.max(30, bpm);
  const totalBeats = safeSeconds / beatDuration;
  const bar = Math.floor(totalBeats / 4) + 1;
  const beat = Math.floor(totalBeats % 4) + 1;
  return `${String(bar).padStart(3, '0')}:${beat}`;
}

function formatTimecode(seconds: number): string {
  const safeSeconds = Math.max(0, seconds);
  const mins = Math.floor(safeSeconds / 60);
  const secs = Math.floor(safeSeconds % 60);
  const tenths = Math.floor((safeSeconds % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function TopBar() {
  const project = useStudio((state) => state.project);
  const playhead = useStudio((state) => state.playhead);
  const setPlayhead = useStudio((state) => state.setPlayhead);
  const isPlaying = useStudio((state) => state.isPlaying);
  const isRecording = useStudio((state) => state.isRecording);
  const history = useStudio((state) => state.history);
  const future = useStudio((state) => state.future);
  const dirty = useStudio((state) => state.dirty);
  const lastSavedAt = useStudio((state) => state.lastSavedAt);
  const exporting = useStudio((state) => state.exporting);
  const setProjectName = useStudio((state) => state.setProjectName);
  const setBpm = useStudio((state) => state.setBpm);
  const setKey = useStudio((state) => state.setKey);
  const setScale = useStudio((state) => state.setScale);
  const setSnap = useStudio((state) => state.setSnap);
  const toggleLoop = useStudio((state) => state.toggleLoop);
  const toggleMetronome = useStudio((state) => state.toggleMetronome);
  const play = useStudio((state) => state.play);
  const pause = useStudio((state) => state.pause);
  const stop = useStudio((state) => state.stop);
  const toggleRecord = useStudio((state) => state.toggleRecord);
  const undo = useStudio((state) => state.undo);
  const redo = useStudio((state) => state.redo);
  const saveCurrentProject = useStudio((state) => state.saveCurrentProject);
  const setModal = useStudio((state) => state.setModal);
  const sidebarOpen = useStudio((state) => state.sidebarOpen);
  const toggleSidebar = useStudio((state) => state.toggleSidebar);
  const [bpmDraft, setBpmDraft] = useState(String(project.bpm));
  const [nameDraft, setNameDraft] = useState(project.name);
  const cancelName = useRef(false);

  useEffect(() => {
    setBpmDraft(String(project.bpm));
  }, [project.bpm]);

  useEffect(() => {
    setNameDraft(project.name);
  }, [project.name]);

  const commitName = () => {
    if (cancelName.current) {
      cancelName.current = false;
      return;
    }
    const trimmed = nameDraft.trim();
    if (trimmed && trimmed !== project.name) {
      setProjectName(trimmed);
    } else if (!trimmed) {
      setNameDraft(project.name);
    }
  };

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

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          className="icon-button library-toggle"
          onClick={toggleSidebar}
          aria-label={sidebarOpen ? 'Close library' : 'Open library'}
          aria-expanded={sidebarOpen}
          title="Library"
        >
          <PanelLeft size={16} />
        </button>
        <div className="brand-block">
          <div className="brand">
            <div className="brand-mark">
              <AudioWaveform size={20} />
            </div>
            <div className="brand-copy">
              <span className="brand-name">NOVA</span>
              <span className="brand-sub">STUDIO</span>
              <a className="creator-credit" href="https://www.instagram.com/aldehyde_fragrance/" target="_blank" rel="noopener noreferrer" aria-label="By Ehsan A. — Instagram">
                By Ehsan A.
              </a>
            </div>
          </div>
        </div>
        <div className="project-block">
          <input
            className="project-name-input"
            value={nameDraft}
            onChange={(event) => setNameDraft(event.target.value)}
            onBlur={commitName}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.currentTarget.blur();
              } else if (event.key === 'Escape') {
                cancelName.current = true;
                setNameDraft(project.name);
                event.currentTarget.blur();
              }
            }}
            aria-label="Project name"
            spellCheck={false}
          />
          <div className="project-save-state">
            {dirty ? <CloudOff size={12} /> : <Cloud size={12} />}
            <span>
              {dirty
                ? 'Unsaved changes'
                : lastSavedAt
                  ? `Saved ${new Date(lastSavedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                  : 'Local project'}
            </span>
            <span className="pro-pill">PRO</span>
          </div>
        </div>
      </div>

      <div className="topbar-center">
        <div className="transport-cluster">
          <button
            className="icon-button subtle"
            onClick={undo}
            disabled={history.length === 0}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
          >
            <Undo2 size={16} />
          </button>
          <button
            className="icon-button subtle"
            onClick={redo}
            disabled={future.length === 0}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
          >
            <Redo2 size={16} />
          </button>
          <div className="transport-divider" />
          <button className="icon-button subtle" onClick={stop} title="Stop (Return)" aria-label="Stop">
            <Square size={15} fill="currentColor" />
          </button>
          <button
            className={`transport-play ${isPlaying ? 'is-playing' : ''}`}
            onClick={() => (isPlaying ? pause() : void play())}
            title="Play / Pause (Space)"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <Pause size={20} fill="currentColor" /> : <Play size={20} fill="currentColor" />}
          </button>
          <button
            className={`transport-record ${isRecording ? 'is-recording' : ''}`}
            onClick={() => void toggleRecord()}
            title={isRecording ? 'Stop recording (R)' : 'Record audio (R)'}
            aria-label={isRecording ? 'Stop recording' : 'Record'}
            aria-pressed={isRecording}
          >
            <Circle size={16} fill="currentColor" />
          </button>
          <button
            className={`icon-button ${project.loopEnabled ? 'is-active' : ''}`}
            onClick={toggleLoop}
            title="Loop region (L)"
            aria-label="Toggle loop"
          >
            <Repeat2 size={16} />
          </button>
          <button
            className={`icon-button ${project.metronome ? 'is-active' : ''}`}
            onClick={toggleMetronome}
            title="Metronome (M)"
            aria-label="Toggle metronome"
          >
            <Timer size={16} />
          </button>
          <div className="transport-divider" />
          <button
            type="button"
            className={`transport-lcd ${isRecording ? 'is-recording' : isPlaying ? 'is-playing' : ''}`}
            onClick={() => setPlayhead(0)}
            title="Playhead position · Click to return to start"
            aria-label="Playhead position, click to reset to start"
          >
            <span className="lcd-bars">{formatBarBeat(playhead, project.bpm)}</span>
            <span className="lcd-time">{formatTimecode(playhead)}</span>
          </button>
        </div>

        <div className="session-settings">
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
      </div>

      <div className="topbar-right">
        <button
          className="ghost-button shortcuts-button"
          onClick={() => setModal('shortcuts')}
          title="Keyboard shortcuts"
        >
          <Keyboard size={16} />
          <span>Shortcuts</span>
        </button>
        <button
          className="ghost-button projects-button"
          onClick={() => setModal('projects')}
          title="Open project browser"
        >
          <FolderOpen size={16} />
          <span>Projects</span>
        </button>
        <button className="ghost-button save-button" onClick={() => void saveCurrentProject()} title="Save project (Ctrl+S)">
          <Save size={16} />
          <span>Save</span>
        </button>
        <button
          className="primary-button export-button"
          onClick={() => setModal('export')}
          disabled={exporting}
          title="Export mixdown"
        >
          <Download size={16} />
          <span>{exporting ? 'Rendering…' : 'Export'}</span>
        </button>
        <div className="avatar" title="Local Studio Profile">
          NS
        </div>
      </div>
    </header>
  );
}
