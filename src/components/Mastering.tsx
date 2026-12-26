import { useEffect, useState } from 'react';
import { Gauge, Plus, Power, Sparkles, Wand2 } from 'lucide-react';
import { engine } from '../audio/engine';
import { PLUGIN_LIST } from '../audio/pluginDefs';
import { MASTER_PRESETS, gainToDb } from '../constants';
import { useStudio } from '../store/useStudio';
import type { PluginType } from '../types';
import { Knob, LevelMeter } from './controls';
import { PluginCard } from './PluginCard';

export function Mastering() {
  const project = useStudio((state) => state.project);
  const applyMasterPreset = useStudio((state) => state.applyMasterPreset);
  const addPlugin = useStudio((state) => state.addPlugin);
  const removePlugin = useStudio((state) => state.removePlugin);
  const togglePlugin = useStudio((state) => state.togglePlugin);
  const updatePluginParam = useStudio((state) => state.updatePluginParam);
  const movePlugin = useStudio((state) => state.movePlugin);
  const setMasterVolume = useStudio((state) => state.setMasterVolume);
  const [level, setLevel] = useState(0);
  const [activePreset, setActivePreset] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = engine.getMasterLevel();
      setLevel((prev) => (Math.abs(prev - next) < 0.004 ? prev : next));
    }, 70);
    return () => window.clearInterval(timer);
  }, []);

  const db = gainToDb(project.masterVolume);
  const anyMasterEnabled = project.masterPlugins.some((plugin) => plugin.enabled);
  const toggleAllMasterPlugins = () => {
    const shouldEnable = !anyMasterEnabled;
    for (const plugin of project.masterPlugins) {
      if (plugin.enabled !== shouldEnable) {
        togglePlugin('master', plugin.id);
      }
    }
  };

  return (
    <div className="mastering-panel">
      <div className="panel-heading">
        <div className="panel-title-with-icon">
          <div className="panel-track-icon master-icon">
            <Gauge size={15} />
          </div>
          <div>
            <span className="eyebrow">Final Stage · Loudness & Tone</span>
            <h3>Mastering Suite</h3>
          </div>
        </div>
        <div className="panel-heading-actions">
          {project.masterPlugins.length > 0 && (
            <button
              type="button"
              className={`mini-action ${anyMasterEnabled ? '' : 'is-bypassed-pill'}`}
              onClick={toggleAllMasterPlugins}
              title={anyMasterEnabled ? 'Bypass master chain to compare before/after' : 'Enable master chain'}
            >
              <Power size={13} />
              {anyMasterEnabled ? 'A/B Compare' : 'Master Bypassed'}
            </button>
          )}
          <label className="add-plugin-select">
            <Plus size={14} />
            <select
              value=""
              onChange={(event) => {
                const type = event.target.value as PluginType;
                if (type) {
                  addPlugin('master', type);
                }
                event.target.value = '';
              }}
              aria-label="Add master effect"
            >
              <option value="">Add master processor…</option>
              {PLUGIN_LIST.filter((plugin) => plugin.type !== 'autotune').map((plugin) => (
                <option key={plugin.type} value={plugin.type}>
                  {plugin.name} · {plugin.category}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="mastering-content">
        <aside className="master-control-card">
          <div className="master-card-top">
            <span className="pro-pill">PRO</span>
            <span className="master-stereo">STEREO OUT</span>
          </div>
          <div className="master-meter-wrap">
            <LevelMeter level={level} />
            <div className="master-meter-scale">
              <span>0</span>
              <span>-6</span>
              <span>-12</span>
              <span>-24</span>
              <span>-48</span>
            </div>
          </div>
          <div className="master-volume-row">
            <Knob
              value={project.masterVolume}
              min={0}
              max={1.5}
              step={0.01}
              label="Master"
              accent="#22c55e"
              size={64}
              formatValue={(value) => {
                const valueDb = gainToDb(value);
                return valueDb <= -60 ? '-∞ dB' : `${valueDb > 0 ? '+' : ''}${valueDb.toFixed(1)} dB`;
              }}
              onChange={setMasterVolume}
              onReset={() => setMasterVolume(0.9)}
            />
            <div className="master-readout">
              <span>Output gain</span>
              <strong>{db <= -60 ? '-∞' : `${db > 0 ? '+' : ''}${db.toFixed(1)}`} dB</strong>
              <small>{project.masterPlugins.filter((plugin) => plugin.enabled).length} processors active</small>
            </div>
          </div>
          <div className="master-presets">
            <div className="section-label">
              <span>Mastering presets</span>
              <Wand2 size={13} />
            </div>
            <div className="master-preset-grid">
              {Object.entries(MASTER_PRESETS).map(([name, preset]) => (
                <button
                  key={name}
                  className={`master-preset ${activePreset === name ? 'is-active' : ''}`}
                  onClick={() => {
                    setActivePreset(name);
                    applyMasterPreset(name);
                  }}
                  title={preset.description}
                >
                  <strong>{name}</strong>
                  <span>{preset.plugins.length} stages</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        <div className="plugin-chain master-chain">
          {project.masterPlugins.map((plugin) => (
            <PluginCard
              key={plugin.id}
              plugin={plugin}
              onToggle={() => togglePlugin('master', plugin.id)}
              onRemove={() => removePlugin('master', plugin.id)}
              onMove={(direction) => movePlugin('master', plugin.id, direction)}
              onParam={(key, value) => updatePluginParam('master', plugin.id, key, value)}
            />
          ))}
          {project.masterPlugins.length === 0 && (
            <div className="empty-chain">
              <div className="empty-chain-icon">
                <Sparkles size={22} />
              </div>
              <strong>Your master bus is clean</strong>
              <span>Add a processor or choose a mastering preset to finish your mix.</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
