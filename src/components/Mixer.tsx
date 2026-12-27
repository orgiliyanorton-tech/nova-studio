import { useEffect, useState, type CSSProperties } from 'react';
import { AudioWaveform, Drum, Gauge, Piano, Sparkles, Wand2, Upload, ChevronRight, Headphones } from 'lucide-react';
import { engine } from '../audio/engine';
import { useStudio } from '../store/useStudio';
import { MasterFader, MixFader, OutputMeter, Trim } from './MixControls';

function TrackMeters() {
  const playing = useStudio(s => s.isPlaying);
  useEffect(() => {
    if (!playing) return;
    const meters = new Map<string, HTMLElement>();
    const timer = window.setInterval(() => {
      for (const [id, value] of Object.entries(engine.getTrackLevels())) {
        const bar = meters.get(id)?.isConnected ? meters.get(id) : document.getElementById(`meter-${id}`);
        if (bar) {
          meters.set(id, bar);
          bar.style.transform = `scaleX(${Math.sqrt(value)})`;
        }
      }
    }, 60);
    return () => { clearInterval(timer); meters.forEach(bar => { bar.style.transform = ''; }); };
  }, [playing]);
  return null;
}

export function Mixer() {
  const project = useStudio(s => s.project);
  const selected = useStudio(s => s.selectedTrackId);
  const [pan, setPan] = useState(false);
  const [fine, setFine] = useState<string | null>(null);
  const [view, setView] = useState<'all' | 'audio' | 'instruments'>('all');
  const actions = useStudio.getState();
  const solo = project.tracks.some(t => t.solo);
  const empty = project.tracks.every(t => !t.clips.some(c => c.kind === 'audio' || c.notes.length));
  const tracks = project.tracks.filter(t => project.tracks.length <= 5 || view === 'all' || (view === 'audio') === (t.type === 'audio'));
  return <section className="console">
    <TrackMeters />
    <div className="mix-heading">
      <h2>Mixer <sup>{project.tracks.length}</sup></h2>
      <div className="segment"><button aria-pressed={!pan} onClick={() => setPan(false)}>Level</button><button aria-pressed={pan} onClick={() => setPan(true)}>Pan</button></div>
      <button className="tint" onClick={actions.autoMix}><Wand2 size={15}/> Auto Mix</button>
    </div>
    <div className="mix-scroll">
      {empty && <div className="mix-welcome">
        <div><span className="overline">NOVA STUDIO</span><h3>Start a mix</h3></div>
        <label className="tint"><Upload size={15}/> Import<input type="file" accept="audio/*" multiple onChange={e => {
          const files = Array.from(e.target.files || []); e.target.value = '';
          if (files.length) void actions.importAudioFiles(files);
        }}/></label>
        <button onClick={() => {
          if (!actions.dirty || window.confirm('Replace unsaved changes with the demo?')) actions.loadDemo();
        }}><Headphones size={15}/> Demo</button>
      </div>}
      {project.tracks.length > 5 && <div className="filters">{(['all','audio','instruments'] as const).map(id => <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>{id}</button>)}</div>}
      <div className="mix-grid">{tracks.map(track => {
        const Icon = track.type === 'audio' ? AudioWaveform : track.type === 'drum' ? Drum : Piano;
        const value = pan ? track.pan : track.volume;
        const change = (v: number) => pan ? actions.setTrackPan(track.id, v) : actions.setTrackVolume(track.id, v);
        const muted = track.mute || (solo && !track.solo);
        return <article key={track.id} style={{'--ink': track.color} as CSSProperties}
          className={`mix-track ${selected === track.id ? 'current' : ''} ${muted ? 'silent' : ''}`}
          onPointerDown={() => { if (selected !== track.id) actions.selectTrack(track.id); }}>
          <div className="mix-row">
            <button className="mix-name" aria-expanded={fine === track.id} title="Fine adjustment" onClick={() => {
              actions.selectTrack(track.id); setFine(fine === track.id ? null : track.id);
            }}><i><Icon size={18}/></i><span>{track.name}</span><ChevronRight size={14}/></button>
            <button className="mute" aria-label={`Mute ${track.name}`} aria-pressed={track.mute} onClick={() => actions.toggleMute(track.id)}>M</button>
            <button className="solo" aria-label={`Solo ${track.name}`} aria-pressed={track.solo} onClick={() => actions.toggleSolo(track.id)}>S</button>
            <button className="inserts" onClick={() => { actions.selectTrack(track.id); actions.setBottomTab('fx'); }} aria-label={`Effects for ${track.name}`}><Sparkles size={14}/> {track.plugins.length || 'FX'}</button>
          </div>
          <MixFader name={track.name} pan={pan} value={value} onChange={change}/>
          <div className="line-meter"><i id={`meter-${track.id}`}/></div>
          {fine === track.id && <div className="fine-row"><Trim value={value} pan={pan} onChange={change}/><button onClick={() => { actions.selectTrack(track.id); actions.setBottomTab('automation'); }}>Automate</button></div>}
        </article>;
      })}</div>
      <button className="mix-add" onClick={() => { setView('all'); actions.addAudioTrack(); }}>+ Audio track</button>
    </div>
    <div className="mix-output">
      <button className="out-link" onClick={() => actions.setBottomTab('master')}><Gauge size={17}/> Master <ChevronRight size={14}/></button>
      <OutputMeter/>
      <MasterFader/>
    </div>
  </section>;
}
