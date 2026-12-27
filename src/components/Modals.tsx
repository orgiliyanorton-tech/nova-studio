import { useRef, useState, type ReactNode } from 'react';
import type { WavFormat } from '../audio/wav';
import {
  Check,
  Download,
  FileJson,
  FolderKanban,
  FolderOpen,
  HardDrive,
  Keyboard,
  Layers,
  Loader2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStudio } from '../store/useStudio';

function ModalShell({
  title,
  eyebrow,
  icon,
  children,
  wide = false,
}: {
  title: string;
  eyebrow: string;
  icon: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const setModal = useStudio((state) => state.setModal);
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          setModal(null);
        }
      }}
    >
      <div className={`modal-card ${wide ? 'is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <div className="modal-title-wrap">
            <div className="modal-icon">{icon}</div>
            <div>
              <span className="eyebrow">{eyebrow}</span>
              <h2>{title}</h2>
            </div>
          </div>
          <button className="icon-button subtle" onClick={() => setModal(null)} aria-label="Close dialog">
            <X size={17} />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function ExportModal() {
  const [format, setFormat] = useState<WavFormat>({ sampleRate: 48000, bits: 24 });
  const project = useStudio((state) => state.project);
  const exporting = useStudio((state) => state.exporting);
  const exportWav = useStudio((state) => state.exportWav);
  const exportStems = useStudio((state) => state.exportStems);
  const exportProjectFile = useStudio((state) => state.exportProjectFile);
  const importProjectFile = useStudio((state) => state.importProjectFile);
  const setModal = useStudio((state) => state.setModal);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const audioClips = project.tracks.reduce(
    (count, track) => count + track.clips.filter((clip) => clip.kind === 'audio').length,
    0,
  );
  const midiClips = project.tracks.reduce(
    (count, track) => count + track.clips.filter((clip) => clip.kind === 'midi').length,
    0,
  );

  return (
    <ModalShell title="Export & Share" eyebrow="Render · Download · Archive" icon={<Download size={19} />} wide>
      <div className="export-summary">
        <div>
          <span>Project</span>
          <strong>{project.name}</strong>
        </div>
        <div>
          <span>Tempo</span>
          <strong>{project.bpm} BPM</strong>
        </div>
        <div>
          <span>Content</span>
          <strong>
            {project.tracks.length} tracks · {audioClips} audio · {midiClips} MIDI
          </strong>
        </div>
      </div>

      <div className="wav-format">
        <strong>WAV</strong>
        <select aria-label="Sample rate" value={format.sampleRate} onChange={e => setFormat({...format, sampleRate: e.target.value === '48000' ? 48000 : 44100})}>
          <option value="44100">44.1 kHz</option><option value="48000">48 kHz</option>
        </select>
        <select aria-label="PCM depth" value={format.bits} onChange={e => setFormat({...format, bits: e.target.value === '24' ? 24 : 16})}>
          <option value="16">16-bit</option><option value="24">24-bit</option>
        </select>
      </div>
      <div className="export-options">
        <article className="export-option featured">
          <div className="export-option-icon">
            <Download size={20} />
          </div>
          <div className="export-option-copy">
            <strong>WAV Mixdown</strong>
            <span>Stereo PCM · Full master chain{format.sampleRate === 48000 && ' · Pre-encode LUFS & peak report'}</span>
          </div>
          <button className="primary-button" onClick={() => void exportWav(format)} disabled={exporting}>
            {exporting ? <Loader2 size={15} className="spin" /> : <Download size={15} />}
            {exporting ? 'Rendering…' : 'Export WAV'}
          </button>
        </article>

        <article className="export-option">
          <div className="export-option-icon">
            <Layers size={20} />
          </div>
          <div className="export-option-copy">
            <strong>Track Stems</strong>
            <span>One WAV per track for mixing elsewhere or archiving individual parts</span>
          </div>
          <button className="ghost-button" onClick={() => void exportStems(format)} disabled={exporting}>
            {exporting ? <Loader2 size={15} className="spin" /> : <Layers size={15} />}
            Export stems
          </button>
        </article>

        <article className="export-option">
          <div className="export-option-icon">
            <FileJson size={20} />
          </div>
          <div className="export-option-copy">
            <strong>NOVA Project File</strong>
            <span>Portable .nova.json with arrangement, plugins and embedded audio buffers</span>
          </div>
          <button className="ghost-button" onClick={exportProjectFile} disabled={exporting}>
            <FileJson size={15} />
            Export project
          </button>
        </article>

        <article className="export-option">
          <div className="export-option-icon">
            <Upload size={20} />
          </div>
          <div className="export-option-copy">
            <strong>Import Project File</strong>
            <span>Open a NOVA project file from your computer</span>
          </div>
          <button className="ghost-button" onClick={() => inputRef.current?.click()} disabled={exporting}>
            <Upload size={15} />
            Import project
          </button>
          <input
            ref={inputRef}
            type="file"
            accept=".json,.nova.json,application/json"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) {
                void importProjectFile(file);
                setModal(null);
              }
              event.target.value = '';
            }}
          />
        </article>
      </div>

      <div className="modal-note">
        <Check size={14} />
        <span>
          Offline render ignores Before, Mono, the metronome and the loop region.
        </span>
      </div>
    </ModalShell>
  );
}

function ProjectsModal() {
  const savedProjects = useStudio((state) => state.savedProjects);
  const project = useStudio((state) => state.project);
  const loadSavedProject = useStudio((state) => state.loadSavedProject);
  const deleteSavedProject = useStudio((state) => state.deleteSavedProject);
  const newProject = useStudio((state) => state.newProject);
  const loadDemo = useStudio((state) => state.loadDemo);
  const refreshSavedProjects = useStudio((state) => state.refreshSavedProjects);
  const setModal = useStudio((state) => state.setModal);

  return (
    <ModalShell title="Projects" eyebrow="Local Workspace" icon={<FolderKanban size={19} />} wide>
      <div className="projects-modal-actions">
        <button
          className="project-action-card"
          onClick={() => {
            newProject();
            setModal(null);
          }}
        >
          <Plus size={18} />
          <div>
            <strong>New project</strong>
            <span>Clean session with audio and keys tracks</span>
          </div>
        </button>
        <button
          className="project-action-card"
          onClick={() => {
            loadDemo();
            setModal(null);
          }}
        >
          <Sparkles size={18} />
          <div>
            <strong>Demo session</strong>
            <span>Reload Neon Nights</span>
          </div>
        </button>
        <button className="project-action-card" onClick={() => void refreshSavedProjects()}>
          <HardDrive size={18} />
          <div>
            <strong>Refresh</strong>
            <span>Scan browser storage</span>
          </div>
        </button>
      </div>

      <div className="projects-modal-list">
        {savedProjects.map((saved) => (
          <article key={saved.id} className={`saved-modal-row ${saved.id === project.id ? 'is-current' : ''}`}>
            <button
              className="saved-open"
              onClick={() => {
                void loadSavedProject(saved.id);
                setModal(null);
              }}
            >
              <div className="saved-icon">
                <FolderOpen size={17} />
              </div>
              <div className="saved-copy">
                <strong>{saved.name}</strong>
                <span>
                  {saved.bpm} BPM · {saved.tracks} tracks · {new Date(saved.updatedAt).toLocaleString()}
                </span>
              </div>
              {saved.id === project.id && <em className="current-pill">CURRENT</em>}
            </button>
            <button
              className="icon-button subtle danger"
              onClick={() => void deleteSavedProject(saved.id)}
              aria-label={`Delete ${saved.name}`}
              title="Delete saved project"
            >
              <Trash2 size={15} />
            </button>
          </article>
        ))}
        {savedProjects.length === 0 && (
          <div className="panel-empty compact">
            <FolderKanban size={22} />
            <strong>No saved projects yet</strong>
            <span>Use Save in the top bar or press Ctrl+S to store this session in your browser.</span>
          </div>
        )}
      </div>
    </ModalShell>
  );
}

function ShortcutsModal() {
  const shortcuts = [
    ['Space', 'Play / Pause'],
    ['Return', 'Stop and return to start'],
    ['R', 'Start / stop audio recording'],
    ['L', 'Toggle loop region'],
    ['M', 'Toggle metronome'],
    ['Ctrl + Z', 'Undo'],
    ['Ctrl + Shift + Z', 'Redo'],
    ['Ctrl + S', 'Save project'],
    ['Delete / Backspace', 'Delete selected clip or MIDI note'],
    ['Esc', 'Close modal or deselect'],
  ];
  return (
    <ModalShell title="Keyboard Shortcuts" eyebrow="Work Faster" icon={<Keyboard size={19} />}>
      <div className="shortcut-list">
        {shortcuts.map(([keys, action]) => (
          <div key={keys} className="shortcut-row">
            <kbd>{keys}</kbd>
            <span>{action}</span>
          </div>
        ))}
      </div>
      <div className="modal-note">
        <Check size={14} />
        <span>Shortcuts are disabled while typing in a text field.</span>
      </div>
    </ModalShell>
  );
}

export function Modals() {
  const modal = useStudio((state) => state.modal);
  if (!modal) {
    return null;
  }
  if (modal === 'export') {
    return <ExportModal />;
  }
  if (modal === 'projects') {
    return <ProjectsModal />;
  }
  return <ShortcutsModal />;
}
