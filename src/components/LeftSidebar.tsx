import { useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  Clock,
  Drum,
  FileAudio,
  FolderKanban,
  FolderOpen,
  FolderUp,
  Layers,
  Music2,
  Pause,
  Piano,
  Play,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { engine } from '../audio/engine';
import { LOOP_DEFINITIONS, LOOP_PACKS, loopDuration } from '../audio/loops';
import { INSTRUMENT_PRESETS } from '../constants';
import { useStudio, type LeftTab } from '../store/useStudio';
import type { LoopDefinition } from '../types';

const TABS: { id: LeftTab; label: string; icon: typeof Music2 }[] = [
  { id: 'loops', label: 'Loops', icon: Music2 },
  { id: 'instruments', label: 'Instruments', icon: Piano },
  { id: 'files', label: 'Files', icon: FolderUp },
  { id: 'projects', label: 'Projects', icon: FolderKanban },
];

const INSTRUMENT_DESCRIPTIONS: Record<string, string> = {
  'Neon Keys': 'Bright poly keys with a fast, expressive envelope.',
  'Warm Pad': 'Slow-blooming stereo pad for wide harmonic beds.',
  'Acid Bass': 'Resonant mono bass with a snappy filter contour.',
  'Glass Pluck': 'Glassy, percussive plucks for arps and hooks.',
  'Analog Lead': 'Bold square-wave lead for memorable top lines.',
  'Velvet Strings': 'Lush, slow strings for cinematic arrangements.',
  'Sub Pulse': 'Deep sine sub with a controlled pulse.',
};

function loopBars(loop: LoopDefinition): number[] {
  const seed = loop.id.split('').reduce((sum, char) => sum + char.charCodeAt(0), 0);
  return Array.from({ length: 28 }, (_, index) => {
    const value = Math.abs(Math.sin(seed * 0.013 + index * 0.71) * Math.cos(index * 0.23 + seed));
    return 0.2 + value * 0.8;
  });
}

export function LeftSidebar() {
  const leftTab = useStudio((state) => state.leftTab);
  const setLeftTab = useStudio((state) => state.setLeftTab);
  const libraryPack = useStudio((state) => state.libraryPack);
  const setLibraryPack = useStudio((state) => state.setLibraryPack);
  const librarySearch = useStudio((state) => state.librarySearch);
  const setLibrarySearch = useStudio((state) => state.setLibrarySearch);
  const previewLoopId = useStudio((state) => state.previewLoopId);
  const setPreviewLoopId = useStudio((state) => state.setPreviewLoopId);
  const project = useStudio((state) => state.project);
  const savedProjects = useStudio((state) => state.savedProjects);
  const addLoopClip = useStudio((state) => state.addLoopClip);
  const addLoopToNewTrack = useStudio((state) => state.addLoopToNewTrack);
  const addMidiTrack = useStudio((state) => state.addMidiTrack);
  const addDrumTrack = useStudio((state) => state.addDrumTrack);
  const importAudioFiles = useStudio((state) => state.importAudioFiles);
  const importProjectFile = useStudio((state) => state.importProjectFile);
  const loadSavedProject = useStudio((state) => state.loadSavedProject);
  const deleteSavedProject = useStudio((state) => state.deleteSavedProject);
  const newProject = useStudio((state) => state.newProject);
  const loadDemo = useStudio((state) => state.loadDemo);
  const refreshSavedProjects = useStudio((state) => state.refreshSavedProjects);
  const showToast = useStudio((state) => state.showToast);
  const setSidebarOpen = useStudio((state) => state.setSidebarOpen);
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const projectInputRef = useRef<HTMLInputElement | null>(null);
  const previewTimerRef = useRef<number | null>(null);
  const [draggingFiles, setDraggingFiles] = useState(false);

  const filteredLoops = useMemo(() => {
    const query = librarySearch.trim().toLowerCase();
    return LOOP_DEFINITIONS.filter((loop) => {
      const packMatches = libraryPack === 'All' || loop.pack === libraryPack;
      const searchMatches =
        !query ||
        `${loop.name} ${loop.pack} ${loop.genre} ${loop.description}`.toLowerCase().includes(query);
      return packMatches && searchMatches;
    });
  }, [libraryPack, librarySearch]);

  const filteredInstruments = useMemo(() => {
    const query = librarySearch.trim().toLowerCase();
    return Object.entries(INSTRUMENT_PRESETS).filter(([name, preset]) =>
      !query
        ? true
        : `${name} ${preset.waveform} ${preset.preset}`.toLowerCase().includes(query),
    );
  }, [librarySearch]);

  const handlePreviewLoop = (loop: LoopDefinition) => {
    if (previewLoopId === loop.id) {
      engine.stopPreview();
      setPreviewLoopId(null);
      if (previewTimerRef.current !== null) {
        window.clearTimeout(previewTimerRef.current);
        previewTimerRef.current = null;
      }
      return;
    }
    engine.stopPreview();
    setPreviewLoopId(loop.id);
    void engine.previewLoop(loop, project.bpm);
    if (previewTimerRef.current !== null) {
      window.clearTimeout(previewTimerRef.current);
    }
    previewTimerRef.current = window.setTimeout(() => {
      setPreviewLoopId(null);
      previewTimerRef.current = null;
    }, loopDuration(loop, project.bpm) * 1000 + 250);
  };

  const handleAudioFiles = async (files: FileList | File[]) => {
    const list = Array.from(files);
    const projectFiles = list.filter((file) => file.name.toLowerCase().endsWith('.json'));
    const audioFiles = list.filter((file) => file.type.startsWith('audio/') || /\.(wav|mp3|ogg|m4a|aac|flac)$/i.test(file.name));
    if (projectFiles.length > 0) {
      await importProjectFile(projectFiles[0]);
    }
    if (audioFiles.length > 0) {
      await importAudioFiles(audioFiles);
    }
    if (projectFiles.length === 0 && audioFiles.length === 0) {
      showToast('Choose an audio file or a .nova.json project file');
    }
  };

  const audioClips = project.tracks.flatMap((track) =>
    track.clips.filter((clip) => clip.kind === 'audio').map((clip) => ({ clip, track })),
  );

  const closeDrawer = () => setSidebarOpen(false);

  return (
    <aside className="left-sidebar">
      <div className="sidebar-mobile-head">
        <span className="sidebar-mobile-title">
          <Layers size={15} />
          Library
        </span>
        <button className="icon-button subtle" onClick={closeDrawer} aria-label="Close library">
          <X size={17} />
        </button>
      </div>
      <nav className="library-tabs" aria-label="Library sections">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              className={`library-tab ${leftTab === tab.id ? 'is-active' : ''}`}
              onClick={() => setLeftTab(tab.id)}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {leftTab === 'loops' && (
        <div className="library-body">
          <div className="library-heading">
            <div>
              <span className="eyebrow">Sound Library</span>
              <h2>Loops & Ideas</h2>
            </div>
            <span className="count-badge">{filteredLoops.length}</span>
          </div>
          <label className="search-box">
            <Search size={14} />
            <input
              value={librarySearch}
              onChange={(event) => setLibrarySearch(event.target.value)}
              placeholder="Search loops, packs, genres…"
            />
          </label>
          <div className="chip-row">
            {['All', ...LOOP_PACKS].map((pack) => (
              <button
                key={pack}
                className={`filter-chip ${libraryPack === pack ? 'is-active' : ''}`}
                onClick={() => setLibraryPack(pack)}
              >
                {pack}
              </button>
            ))}
          </div>
          <div className="loop-list">
            {filteredLoops.map((loop) => {
              const isPreviewing = previewLoopId === loop.id;
              return (
                <article key={loop.id} className="loop-card" style={{ '--loop-color': loop.color } as CSSProperties}>
                  <div className="loop-card-top">
                    <button
                      className={`preview-button ${isPreviewing ? 'is-playing' : ''}`}
                      onClick={() => handlePreviewLoop(loop)}
                      aria-label={isPreviewing ? `Stop preview of ${loop.name}` : `Preview ${loop.name}`}
                    >
                      {isPreviewing ? <Pause size={14} fill="currentColor" /> : <Play size={14} fill="currentColor" />}
                    </button>
                    <div className="loop-card-title">
                      <strong>{loop.name}</strong>
                      <span>
                        {loop.genre} · {loop.bars} bars · {loop.bpm} BPM
                      </span>
                    </div>
                    <span className="loop-kind">{loop.kind}</span>
                  </div>
                  <div className="loop-wave" aria-hidden="true">
                    {loopBars(loop).map((height, index) => (
                      <span key={index} style={{ height: `${Math.round(height * 100)}%` }} />
                    ))}
                  </div>
                  <p>{loop.description}</p>
                  <div className="loop-card-actions">
                    <button
                      className="mini-action primary"
                      onClick={() => {
                        addLoopClip(loop.id);
                        closeDrawer();
                      }}
                    >
                      <Plus size={13} />
                      Add to track
                    </button>
                    <button
                      className="mini-action"
                      onClick={() => {
                        addLoopToNewTrack(loop.id);
                        closeDrawer();
                      }}
                      title="Add on a new audio track"
                    >
                      <Layers size={13} />
                      New track
                    </button>
                  </div>
                </article>
              );
            })}
            {filteredLoops.length === 0 && (
              <div className="empty-library">
                <Music2 size={22} />
                <strong>No loops found</strong>
                <span>Try another pack or search term.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {leftTab === 'instruments' && (
        <div className="library-body">
          <div className="library-heading">
            <div>
              <span className="eyebrow">Playable Instruments</span>
              <h2>Instruments</h2>
            </div>
            <span className="count-badge">{filteredInstruments.length + 1}</span>
          </div>
          <label className="search-box">
            <Search size={14} />
            <input
              value={librarySearch}
              onChange={(event) => setLibrarySearch(event.target.value)}
              placeholder="Search instruments…"
            />
          </label>
          <div className="instrument-list">
            <article className="instrument-card drum-card">
              <div className="instrument-icon">
                <Drum size={20} />
              </div>
              <div className="instrument-copy">
                <strong>Beat Lab Drums</strong>
                <span>8-piece procedural drum kit · step sequencer</span>
                <p>Build punchy beats with kick, snare, clap, hats, toms and crashes.</p>
              </div>
              <button
                className="mini-action primary"
                onClick={() => {
                  addDrumTrack();
                  closeDrawer();
                }}
              >
                <Plus size={13} />
                Add Beat Lab
              </button>
            </article>
            {filteredInstruments.map(([name, preset]) => (
              <article key={name} className="instrument-card">
                <div className="instrument-icon">
                  <Sparkles size={18} />
                </div>
                <div className="instrument-copy">
                  <strong>{name}</strong>
                  <span>
                    {preset.waveform} · attack {(preset.attack * 1000).toFixed(0)} ms · release{' '}
                    {preset.release.toFixed(2)} s
                  </span>
                  <p>{INSTRUMENT_DESCRIPTIONS[name]}</p>
                </div>
                <button
                  className="mini-action primary"
                  onClick={() => {
                    addMidiTrack(name);
                    closeDrawer();
                  }}
                >
                  <Plus size={13} />
                  Add
                </button>
              </article>
            ))}
          </div>
        </div>
      )}

      {leftTab === 'files' && (
        <div className="library-body">
          <div className="library-heading">
            <div>
              <span className="eyebrow">Import & Session</span>
              <h2>Files</h2>
            </div>
          </div>
          <div
            className={`dropzone ${draggingFiles ? 'is-dragging' : ''}`}
            onDragOver={(event) => {
              event.preventDefault();
              setDraggingFiles(true);
            }}
            onDragLeave={() => setDraggingFiles(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDraggingFiles(false);
              void handleAudioFiles(event.dataTransfer.files);
            }}
          >
            <div className="dropzone-icon">
              <Upload size={22} />
            </div>
            <strong>Drop audio or project files</strong>
            <span>WAV, MP3, OGG, M4A, FLAC, or a NOVA .json project</span>
            <div className="dropzone-actions">
              <button className="mini-action primary" onClick={() => audioInputRef.current?.click()}>
                <FileAudio size={13} />
                Import audio
              </button>
              <button className="mini-action" onClick={() => projectInputRef.current?.click()}>
                <FolderOpen size={13} />
                Import project
              </button>
            </div>
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*"
              multiple
              style={{ position: 'fixed', left: '-9999px', width: '1px', height: '1px', opacity: 0 }}
              onChange={(event) => {
                if (event.target.files) {
                  void handleAudioFiles(event.target.files);
                }
                event.target.value = '';
              }}
            />
            <input
              ref={projectInputRef}
              type="file"
              accept=".json,application/json"
              style={{ position: 'fixed', left: '-9999px', width: '1px', height: '1px', opacity: 0 }}
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void importProjectFile(file);
                }
                event.target.value = '';
              }}
            />
          </div>
          <div className="section-label">
            <span>Audio in this session</span>
            <span>{audioClips.length}</span>
          </div>
          <div className="file-list">
            {audioClips.map(({ clip, track }) => (
              <div key={clip.id} className="file-row">
                <div className="file-color" style={{ background: track.color }} />
                <div className="file-copy">
                  <strong>{clip.name}</strong>
                  <span>
                    {track.name} · {clip.duration.toFixed(1)} s
                  </span>
                </div>
                <FileAudio size={15} />
              </div>
            ))}
            {audioClips.length === 0 && (
              <div className="empty-library compact">
                <FileAudio size={20} />
                <strong>No audio clips yet</strong>
                <span>Import a file or add a loop from the library.</span>
              </div>
            )}
          </div>
        </div>
      )}

      {leftTab === 'projects' && (
        <div className="library-body">
          <div className="library-heading">
            <div>
              <span className="eyebrow">Local Workspace</span>
              <h2>Projects</h2>
            </div>
            <button className="icon-button subtle" onClick={() => void refreshSavedProjects()} title="Refresh projects">
              <RefreshCw size={14} />
            </button>
          </div>
          <div className="project-quick-actions">
            <button
              className="project-action-card"
              onClick={() => {
                newProject();
                closeDrawer();
              }}
            >
              <Plus size={18} />
              <div>
                <strong>New project</strong>
                <span>Start with a clean session</span>
              </div>
            </button>
            <button
              className="project-action-card"
              onClick={() => {
                loadDemo();
                closeDrawer();
              }}
            >
              <Sparkles size={18} />
              <div>
                <strong>Demo session</strong>
                <span>Reload Neon Nights</span>
              </div>
            </button>
          </div>
          <div className="section-label">
            <span>Saved in this browser</span>
            <span>{savedProjects.length}</span>
          </div>
          <div className="saved-list">
            {savedProjects.map((saved) => (
              <article key={saved.id} className="saved-card">
                <button
                  className="saved-open"
                  onClick={() => {
                    void loadSavedProject(saved.id);
                    closeDrawer();
                  }}
                >
                  <div className="saved-icon">
                    <FolderKanban size={17} />
                  </div>
                  <div className="saved-copy">
                    <strong>{saved.name}</strong>
                    <span>
                      {saved.bpm} BPM · {saved.tracks} tracks
                    </span>
                    <small>
                      <Clock size={11} /> {new Date(saved.updatedAt).toLocaleString()}
                    </small>
                  </div>
                </button>
                <button
                  className="icon-button subtle danger"
                  onClick={() => void deleteSavedProject(saved.id)}
                  title="Delete saved project"
                  aria-label={`Delete ${saved.name}`}
                >
                  <Trash2 size={14} />
                </button>
              </article>
            ))}
            {savedProjects.length === 0 && (
              <div className="empty-library compact">
                <FolderKanban size={20} />
                <strong>No saved projects</strong>
                <span>Press Save to store this session in your browser.</span>
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
