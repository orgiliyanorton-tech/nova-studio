import { useRef, type PointerEvent as ReactPointerEvent } from 'react';
import { Activity, Eraser, MousePointer2 } from 'lucide-react';
import { clamp } from '../constants';
import { getProjectDuration } from '../projectUtils';
import { useStudio } from '../store/useStudio';

const VIEW_WIDTH = 1000;
const VIEW_HEIGHT = 180;
const PLOT_TOP = 20;
const PLOT_BOTTOM = 160;
const PLOT_HEIGHT = PLOT_BOTTOM - PLOT_TOP;

export function AutomationPanel() {
  const project = useStudio((state) => state.project);
  const selectedTrackId = useStudio((state) => state.selectedTrackId);
  const playhead = useStudio((state) => state.playhead);
  const addAutomationPoint = useStudio((state) => state.addAutomationPoint);
  const updateAutomationPoint = useStudio((state) => state.updateAutomationPoint);
  const removeAutomationPoint = useStudio((state) => state.removeAutomationPoint);
  const clearAutomation = useStudio((state) => state.clearAutomation);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const dragRef = useRef<string | null>(null);
  const track = project.tracks.find((item) => item.id === selectedTrackId);

  if (!track) {
    return (
      <div className="panel-empty">
        <Activity size={22} />
        <strong>Select a track to shape its automation</strong>
        <span>Draw volume movement over time with an editable breakpoint curve.</span>
      </div>
    );
  }

  const duration = Math.max(1, getProjectDuration(project));
  const points = [...track.automation].sort((a, b) => a.time - b.time);
  const xFor = (time: number) => clamp((time / duration) * VIEW_WIDTH, 0, VIEW_WIDTH);
  const yFor = (value: number) => PLOT_BOTTOM - clamp(value, 0, 1) * PLOT_HEIGHT;
  const valueFromY = (y: number) => clamp((PLOT_BOTTOM - y) / PLOT_HEIGHT, 0, 1);

  const pathPoints = (() => {
    if (points.length === 0) {
      return `0,${yFor(1)} ${VIEW_WIDTH},${yFor(1)}`;
    }
    const list: string[] = [];
    list.push(`0,${yFor(points[0].value)}`);
    points.forEach((point) => list.push(`${xFor(point.time)},${yFor(point.value)}`));
    list.push(`${VIEW_WIDTH},${yFor(points[points.length - 1].value)}`);
    return list.join(' ');
  })();

  const pointerToPoint = (event: { clientX: number; clientY: number }) => {
    const rect = svgRef.current?.getBoundingClientRect();
    if (!rect) {
      return { time: 0, value: 1 };
    }
    const xRatio = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const yRatio = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    const viewY = yRatio * VIEW_HEIGHT;
    return {
      time: xRatio * duration,
      value: valueFromY(viewY),
    };
  };

  const handleGraphPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if ((event.target as Element).closest('.automation-point')) {
      return;
    }
    const point = pointerToPoint(event);
    addAutomationPoint(track.id, point.time, point.value);
  };

  const handlePointPointerDown = (event: ReactPointerEvent<SVGCircleElement>, pointId: string) => {
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = pointId;
  };

  const handlePointPointerMove = (event: ReactPointerEvent<SVGCircleElement>) => {
    const pointId = dragRef.current;
    if (!pointId) {
      return;
    }
    const point = pointerToPoint(event);
    updateAutomationPoint(track.id, pointId, { time: point.time, value: point.value });
  };

  const handlePointPointerUp = (event: ReactPointerEvent<SVGCircleElement>) => {
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Pointer capture may already be released.
    }
  };

  return (
    <div className="automation-panel">
      <div className="panel-heading">
        <div className="panel-title-with-icon">
          <div className="panel-track-icon" style={{ background: track.color }}>
            <Activity size={15} />
          </div>
          <div>
            <span className="eyebrow">Volume Automation</span>
            <h3>{track.name}</h3>
          </div>
        </div>
        <div className="panel-heading-actions">
          <span className="panel-hint">
            <MousePointer2 size={12} /> Click to add · drag points · right-click to remove
          </span>
          <span className="note-count">{points.length} points</span>
          <button className="mini-action danger" onClick={() => clearAutomation(track.id)}>
            <Eraser size={13} />
            Clear curve
          </button>
        </div>
      </div>
      <div className="automation-graph-wrap">
        <svg
          ref={svgRef}
          className="automation-graph"
          viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}
          preserveAspectRatio="none"
          onPointerDown={handleGraphPointerDown}
          role="img"
          aria-label={`Volume automation for ${track.name}`}
        >
          <defs>
            <linearGradient id="automationFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={track.color} stopOpacity="0.32" />
              <stop offset="100%" stopColor={track.color} stopOpacity="0.02" />
            </linearGradient>
          </defs>
          {[0, 0.25, 0.5, 0.75, 1].map((value) => (
            <g key={value}>
              <line
                x1="0"
                x2={VIEW_WIDTH}
                y1={yFor(value)}
                y2={yFor(value)}
                stroke="rgba(255,255,255,0.08)"
                strokeDasharray={value === 1 ? '0' : '4 6'}
              />
              <text x="8" y={yFor(value) - 4} fill="rgba(255,255,255,0.36)" fontSize="10">
                {Math.round(value * 100)}%
              </text>
            </g>
          ))}
          {Array.from({ length: 9 }, (_, index) => (
            <line
              key={index}
              x1={(index / 8) * VIEW_WIDTH}
              x2={(index / 8) * VIEW_WIDTH}
              y1={PLOT_TOP}
              y2={PLOT_BOTTOM}
              stroke="rgba(255,255,255,0.055)"
            />
          ))}
          <polygon
            points={`0,${PLOT_BOTTOM} ${pathPoints} ${VIEW_WIDTH},${PLOT_BOTTOM}`}
            fill="url(#automationFill)"
          />
          <polyline
            points={pathPoints}
            fill="none"
            stroke={track.color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
          <line
            x1={xFor(playhead)}
            x2={xFor(playhead)}
            y1={PLOT_TOP - 8}
            y2={PLOT_BOTTOM + 8}
            stroke="#ffffff"
            strokeOpacity="0.55"
            strokeWidth="1"
            vectorEffect="non-scaling-stroke"
          />
          {points.map((point) => (
            <circle
              key={point.id}
              className="automation-point"
              cx={xFor(point.time)}
              cy={yFor(point.value)}
              r="6"
              fill={track.color}
              stroke="#ffffff"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              onPointerDown={(event) => handlePointPointerDown(event, point.id)}
              onPointerMove={handlePointPointerMove}
              onPointerUp={handlePointPointerUp}
              onPointerCancel={handlePointPointerUp}
              onContextMenu={(event) => {
                event.preventDefault();
                removeAutomationPoint(track.id, point.id);
              }}
            />
          ))}
        </svg>
        <div className="automation-axis">
          <span>0:00</span>
          <span>{duration.toFixed(1)} s</span>
        </div>
      </div>
    </div>
  );
}
