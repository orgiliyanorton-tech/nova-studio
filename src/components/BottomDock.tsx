import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  Activity,
  PanelsTopLeft,
  ListMusic,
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

function PhoneNav() {
  const tab = useStudio(s => s.bottomTab);
  const go = useStudio(s => s.setBottomTab);
  const [open, setOpen] = useState(false);
  const tools = TABS.filter(t => ['piano','beat','automation'].includes(t.id));
  const currentTool = tools.find(t => t.id === tab);
  const items = [{ id: 'tracks' as const, label: 'Tracks', icon: ListMusic }, ...TABS.filter(t => !tools.includes(t))];
  const choose = (id: BottomTab) => { setOpen(false); go(id); };
  return <nav className="phone-nav" aria-label="Studio">
    {open && <><button className="tools-shade" aria-label="Close tools" onClick={() => setOpen(false)} />
      <div className="tool-pop">{tools.map(({id,label,icon: Icon}) => <button key={id} onClick={() => choose(id)}><Icon size={19}/>{label}</button>)}</div></>}
    {items.map(({id, label, icon: Icon}) => <button key={id} aria-pressed={tab === id} onClick={() => choose(id)}>
      <Icon size={20}/>{id === 'master' ? 'Master' : id === 'fx' ? 'FX' : label}
    </button>)}
    <button aria-expanded={open} aria-pressed={!!currentTool || open} onClick={() => setOpen(!open)}><PanelsTopLeft size={20}/>{currentTool?.label || 'Tools'}</button>
  </nav>;
}

export function BottomDock() {
  const bottomTab = useStudio((state) => state.bottomTab);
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
    const media = window.matchMedia('(min-width: 961px)');
    const onChange = () => {
      setFullscreen(false);
      if (media.matches && useStudio.getState().bottomTab === 'tracks') setBottomTab('mixer');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  return (
    <section className={`bottom-dock ${bottomTab === 'tracks' ? 'tracks-open' : ''} ${fullscreen ? 'focus-panel' : ''}`} style={height === null ? undefined : { '--dock-height': `${height}px` } as CSSProperties}>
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
      <PhoneNav />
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
        <button className="icon-button" onClick={() => setFullscreen(!fullscreen)} title={fullscreen ? 'Restore timeline' : 'Expand panel'}>
          {fullscreen ? <Minimize2 size={16}/> : <Maximize2 size={16}/>}
        </button>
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
