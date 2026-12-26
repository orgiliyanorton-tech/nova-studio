import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Drum,
  Gauge,
  Maximize2,
  Minimize2,
  Piano,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useStudio, type BottomTab } from '../store/useStudio';
import { AutomationPanel } from './AutomationPanel';
import { BeatLab } from './BeatLab';
import { FxRack } from './FxRack';
import { Mastering } from './Mastering';
import { Mixer } from './Mixer';
import { PianoRoll } from './PianoRoll';

const TABS: { id: BottomTab; label: string; icon: typeof SlidersHorizontal }[] = [
  { id: 'mixer', label: 'Mixer', icon: SlidersHorizontal },
  { id: 'piano', label: 'Piano Roll', icon: Piano },
  { id: 'beat', label: 'Beat Lab', icon: Drum },
  { id: 'fx', label: 'FX Rack', icon: Sparkles },
  { id: 'master', label: 'Mastering', icon: Gauge },
  { id: 'automation', label: 'Automation', icon: Activity },
];

export function BottomDock() {
  const bottomTab = useStudio((state) => state.bottomTab);
  const [expanded, setExpanded] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const [height, setHeight] = useState<number | null>(null);
  const resize = useRef<{ startY: number; height: number } | null>(null);
  const setBottomTab = useStudio((state) => state.setBottomTab);
  const project = useStudio((state) => state.project);
  const selectedTrackId = useStudio((state) => state.selectedTrackId);
  const selectedClipId = useStudio((state) => state.selectedClipId);
  const selectedTrack = project.tracks.find((track) => track.id === selectedTrackId);
  const selectedClip = selectedTrack?.clips.find((clip) => clip.id === selectedClipId);

  useEffect(() => {
    setExpanded(true);
  }, [bottomTab]);

  useEffect(() => {
    const media = window.matchMedia('(min-width: 901px)');
    const onChange = () => { if (media.matches) setFullscreen(false); };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return (
    <section className={`bottom-dock ${expanded ? '' : 'is-collapsed'} ${fullscreen ? 'is-fullscreen' : ''}`} style={height === null ? undefined : { '--dock-height': `${height}px` } as CSSProperties}>
      <div className="dock-resizer" role="separator" aria-label="Resize studio panel (double-click to reset)" aria-orientation="horizontal" tabIndex={0}
        title="Drag to resize · Double-click to reset height"
        onDoubleClick={() => setHeight(null)}
        onPointerDown={(event: PointerEvent<HTMLDivElement>) => {
          const dock = event.currentTarget.parentElement;
          if (!dock) return;
          resize.current = { startY: event.clientY, height: dock.getBoundingClientRect().height };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event: PointerEvent<HTMLDivElement>) => {
          if (!resize.current) return;
          const available = event.currentTarget.parentElement?.parentElement?.getBoundingClientRect().height ?? window.innerHeight;
          setHeight(Math.max(120, Math.min(available - 160, resize.current.height + resize.current.startY - event.clientY)));
        }}
        onPointerUp={() => { resize.current = null; }} onPointerCancel={() => { resize.current = null; }}
        onKeyDown={(event) => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          const available = event.currentTarget.parentElement?.parentElement?.getBoundingClientRect().height ?? window.innerHeight;
          const current = event.currentTarget.parentElement?.getBoundingClientRect().height ?? 336;
          setHeight(Math.max(120, Math.min(available - 160, current + (event.key === 'ArrowUp' ? 24 : -24))));
        }} />
      <div className="dock-mobile-controls">
      <button
        className="dock-mobile-toggle"
        type="button"
        onClick={() => {
          if (expanded) setFullscreen(false);
          setExpanded((previous) => !previous);
        }}
        aria-expanded={expanded}
        aria-controls="studio-dock-content"
      >
        {expanded ? <ChevronDown size={16} /> : <ChevronUp size={16} />}
        <span>{expanded ? 'Hide studio panels' : 'Show studio panels'}</span>
      </button>
      {expanded && (
        <button
          className="dock-fullscreen-toggle"
          type="button"
          onClick={() => setFullscreen((previous) => !previous)}
          aria-label={fullscreen ? 'Exit full screen studio panels' : 'Expand studio panels to full screen'}
          aria-pressed={fullscreen}
          title={fullscreen ? 'Exit full screen' : 'Full screen'}
        >
          {fullscreen ? <Minimize2 size={17} /> : <Maximize2 size={17} />}
          <span>{fullscreen ? 'Restore' : 'Full screen'}</span>
        </button>
      )}
      </div>
      <div className="dock-content" id="studio-dock-content">
      <div className="dock-tabs">
        <div className="dock-tab-list" role="tablist" aria-label="Studio panels">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                className={`dock-tab ${bottomTab === tab.id ? 'is-active' : ''}`}
                onClick={() => setBottomTab(tab.id)}
                role="tab"
                aria-selected={bottomTab === tab.id}
                title={tab.label}
              >
                <Icon size={14} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
        <div className="dock-context">
          {selectedClip ? (
            <>
              <span className="context-dot" style={{ background: selectedClip.color }} />
              <span>{selectedClip.name}</span>
              <em>{selectedClip.kind === 'midi' ? 'MIDI' : 'AUDIO'}</em>
            </>
          ) : selectedTrack ? (
            <>
              <span className="context-dot" style={{ background: selectedTrack.color }} />
              <span>{selectedTrack.name}</span>
              <em>{selectedTrack.type.toUpperCase()}</em>
            </>
          ) : (
            <span>No track selected</span>
          )}
        </div>
      </div>
      <div className="dock-body">
        {bottomTab === 'mixer' && <Mixer />}
        {bottomTab === 'piano' && <PianoRoll />}
        {bottomTab === 'beat' && <BeatLab />}
        {bottomTab === 'fx' && <FxRack />}
        {bottomTab === 'master' && <Mastering />}
        {bottomTab === 'automation' && <AutomationPanel />}
      </div>
      </div>
    </section>
  );
}
