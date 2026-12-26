import { useEffect, useState, type CSSProperties } from 'react';
import { AudioWaveform, Drum, Gauge, Piano, Sparkles, Wand2 } from 'lucide-react';
import { engine } from '../audio/engine';
import { gainToDb } from '../constants';
import { useStudio } from '../store/useStudio';
import { LevelMeter, VerticalFader } from './controls';

function formatDb(volume: number): string {
  const db = gainToDb(volume);
  if (db <= -60) {
    return '-∞ dB';
  }
  return `${db > 0 ? '+' : ''}${db.toFixed(1)} dB`;
}

function panLabel(pan: number): string {
  if (Math.abs(pan) < 0.02) {
    return 'C';
  }
  return `${pan < 0 ? 'L' : 'R'}${Math.round(Math.abs(pan) * 100)}`;
}

export function Mixer() {
  const project = useStudio((state) => state.project);
  const selectedTrackId = useStudio((state) => state.selectedTrackId);
  const selectTrack = useStudio((state) => state.selectTrack);
  const setTrackVolume = useStudio((state) => state.setTrackVolume);
  const setTrackPan = useStudio((state) => state.setTrackPan);
  const toggleMute = useStudio((state) => state.toggleMute);
  const toggleSolo = useStudio((state) => state.toggleSolo);
  const setMasterVolume = useStudio((state) => state.setMasterVolume);
  const setBottomTab = useStudio((state) => state.setBottomTab);
  const autoMix = useStudio((state) => state.autoMix);
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [masterLevel, setMasterLevel] = useState(0);

  useEffect(() => {
    const update = () => {
      setLevels((prev) => {
        const next = engine.getTrackLevels();
        const keys = Object.keys(next);
        if (keys.length === Object.keys(prev).length) {
          let changed = false;
          for (const key of keys) {
            if (Math.abs((prev[key] ?? 0) - (next[key] ?? 0)) > 0.004) {
              changed = true;
              break;
            }
          }
          if (!changed) {
            return prev;
          }
        }
        return next;
      });
      setMasterLevel((prev) => {
        const next = engine.getMasterLevel();
        return Math.abs(prev - next) < 0.004 ? prev : next;
      });
    };
    update();
    const timer = window.setInterval(update, 70);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <div className="mixer-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">Balance & Space</span>
          <h3>Mixer</h3>
        </div>
        <div className="panel-heading-actions">
          <span className="panel-hint">Drag faders · double-click pan or dB to reset</span>
          <button className="mini-action primary" onClick={autoMix}>
            <Wand2 size={13} />
            Auto Mix
          </button>
        </div>
      </div>
      <div className="mixer-strips">
        {project.tracks.map((track) => {
          const TrackIcon = track.type === 'audio' ? AudioWaveform : track.type === 'drum' ? Drum : Piano;
          const selected = selectedTrackId === track.id;
          return (
            <article
              key={track.id}
              className={`channel-strip ${selected ? 'is-selected' : ''}`}
              style={{ '--track-color': track.color } as CSSProperties}
              onClick={() => selectTrack(track.id)}
            >
              <div className="channel-header-inline">
                <div className="channel-icon">
                  <TrackIcon size={12} />
                </div>
                <div className="channel-title-col">
                  <strong title={track.name}>{track.name}</strong>
                  <span>{track.type === 'midi' ? 'MIDI' : track.type === 'drum' ? 'DRUM' : 'AUDIO'}</span>
                </div>
              </div>

              <div className="channel-pan-box" onPointerDown={(event) => event.stopPropagation()}>
                <div className="channel-pan-head">
                  <span>PAN</span>
                  <strong
                    onDoubleClick={() => setTrackPan(track.id, 0)}
                    title="Double-click to center pan"
                  >
                    {panLabel(track.pan)}
                  </strong>
                </div>
                <input
                  type="range"
                  className="channel-pan-slider"
                  min={-1}
                  max={1}
                  step={0.01}
                  value={track.pan}
                  onChange={(event) => setTrackPan(track.id, Number(event.target.value))}
                  onDoubleClick={() => setTrackPan(track.id, 0)}
                  aria-label={`${track.name} pan`}
                  title="Pan · Double-click to center"
                />
              </div>

              <div className="channel-fader-row">
                <VerticalFader
                  value={track.volume}
                  min={0}
                  max={1.5}
                  height={94}
                  accent={track.color}
                  label={`${track.name} volume`}
                  onChange={(value) => setTrackVolume(track.id, value)}
                />
                <LevelMeter level={levels[track.id] ?? 0} />
              </div>

              <div
                className="channel-db"
                onDoubleClick={(event) => {
                  event.stopPropagation();
                  setTrackVolume(track.id, 0.8);
                }}
                title="Double-click to reset volume"
              >
                {formatDb(track.volume)}
              </div>

              <div className="channel-buttons">
                <button
                  className={`mix-button ${track.mute ? 'is-mute' : ''}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleMute(track.id);
                  }}
                  title="Mute"
                >
                  M
                </button>
                <button
                  className={`mix-button ${track.solo ? 'is-solo' : ''}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggleSolo(track.id);
                  }}
                  title="Solo"
                >
                  S
                </button>
                <button
                  className="mix-button fx-button"
                  onClick={(event) => {
                    event.stopPropagation();
                    selectTrack(track.id);
                    setBottomTab('fx');
                  }}
                  title="Open FX rack"
                >
                  <Sparkles size={12} />
                  {track.plugins.length}
                </button>
              </div>
            </article>
          );
        })}

        <article className="channel-strip master-strip" onClick={() => setBottomTab('master')}>
          <div className="channel-header-inline">
            <div className="channel-icon master-icon">
              <Gauge size={13} />
            </div>
            <div className="channel-title-col">
              <strong>Master</strong>
              <span>STEREO OUT</span>
            </div>
          </div>

          <div className="master-strip-status">
            <span className="master-badge">
              {project.masterPlugins.filter((plugin) => plugin.enabled).length} FX ACTIVE
            </span>
          </div>

          <div className="channel-fader-row">
            <VerticalFader
              value={project.masterVolume}
              min={0}
              max={1.5}
              height={94}
              accent="#22c55e"
              label="Master volume"
              onChange={setMasterVolume}
            />
            <LevelMeter level={masterLevel} />
          </div>

          <div
            className="channel-db"
            onDoubleClick={(event) => {
              event.stopPropagation();
              setMasterVolume(0.9);
            }}
            title="Double-click to reset master volume"
          >
            {formatDb(project.masterVolume)}
          </div>

          <button
            className="mini-action primary master-open"
            onClick={(event) => {
              event.stopPropagation();
              setBottomTab('master');
            }}
          >
            <Gauge size={12} />
            Mastering
          </button>
        </article>
      </div>
    </div>
  );
}
