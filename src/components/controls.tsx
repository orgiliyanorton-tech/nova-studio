import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clamp } from '../constants';

function polarToCartesian(cx: number, cy: number, radius: number, angleDegrees: number): [number, number] {
  const radians = ((angleDegrees - 90) * Math.PI) / 180;
  return [cx + radius * Math.cos(radians), cy + radius * Math.sin(radians)];
}

function describeArc(cx: number, cy: number, radius: number, startAngle: number, endAngle: number): string {
  if (endAngle <= startAngle + 0.01) {
    return '';
  }
  const [startX, startY] = polarToCartesian(cx, cy, radius, startAngle);
  const [endX, endY] = polarToCartesian(cx, cy, radius, endAngle);
  const largeArc = endAngle - startAngle <= 180 ? 0 : 1;
  return `M ${startX} ${startY} A ${radius} ${radius} 0 ${largeArc} 1 ${endX} ${endY}`;
}

interface KnobProps {
  value: number;
  min: number;
  max: number;
  step: number;
  label: string;
  accent?: string;
  size?: number;
  disabled?: boolean;
  formatValue?: (value: number) => string;
  onChange: (value: number) => void;
  onReset?: () => void;
}

export function Knob({
  value,
  min,
  max,
  step,
  label,
  accent = '#8b5cf6',
  size = 56,
  disabled = false,
  formatValue,
  onChange,
  onReset,
}: KnobProps) {
  const dragRef = useRef<{ startY: number; startValue: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const ratio = clamp((value - min) / Math.max(0.0001, max - min), 0, 1);
  const startAngle = -135;
  const endAngle = 135;
  const valueAngle = startAngle + ratio * (endAngle - startAngle);
  const [pointerX, pointerY] = polarToCartesian(32, 32, 17, valueAngle);

  const commit = (next: number) => {
    const snapped = Math.round(next / step) * step;
    onChange(clamp(Number(snapped.toFixed(6)), min, max));
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled) {
      return;
    }
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { startY: event.clientY, startValue: value };
    setDragging(true);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragRef.current || disabled) {
      return;
    }
    const delta = dragRef.current.startY - event.clientY;
    const sensitivity = (max - min) / 150;
    commit(dragRef.current.startValue + delta * sensitivity);
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (dragRef.current) {
      dragRef.current = null;
      setDragging(false);
      try {
        event.currentTarget.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer capture may already be released.
      }
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (disabled) {
      return;
    }
    if (event.key === 'ArrowUp' || event.key === 'ArrowRight') {
      event.preventDefault();
      commit(value + step);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowLeft') {
      event.preventDefault();
      commit(value - step);
    } else if (event.key === 'Home') {
      event.preventDefault();
      commit(min);
    } else if (event.key === 'End') {
      event.preventDefault();
      commit(max);
    }
  };

  return (
    <div className={`knob-wrap ${disabled ? 'is-disabled' : ''}`}>
      <div
        className={`knob ${dragging ? 'is-dragging' : ''}`}
        style={{ width: size, height: size }}
        role="slider"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onKeyDown={handleKeyDown}
        onDoubleClick={() => onReset?.()}
        title={`${label} — drag vertically, double-click to reset`}
      >
        <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
          <path
            d={describeArc(32, 32, 24, startAngle, endAngle)}
            fill="none"
            stroke="rgba(255,255,255,0.11)"
            strokeWidth="5"
            strokeLinecap="round"
          />
          <path
            d={describeArc(32, 32, 24, startAngle, valueAngle)}
            fill="none"
            stroke={accent}
            strokeWidth="5"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="15.5" fill="rgba(12,14,22,0.94)" stroke="rgba(255,255,255,0.12)" />
          <line
            x1="32"
            y1="32"
            x2={pointerX}
            y2={pointerY}
            stroke="#ffffff"
            strokeWidth="2.6"
            strokeLinecap="round"
          />
          <circle cx="32" cy="32" r="2.6" fill={accent} />
        </svg>
      </div>
      <div className="knob-label">{label}</div>
      <div className="knob-value">
        {formatValue ? formatValue(value) : value.toFixed(2)}
      </div>
    </div>
  );
}

interface VerticalFaderProps {
  value: number;
  min?: number;
  max?: number;
  height?: number;
  accent?: string;
  label?: string;
  onChange: (value: number) => void;
}

export function VerticalFader({
  value,
  min = 0,
  max = 1.5,
  height = 132,
  accent = '#8b5cf6',
  label,
  onChange,
}: VerticalFaderProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const ratio = clamp((value - min) / Math.max(0.0001, max - min), 0, 1);

  const updateFromPointer = (clientY: number) => {
    const rect = trackRef.current?.getBoundingClientRect();
    if (!rect) {
      return;
    }
    const nextRatio = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
    onChange(min + nextRatio * (max - min));
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    draggingRef.current = true;
    updateFromPointer(event.clientY);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingRef.current) {
      updateFromPointer(event.clientY);
    }
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
  };

  return (
    <div
      ref={trackRef}
      className="v-fader"
      style={{ height }}
      role="slider"
      tabIndex={0}
      aria-label={label ?? 'Fader'}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onKeyDown={(event) => {
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          onChange(clamp(value + 0.02, min, max));
        } else if (event.key === 'ArrowDown') {
          event.preventDefault();
          onChange(clamp(value - 0.02, min, max));
        }
      }}
    >
      <div className="v-fader-track">
        <div
          className="v-fader-fill"
          style={{ height: `${ratio * 100}%`, background: accent }}
        />
      </div>
      <div
        className="v-fader-thumb"
        style={{ bottom: `calc(${ratio * 100}% - 8px)`, borderColor: accent }}
      />
    </div>
  );
}

interface LevelMeterProps {
  level: number;
  vertical?: boolean;
}

export function LevelMeter({ level, vertical = true }: LevelMeterProps) {
  const safe = clamp(level, 0, 1);
  return (
    <div className={`level-meter ${vertical ? 'is-vertical' : ''}`} aria-hidden="true">
      <div
        className="level-meter-fill"
        style={vertical ? { height: `${safe * 100}%` } : { width: `${safe * 100}%` }}
      />
    </div>
  );
}
