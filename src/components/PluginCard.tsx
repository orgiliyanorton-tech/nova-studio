import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import {
  Activity,
  AudioLines,
  AudioWaveform,
  ChevronDown,
  Cpu,
  Disc3,
  Filter,
  Flame,
  Gauge,
  GripVertical,
  Layers,
  Mic,
  MoveHorizontal,
  Music2,
  Orbit,
  Power,
  Radio,
  Ratio,
  ShieldCheck,
  Sparkle,
  SlidersHorizontal,
  Sparkles,
  Timer,
  Trash2,
  Wind,
  VolumeX,
  Waves,
  Zap,
} from 'lucide-react';
import { PLUGIN_DEFINITIONS, formatParamValue } from '../audio/pluginDefs';
import type { PluginInstance, PluginType } from '../types';
import { Knob } from './controls';

function getPluginIcon(type: PluginType) {
  switch (type) {
    case 'eq':
    case 'parametricEq':
    case 'vocalEq':
      return SlidersHorizontal;
    case 'compressor':
    case 'vocalComp':
      return Gauge;
    case 'reverb':
    case 'studioReverb':
      return Sparkles;
    case 'delay':
      return Timer;
    case 'chorus':
      return Waves;
    case 'distortion':
      return Flame;
    case 'filter':
      return Filter;
    case 'bitcrusher':
      return Cpu;
    case 'maximizer':
      return Zap;
    case 'deesser':
      return ShieldCheck;
    case 'noiseGate':
      return VolumeX;
    case 'stereoWidth':
      return MoveHorizontal;
    case 'autotune':
      return Mic;
    case 'digiComp':
    case 'fbkComp':
      return Ratio;
    case 'gtrSqueeze':
      return Gauge;
    case 'multiBandComp':
      return Layers;
    case 'shaper':
      return Activity;
    case 'dDelay':
      return Timer;
    case 'filterEcho':
      return Radio;
    case 'vocalVerb':
      return Sparkles;
    case 'shimmer':
      return Sparkle;
    case 'tapeSim':
      return Disc3;
    case 'deltaDriver':
    case 'valveScreamer':
    case 'distortionPlus':
    case 'buzzface':
    case 'fuzzScreamer':
    case 'houseOfMetal':
    case 'mousepro':
    case 'puffPie':
      return Flame;
    case 'phaser':
      return Orbit;
    case 'vibeToo':
    case 'harmonizer':
      return Music2;
    case 'flanger':
      return Waves;
    case 'tremolo':
      return AudioWaveform;
    case 'autoPan':
      return MoveHorizontal;
    case 'ottawa':
      return Wind;
    case 'gater':
      return AudioLines;
    case 'voiceCleaner':
      return Mic;
    default:
      return SlidersHorizontal;
  }
}

interface PluginCardProps {
  plugin: PluginInstance;
  index: number;
  expanded: boolean;
  isDragging?: boolean;
  dropHint?: 'before' | 'after' | null;
  onToggleExpand: () => void;
  onToggle: () => void;
  onRemove: () => void;
  onMove: (direction: -1 | 1) => void;
  onParam: (key: string, value: number) => void;
  onDragHandleDown?: (event: ReactPointerEvent<HTMLElement>, index: number, fromHandle: boolean) => void;
}

function MobileParamControl({
  value,
  min,
  max,
  step,
  label,
  unit,
  accent,
  onChange,
  onReset,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  unit: string;
  accent: string;
  onChange: (value: number) => void;
  onReset: () => void;
}) {
  const commit = (raw: number) => {
    if (!Number.isFinite(raw)) return;
    const snapped = Math.round(raw / step) * step;
    onChange(Math.min(max, Math.max(min, Number(snapped.toFixed(6)))));
  };

  return (
    <div className="mobile-param-control">
      <div className="mobile-param-heading"><span>{label}</span><span className="mobile-param-unit">{unit}</span></div>
      <div className="mobile-param-row">
        <input className="mobile-param-range" type="range" min={min} max={max} step={step} value={value} style={{ accentColor: accent }} aria-label={`${label} slider`} onChange={(event) => commit(Number(event.target.value))} onDoubleClick={onReset} />
        <input className="mobile-param-number" type="number" min={min} max={max} step={step} value={Number.isFinite(value) ? value : min} aria-label={`${label} value`} onFocus={(event) => event.currentTarget.select()} onPointerDown={(event) => event.currentTarget.select()} onClick={(event) => event.currentTarget.select()} onChange={(event) => { if (event.target.value !== '') commit(Number(event.target.value)); }} onBlur={(event) => { if (event.target.value === '') commit(min); }} />
      </div>
    </div>
  );
}

export function PluginCard({
  plugin,
  index,
  expanded,
  isDragging = false,
  dropHint = null,
  onToggleExpand,
  onToggle,
  onRemove,
  onMove,
  onParam,
  onDragHandleDown,
}: PluginCardProps) {
  const definition = PLUGIN_DEFINITIONS[plugin.type];
  const Icon = getPluginIcon(plugin.type);

  const summaryPreview = definition.params
    .slice(0, 3)
    .map((param) => {
      const raw = plugin.params[param.key] ?? param.defaultValue;
      if (param.options) {
        const opt = param.options.find((item) => item.value === raw);
        return `${param.label}: ${opt?.label ?? raw}`;
      }
      return `${param.label}: ${formatParamValue(raw, param.unit)}`;
    })
    .join(' · ');

  return (
    <article
      data-layer-index={index}
      className={[
        'plugin-layer',
        expanded ? 'is-expanded' : '',
        plugin.enabled ? '' : 'is-bypassed',
        isDragging ? 'is-dragging' : '',
        dropHint === 'before' ? 'is-drop-before' : '',
        dropHint === 'after' ? 'is-drop-after' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ '--plugin-accent': definition.accent } as CSSProperties}
    >
      <div
        className="plugin-layer-header"
        onPointerDown={(event) => {
          if (event.pointerType === 'mouse' && event.button === 0 && !(event.target as HTMLElement).closest('button')) {
            onDragHandleDown?.(event, index, false);
          }
        }}
        onClick={onToggleExpand}
      >
        <button
          type="button"
          className="plugin-drag-handle"
          aria-label={`Drag to reorder ${definition.name}`}
          title="Drag to reorder in signal chain (or use Up/Down arrow keys)"
          onClick={(event) => event.stopPropagation()}
          onPointerDown={(event) => {
            event.stopPropagation();
            onDragHandleDown?.(event, index, true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp') {
              event.preventDefault();
              onMove(-1);
            } else if (event.key === 'ArrowDown') {
              event.preventDefault();
              onMove(1);
            }
          }}
        >
          <GripVertical size={15} />
        </button>

        <span className="plugin-chain-step" title={`Chain stage ${index + 1}`}>
          {index + 1}
        </span>

        <div className="plugin-layer-icon" aria-hidden="true">
          <Icon size={15} />
        </div>

        <div className="plugin-layer-meta">
          <div className="plugin-name-row">
            <strong>{definition.name}</strong>
            <span className="plugin-category">{definition.category}</span>
            {!plugin.enabled && <span className="plugin-bypass-tag">BYPASSED</span>}
          </div>
          <span className="plugin-layer-summary">
            {expanded ? definition.description : summaryPreview}
          </span>
        </div>

        <div className="plugin-actions" onClick={(event) => event.stopPropagation()}>
          <button
            type="button"
            className={`plugin-icon-button ${plugin.enabled ? 'is-on' : ''}`}
            onClick={onToggle}
            title={plugin.enabled ? 'Bypass effect' : 'Enable effect'}
            aria-label={plugin.enabled ? `Bypass ${definition.name}` : `Enable ${definition.name}`}
          >
            <Power size={14} />
          </button>
          <button
            type="button"
            className="plugin-icon-button danger"
            onClick={onRemove}
            title={`Remove ${definition.name}`}
            aria-label={`Remove ${definition.name}`}
          >
            <Trash2 size={14} />
          </button>
          <button
            type="button"
            className={`plugin-expand-btn ${expanded ? 'is-open' : ''}`}
            onClick={onToggleExpand}
            aria-expanded={expanded}
            aria-label={expanded ? `Collapse ${definition.name} settings` : `Expand ${definition.name} settings`}
            title={expanded ? 'Hide settings' : 'Open settings'}
          >
            <ChevronDown size={15} />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="plugin-layer-body">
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
                <div key={param.key} className="plugin-param-control">
                  <Knob
                    value={plugin.params[param.key] ?? param.defaultValue}
                    min={param.min}
                    max={param.max}
                    step={param.step}
                    label={param.label}
                    accent={definition.accent}
                    size={48}
                    formatValue={(value) => formatParamValue(value, param.unit)}
                    onChange={(value) => onParam(param.key, value)}
                    onReset={() => onParam(param.key, param.defaultValue)}
                  />
                  <MobileParamControl value={plugin.params[param.key] ?? param.defaultValue} min={param.min} max={param.max} step={param.step} label={param.label} unit={param.unit} accent={definition.accent} onChange={(value) => onParam(param.key, value)} onReset={() => onParam(param.key, param.defaultValue)} />
                </div>
              ),
            )}
          </div>
        </div>
      )}
    </article>
  );
}

interface PluginChainListProps {
  plugins: PluginInstance[];
  scopeKey: string;
  className?: string;
  emptyTitle: string;
  emptyDescription: string;
  onToggle: (pluginId: string) => void;
  onRemove: (pluginId: string) => void;
  onMove: (pluginId: string, direction: -1 | 1) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onParam: (pluginId: string, key: string, value: number) => void;
}

export function PluginChainList({
  plugins,
  scopeKey,
  className = '',
  emptyTitle,
  emptyDescription,
  onToggle,
  onRemove,
  onMove,
  onReorder,
  onParam,
}: PluginChainListProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const knownIdsRef = useRef<Set<string>>(new Set(plugins.map((item) => item.id)));
  const prevScopeRef = useRef(scopeKey);
  const suppressClickRef = useRef(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    fromIndex: number;
    startY: number;
    active: boolean;
    fromHandle: boolean;
    overIndex: number;
    position: 'before' | 'after';
  } | null>(null);
  const [dragVisual, setDragVisual] = useState<{
    fromIndex: number;
    overIndex: number;
    position: 'before' | 'after';
  } | null>(null);

  useEffect(() => {
    if (prevScopeRef.current !== scopeKey) {
      prevScopeRef.current = scopeKey;
      knownIdsRef.current = new Set(plugins.map((item) => item.id));
      setExpandedIds(new Set());
      return;
    }
    const prevKnown = knownIdsRef.current;
    const added: string[] = [];
    for (const plugin of plugins) {
      if (!prevKnown.has(plugin.id)) {
        added.push(plugin.id);
      }
    }
    knownIdsRef.current = new Set(plugins.map((item) => item.id));
    if (added.length === 1) {
      setExpandedIds((prev) => {
        const next = new Set(prev);
        next.add(added[0]);
        return next;
      });
    }
  }, [plugins, scopeKey]);

  const toggleExpand = (id: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const computeDropTarget = (clientY: number, fromIndex: number) => {
    const container = listRef.current;
    if (!container) {
      return { overIndex: fromIndex, position: 'after' as const };
    }
    const rows = Array.from(container.querySelectorAll<HTMLElement>('[data-layer-index]'));
    if (rows.length === 0) {
      return { overIndex: fromIndex, position: 'after' as const };
    }
    for (const row of rows) {
      const idx = Number(row.dataset.layerIndex);
      const rect = row.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (clientY < midY) {
        return { overIndex: idx, position: 'before' as const };
      }
    }
    const lastIdx = Number(rows[rows.length - 1].dataset.layerIndex);
    return { overIndex: lastIdx, position: 'after' as const };
  };

  const handleDragStart = (
    event: ReactPointerEvent<HTMLElement>,
    index: number,
    fromHandle: boolean,
  ) => {
    if (plugins.length < 2) return;
    if (fromHandle) {
      event.preventDefault();
      try {
        listRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture failure.
      }
    }
    dragRef.current = {
      pointerId: event.pointerId,
      fromIndex: index,
      startY: event.clientY,
      active: fromHandle,
      fromHandle,
      overIndex: index,
      position: 'after',
    };
    if (fromHandle) {
      setDragVisual({ fromIndex: index, overIndex: index, position: 'after' });
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.active) {
      if (Math.abs(event.clientY - drag.startY) < 6) return;
      drag.active = true;
      suppressClickRef.current = true;
      try {
        listRef.current?.setPointerCapture(event.pointerId);
      } catch {
        // Ignore capture failure.
      }
    }
    const target = computeDropTarget(event.clientY, drag.fromIndex);
    drag.overIndex = target.overIndex;
    drag.position = target.position;
    setDragVisual({
      fromIndex: drag.fromIndex,
      overIndex: target.overIndex,
      position: target.position,
    });

    const scrollParent = listRef.current?.closest('.fx-content, .master-chain');
    if (scrollParent) {
      const rect = scrollParent.getBoundingClientRect();
      if (event.clientY < rect.top + 36) {
        scrollParent.scrollTop -= 10;
      } else if (event.clientY > rect.bottom - 36) {
        scrollParent.scrollTop += 10;
      }
    }
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    setDragVisual(null);
    try {
      if (listRef.current?.hasPointerCapture(event.pointerId)) {
        listRef.current.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release failure.
    }
    if (!drag.active || cancelled) return;

    let toIndex = drag.position === 'before' ? drag.overIndex : drag.overIndex + 1;
    if (toIndex > drag.fromIndex) {
      toIndex -= 1;
    }
    toIndex = Math.max(0, Math.min(plugins.length - 1, toIndex));
    if (toIndex !== drag.fromIndex) {
      onReorder(drag.fromIndex, toIndex);
    }
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 40);
  };

  return (
    <div
      ref={listRef}
      className={`plugin-chain ${className}`.trim()}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishDrag(event, false)}
      onPointerCancel={(event) => finishDrag(event, true)}
    >
      {plugins.length > 0 && (
        <div className="plugin-chain-bar">
          <div className="plugin-category-legend" aria-label="Effect categories">
            {Array.from(new Set(plugins.map((plugin) => PLUGIN_DEFINITIONS[plugin.type].category))).map((category) => (
              <span key={category} className="plugin-category-pill">{category}</span>
            ))}
          </div>
          <span className="plugin-chain-hint">
            Signal chain ({plugins.length} {plugins.length === 1 ? 'layer' : 'layers'}) · Click a layer to edit · Drag ⠿ to reorder
          </span>
          <button
            type="button"
            className="plugin-chain-toggle-all"
            onClick={() => {
              if (expandedIds.size > 0) {
                setExpandedIds(new Set());
              } else {
                setExpandedIds(new Set(plugins.map((item) => item.id)));
              }
            }}
          >
            {expandedIds.size > 0 ? 'Collapse all' : 'Expand all'}
          </button>
        </div>
      )}

      {plugins.map((plugin, index) => {
        let dropHint: 'before' | 'after' | null = null;
        if (dragVisual && dragVisual.fromIndex !== index) {
          if (dragVisual.overIndex === index) {
            dropHint = dragVisual.position;
          }
        }
        return (
          <PluginCard
            key={plugin.id}
            plugin={plugin}
            index={index}
            expanded={expandedIds.has(plugin.id)}
            isDragging={dragVisual?.fromIndex === index}
            dropHint={dropHint}
            onToggleExpand={() => toggleExpand(plugin.id)}
            onToggle={() => onToggle(plugin.id)}
            onRemove={() => onRemove(plugin.id)}
            onMove={(direction) => onMove(plugin.id, direction)}
            onParam={(key, value) => onParam(plugin.id, key, value)}
            onDragHandleDown={handleDragStart}
          />
        );
      })}

      {plugins.length === 0 && (
        <div className="empty-chain">
          <div className="empty-chain-icon">
            <Sparkles size={22} />
          </div>
          <strong>{emptyTitle}</strong>
          <span>{emptyDescription}</span>
        </div>
      )}
    </div>
  );
}
