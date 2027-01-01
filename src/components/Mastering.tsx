import { useEffect, useState } from 'react';
import { Activity, CircleDot, Disc3, Headphones, Layers, Mic2, Plus, Radio, Waves, Zap } from 'lucide-react';
import { engine } from '../audio/engine';
import { analyseMix } from '../audio/loudness';
import { getExportContentEnd, renderProjectToBuffer } from '../audio/render';
import { PLUGIN_LIST } from '../audio/pluginDefs';
import { MASTER_PRESETS } from '../constants';
import { buildMasterPreset, useStudio } from '../store/useStudio';
import type { PluginInstance, PluginType, Project } from '../types';
import { MasterFader, OutputMeter, Trim } from './MixControls';
import { PluginChainList } from './PluginCard';

const icons = [Waves, Radio, Zap, Disc3, Mic2, Headphones, Disc3, Layers];
const signature = (plugins: PluginInstance[]) => JSON.stringify(plugins.map(({type, enabled, params}) => [type, enabled, params]));
const presets = Object.keys(MASTER_PRESETS).map((name, i) => ({ name, Icon: icons[i % icons.length], key: signature(buildMasterPreset(name).plugins) }));

function LoudnessCheck({project}: {project: Project}) {
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ lufs: number; peakDb: number; project: Project }>();
  const [target, setTarget] = useState(-14);
  const { showToast, setMasterVolume } = useStudio.getState();
  async function scan() {
    const buffers = engine.getBuffers();
    const length = getExportContentEnd(project, buffers);
    if (!length) return showToast('Add or unmute a clip to measure your mix.');
    if (length > 300) return showToast('Mix check supports up to 5 minutes to limit memory use.');
    setBusy(true);
    try {
      const audio = await renderProjectToBuffer(project, buffers, {sampleRate: 48000});
      const values = analyseMix(audio);
      if (useStudio.getState().project === project) setResult({project, ...values});
      else showToast('Mix changed. Run the check again.');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Could not measure this mix.');
    } finally { setBusy(false); }
  }
  const reading = result?.project === project ? result : null;
  const delta = reading ? Math.min(target - reading.lufs, -1 - reading.peakDb, 20 * Math.log10(1.5 / project.masterVolume)) : 0;
  return <div className="check-mix">
    <div><div><h3>Mix check</h3><small>Full mix · 48 kHz · Stereo</small></div>
      <button className="tint" disabled={busy} onClick={scan}><Activity size={16}/>{busy ? 'Measuring…' : 'Analyze'}</button>
    </div>
    {reading && <>
      <p>Est. {reading.lufs.toFixed(1)} LUFS-I · Sample peak {reading.peakDb.toFixed(1)} dBFS</p>
      <div><select aria-label="Target loudness" value={target} onChange={e => setTarget(Number(e.target.value))}>
        {[-10,-12,-14,-16,-18,-23].map(n => <option value={n} key={n}>{n} LUFS</option>)}
      </select>
      <button disabled={Math.abs(delta) < .05} className="tint" onClick={() => {
        setMasterVolume(project.masterVolume * 10 ** (delta / 20));
        showToast('Output gain updated. Analyze again to verify.');
      }}>{Math.abs(delta) < .05 ? 'No trim' : `Apply ${delta > 0 ? '+' : ''}${delta.toFixed(1)} dB`}</button></div>
      <small>Gain only · limited by −1 dBFS sample peak and fader range. Not a true-peak measurement.</small>
    </>}
  </div>;
}

export function Mastering() {
  const project = useStudio(s => s.project);
  const { applyMasterPreset, addPlugin, removePlugin, togglePlugin, updatePluginParam, movePlugin, reorderPlugin, setMasterVolume } = useStudio.getState();
  const [before, compare] = useState(false);
  const [mono, setMono] = useState(false);
  useEffect(() => { engine.setMonitor(before, mono); }, [before, mono]);
  useEffect(() => () => engine.setMonitor(false, false), []);
  const key = signature(project.masterPlugins);
  const active = presets.find(p => p.key === key)?.name;
  return <section className="finish">
    <div className="mix-heading">
      <h2>Master</h2>
      <div className="segment"><button aria-pressed={before} onClick={() => compare(true)}>Before</button><button aria-pressed={!before} onClick={() => compare(false)}>After</button></div>
      <button className="mono" aria-pressed={mono} onClick={() => setMono(!mono)}><CircleDot size={15}/>Mono</button>
    </div>
    <div className="finish-scroll">
      <div className="finish-main">
        <div className="monitor-card">
          <div className="monitor-title"><span className="overline">{mono ? 'MONO' : 'STEREO'} · {before ? 'DRY' : 'MASTER'} / dBFS</span><span>Tap peak to reset</span></div>
          <OutputMeter detailed mode={`${before}${mono}${active}`}/>
          <MasterFader/>
          <div className="fine-row"><small>Output gain</small><Trim value={project.masterVolume} onChange={setMasterVolume}/></div>
          {(before || mono) && <p>Monitor only. Export uses the stereo master.</p>}
        </div>
        <div className="styles-head"><h3>Mastering styles</h3><small>{active || 'Custom chain'}</small></div>
        <div className="styles-grid">{presets.map(({name, Icon}) => <button key={name} aria-pressed={name === active} title={MASTER_PRESETS[name].description} onClick={() => { compare(false); applyMasterPreset(name); }}><Icon size={18}/>{name}</button>)}</div>
        {active && <p>{MASTER_PRESETS[active].description}</p>}
        <LoudnessCheck project={project}/>
      </div>
      <div className="finish-chain">
        <div className="styles-head"><h3>Master chain</h3>
          <label className="add-plugin-select"><Plus size={14}/>
            <select aria-label="Add master effect" value="" onChange={e => { if (e.target.value) addPlugin('master', e.target.value as PluginType); }}>
              <option value="">Add effect</option>
              {Object.entries(PLUGIN_LIST.filter(p => p.type !== 'autotune').reduce<Record<string, typeof PLUGIN_LIST>>((groups, plugin) => {
                (groups[plugin.category] ??= []).push(plugin);
                return groups;
              }, {})).map(([category, plugins]) => (
                <optgroup key={category} label={category}>
                  {plugins.map(plugin => <option key={plugin.type} value={plugin.type}>{plugin.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
        <PluginChainList plugins={project.masterPlugins} scopeKey="master" emptyTitle="No processors" emptyDescription="Add an effect or choose a style."
          onToggle={id => togglePlugin('master', id)} onRemove={id => removePlugin('master', id)}
          onMove={(id, direction) => movePlugin('master', id, direction)} onReorder={(from,to) => reorderPlugin('master',from,to)}
          onParam={(id,param,value) => updatePluginParam('master',id,param,value)}/>
      </div>
    </div>
  </section>;
}
