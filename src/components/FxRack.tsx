import { AudioWaveform, Drum, Mic, Piano, Plus, Power, Sparkles } from 'lucide-react';
import { PLUGIN_LIST } from '../audio/pluginDefs';
import { INSTRUMENT_PRESETS, VOCAL_CHAINS } from '../constants';
import { useStudio } from '../store/useStudio';
import type { PluginType } from '../types';
import { Knob } from './controls';
import { PluginChainList } from './PluginCard';
import { VocalAssistant } from './VocalAssistant';

export function FxRack() {
  const project = useStudio((state) => state.project);
  const selectedTrackId = useStudio((state) => state.selectedTrackId);
  const selectedClipId = useStudio((state) => state.selectedClipId);
  const selectTrack = useStudio((state) => state.selectTrack);
  const addPlugin = useStudio((state) => state.addPlugin);
  const removePlugin = useStudio((state) => state.removePlugin);
  const togglePlugin = useStudio((state) => state.togglePlugin);
  const updatePluginParam = useStudio((state) => state.updatePluginParam);
  const movePlugin = useStudio((state) => state.movePlugin);
  const reorderPlugin = useStudio((state) => state.reorderPlugin);
  const applyVocalChain = useStudio((state) => state.applyVocalChain);
  const setTrackInstrument = useStudio((state) => state.setTrackInstrument);
  const updateInstrument = useStudio((state) => state.updateInstrument);
  const track = project.tracks.find((item) => item.id === selectedTrackId);

  if (!track) {
    return (
      <div className="panel-empty">
        <Sparkles size={22} />
        <strong>Select a track to open its FX rack</strong>
        <span>Every track has its own insert chain and instrument settings.</span>
      </div>
    );
  }

  const TrackIcon = track.type === 'audio' ? AudioWaveform : track.type === 'drum' ? Drum : Piano;
  const anyPluginEnabled = track.plugins.some((plugin) => plugin.enabled);
  const toggleAllPlugins = () => {
    const shouldEnable = !anyPluginEnabled;
    for (const plugin of track.plugins) {
      if (plugin.enabled !== shouldEnable) {
        togglePlugin('track', plugin.id, track.id);
      }
    }
  };

  return (
    <div className="fx-panel">
      <div className="panel-heading">
        <div className="panel-title-with-icon">
          <div className="panel-track-icon" style={{ background: track.color }}>
            <TrackIcon size={15} />
          </div>
          <div>
            <span className="eyebrow">Insert Chain · Mix FX</span>
            <div className="fx-track-switcher-row">
              <select
                className="fx-track-switcher"
                value={track.id}
                onChange={(event) => selectTrack(event.target.value)}
                aria-label="Switch track in FX Rack"
              >
                {project.tracks.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.plugins.length} FX)
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
        <div className="panel-heading-actions">
          {track.plugins.length > 0 && (
            <button
              type="button"
              className={`mini-action ${anyPluginEnabled ? '' : 'is-bypassed-pill'}`}
              onClick={toggleAllPlugins}
              title={anyPluginEnabled ? 'Bypass all track effects (A/B compare)' : 'Enable all track effects'}
            >
              <Power size={13} />
              {anyPluginEnabled ? 'A/B Bypass' : 'FX Bypassed'}
            </button>
          )}
          <label className="add-plugin-select vocal-chain-select">
            <Mic size={14} />
            <select
              value=""
              onChange={(event) => {
                const name = event.target.value;
                if (name) {
                  applyVocalChain(name, track.id);
                }
                event.target.value = '';
              }}
              aria-label="Apply vocal chain"
            >
              <option value="">Vocal chain…</option>
              {Object.entries(VOCAL_CHAINS).map(([name, chain]) => (
                <option key={name} value={name} title={chain.description}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label className="add-plugin-select">
            <Plus size={14} />
            <select
              value=""
              onChange={(event) => {
                const type = event.target.value as PluginType;
                if (type) {
                  addPlugin('track', type, track.id);
                }
                event.target.value = '';
              }}
              aria-label="Add effect plugin"
            >
              <option value="">Add effect…</option>
              {Object.entries(PLUGIN_LIST.filter((plugin) => plugin.type !== 'maximizer').reduce<Record<string, typeof PLUGIN_LIST>>((groups, plugin) => {
                (groups[plugin.category] ??= []).push(plugin);
                return groups;
              }, {})).map(([category, plugins]) => (
                <optgroup key={category} label={category}>
                  {plugins.map((plugin) => <option key={plugin.type} value={plugin.type}>{plugin.name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="fx-content">
        {track.type === 'audio' && <VocalAssistant track={track} selectedClipId={selectedClipId} />}
        {track.type === 'midi' && track.instrument && (
          <article className="instrument-editor-card">
            <div className="instrument-editor-head">
              <div>
                <span className="eyebrow">MIDI Instrument</span>
                <h4>{track.instrument.preset}</h4>
              </div>
              <select
                value={track.instrument.preset}
                onChange={(event) => setTrackInstrument(track.id, event.target.value)}
                aria-label="Instrument preset"
              >
                {Object.keys(INSTRUMENT_PRESETS).map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>
            <div className="instrument-knobs">
              <Knob
                value={track.instrument.attack}
                min={0.002}
                max={1.5}
                step={0.002}
                label="Attack"
                accent={track.color}
                size={48}
                formatValue={(value) => `${Math.round(value * 1000)} ms`}
                onChange={(value) => updateInstrument(track.id, { attack: value })}
                onReset={() => updateInstrument(track.id, { attack: INSTRUMENT_PRESETS[track.instrument!.preset]?.attack ?? 0.01 })}
              />
              <Knob
                value={track.instrument.decay}
                min={0.01}
                max={2}
                step={0.01}
                label="Decay"
                accent={track.color}
                size={48}
                formatValue={(value) => `${value.toFixed(2)} s`}
                onChange={(value) => updateInstrument(track.id, { decay: value })}
              />
              <Knob
                value={track.instrument.sustain}
                min={0.01}
                max={1}
                step={0.01}
                label="Sustain"
                accent={track.color}
                size={48}
                formatValue={(value) => `${Math.round(value * 100)}%`}
                onChange={(value) => updateInstrument(track.id, { sustain: value })}
              />
              <Knob
                value={track.instrument.release}
                min={0.02}
                max={3}
                step={0.01}
                label="Release"
                accent={track.color}
                size={48}
                formatValue={(value) => `${value.toFixed(2)} s`}
                onChange={(value) => updateInstrument(track.id, { release: value })}
              />
              <Knob
                value={track.instrument.cutoff}
                min={100}
                max={12000}
                step={10}
                label="Cutoff"
                accent={track.color}
                size={48}
                formatValue={(value) => (value >= 1000 ? `${(value / 1000).toFixed(2)} kHz` : `${Math.round(value)} Hz`)}
                onChange={(value) => updateInstrument(track.id, { cutoff: value })}
              />
              <Knob
                value={track.instrument.resonance}
                min={0.1}
                max={20}
                step={0.1}
                label="Resonance"
                accent={track.color}
                size={48}
                formatValue={(value) => `${value.toFixed(1)} Q`}
                onChange={(value) => updateInstrument(track.id, { resonance: value })}
              />
              <Knob
                value={track.instrument.detune}
                min={0}
                max={30}
                step={1}
                label="Detune"
                accent={track.color}
                size={48}
                formatValue={(value) => `${Math.round(value)} ct`}
                onChange={(value) => updateInstrument(track.id, { detune: value })}
              />
              <Knob
                value={track.instrument.octave}
                min={-2}
                max={2}
                step={1}
                label="Octave"
                accent={track.color}
                size={48}
                formatValue={(value) => `${value > 0 ? '+' : ''}${value}`}
                onChange={(value) => updateInstrument(track.id, { octave: value })}
                onReset={() => updateInstrument(track.id, { octave: 0 })}
              />
            </div>
          </article>
        )}

        {track.type === 'drum' && (
          <article className="instrument-editor-card drum-engine-card">
            <div className="instrument-editor-head">
              <div>
                <span className="eyebrow">Drum Engine</span>
                <h4>Beat Lab Procedural Kit</h4>
              </div>
              <Drum size={20} />
            </div>
            <p>
              Eight synthesized drum voices with velocity-sensitive transients. Open the Beat Lab tab to
              program steps, preview sounds and build patterns.
            </p>
          </article>
        )}

        <PluginChainList
          plugins={track.plugins}
          scopeKey={track.id}
          emptyTitle="No insert effects yet"
          emptyDescription="Choose an effect from “Add effect…” to shape this track’s tone, space and dynamics."
          onToggle={(pluginId) => togglePlugin('track', pluginId, track.id)}
          onRemove={(pluginId) => removePlugin('track', pluginId, track.id)}
          onMove={(pluginId, direction) => movePlugin('track', pluginId, direction, track.id)}
          onReorder={(fromIndex, toIndex) => reorderPlugin('track', fromIndex, toIndex, track.id)}
          onParam={(pluginId, key, value) => updatePluginParam('track', pluginId, key, value, track.id)}
        />
      </div>
    </div>
  );
}
