import type { CSSProperties } from 'react';
import { ChevronDown, ChevronUp, GripVertical, Power, X } from 'lucide-react';
import { PLUGIN_DEFINITIONS, formatParamValue } from '../audio/pluginDefs';
import type { PluginInstance } from '../types';
import { Knob } from './controls';

interface PluginCardProps {
  plugin: PluginInstance;
  onToggle: () => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  onParam: (key: string, value: number) => void;
}

export function PluginCard({ plugin, onToggle, onRemove, onMove, onParam }: PluginCardProps) {
  const definition = PLUGIN_DEFINITIONS[plugin.type];
  return (
    <article
      className={`plugin-card ${plugin.enabled ? '' : 'is-bypassed'}`}
      style={{ '--plugin-accent': definition.accent } as CSSProperties}
    >
      <div className="plugin-card-header">
        <div className="plugin-drag">
          <GripVertical size={14} />
        </div>
        <div className="plugin-title">
          <div className="plugin-name-row">
            <strong>{definition.name}</strong>
            <span className="plugin-category">{definition.category}</span>
          </div>
          <p>{definition.description}</p>
        </div>
        <div className="plugin-actions">
          <button
            className={`plugin-icon-button ${plugin.enabled ? 'is-on' : ''}`}
            onClick={onToggle}
            title={plugin.enabled ? 'Bypass plugin' : 'Enable plugin'}
            aria-label={plugin.enabled ? 'Bypass plugin' : 'Enable plugin'}
          >
            <Power size={14} />
          </button>
          <button
            className="plugin-icon-button"
            onClick={() => onMove(-1)}
            title="Move earlier in chain"
            aria-label="Move plugin up"
          >
            <ChevronUp size={14} />
          </button>
          <button
            className="plugin-icon-button"
            onClick={() => onMove(1)}
            title="Move later in chain"
            aria-label="Move plugin down"
          >
            <ChevronDown size={14} />
          </button>
          <button
            className="plugin-icon-button danger"
            onClick={onRemove}
            title="Remove plugin"
            aria-label="Remove plugin"
          >
            <X size={14} />
          </button>
        </div>
      </div>
      <div className="plugin-knobs">
        {definition.params.map((param) =>
          param.options ? (
            <label key={param.key} className="plugin-select-param">
              <span className="plugin-select-label">{param.label}</span>
              <select
                value={String(plugin.params[param.key] ?? param.defaultValue)}
                onChange={(event) => onParam(param.key, Number(event.target.value))}
                aria-label={param.label}
              >
                {param.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <Knob
              key={param.key}
              value={plugin.params[param.key] ?? param.defaultValue}
              min={param.min}
              max={param.max}
              step={param.step}
              label={param.label}
              accent={definition.accent}
              size={56}
              formatValue={(value) => formatParamValue(value, param.unit)}
              onChange={(value) => onParam(param.key, value)}
              onReset={() => onParam(param.key, param.defaultValue)}
            />
          ),
        )}
      </div>
    </article>
  );
}
