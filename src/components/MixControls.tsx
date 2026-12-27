import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { engine } from '../audio/engine';
import { gainToDb } from '../constants';
import { useStudio } from '../store/useStudio';

export function dbText(value: number) {
  return value < 0.0001 ? '−∞' : `${value > 1 ? '+' : ''}${gainToDb(value).toFixed(1)}`;
}

// Square-law gain gives more travel at low levels than a linear amplitude fader.
export function MixFader({ value, pan = false, name, onChange }: {
  value: number; pan?: boolean; name: string; onChange: (value: number) => void;
}) {
  const ratio = pan ? (1 + value) / 2 : Math.sqrt(value / 1.5);
  const label = pan ? (Math.abs(value) < .01 ? 'Center' : `${value < 0 ? 'L' : 'R'} ${Math.round(Math.abs(value) * 100)}`) : `${dbText(value)} dB`;
  return <div className="mix-fader" style={{ '--from': `${(pan ? Math.min(.5, ratio) : 0) * 100}%`, '--to': `${(pan ? Math.max(.5, ratio) : ratio) * 100}%` } as CSSProperties}>
    <input type="range" min={0} max={1000} value={Math.round(ratio * 1000)} aria-label={`${name} ${pan ? 'pan' : 'volume'}`} aria-valuetext={label}
      onChange={e => {
        const n = Number(e.target.value) / 1000;
        onChange(pan ? (Math.abs(n - .5) < .009 ? 0 : 2 * n - 1) : 1.5 * n * n);
      }} onDoubleClick={() => onChange(pan ? 0 : 1)} />
    <output>{label}</output>
  </div>;
}

export function Trim({ value, pan = false, onChange }: { value: number; pan?: boolean; onChange: (n: number) => void }) {
  function adjust(direction: number) {
    onChange(pan ? Math.max(-1, Math.min(1, value + direction * .01)) : Math.min(1.5, value === 0 && direction > 0 ? .001 : value * 10 ** (direction * .5 / 20)));
  }
  return <div className="trim">
    <button onClick={() => adjust(-1)} aria-label="Decrease"><Minus size={14}/></button>
    <span>{pan ? '1%' : '0.5 dB'}</span>
    <button onClick={() => adjust(1)} aria-label="Increase"><Plus size={14}/></button>
    <button onClick={() => onChange(pan ? 0 : 1)}><RotateCcw size={13}/> {pan ? 'Center' : '0 dB'}</button>
  </div>;
}

export function MasterFader() {
  const gain = useStudio(s => s.project.masterVolume);
  const change = useStudio(s => s.setMasterVolume);
  return <MixFader value={gain} name="Master" onChange={change}/>;
}

export function OutputMeter({ detailed = false, mode = '' }: { detailed?: boolean; mode?: string }) {
  const playing = useStudio(s => s.isPlaying);
  const projectId = useStudio(s => s.project.id);
  const [levels, setLevels] = useState({ peaks: [0, 0], rms: 0 });
  const [peak, hold] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => { hold(0); }, [mode, projectId]);
  useEffect(() => {
    if (!playing) {
      setLevels({ peaks: [0, 0], rms: 0 });
      canvas.current?.getContext('2d')?.clearRect(0, 0, 800, 160);
      return;
    }
    const spectrum = new Uint8Array(2048);
    const timer = window.setInterval(() => {
      const next = engine.outputLevels();
      if (!next) return;
      setLevels(next);
      hold(old => Math.max(old, ...next.peaks));
      const ctx = canvas.current?.getContext('2d');
      const analyser = engine.getMasterAnalyser();
      if (!ctx || !analyser) return;
      analyser.getByteFrequencyData(spectrum);
      const gradient = ctx.createLinearGradient(0, 0, 800, 0);
      gradient.addColorStop(0, '#51e2cb'); gradient.addColorStop(.55, '#829aff'); gradient.addColorStop(1, '#cf95ff');
      ctx.fillStyle = gradient;
      ctx.clearRect(0, 0, 800, 160);
      const bin = (i: number) => Math.round(30 * 600 ** (i / 80) * analyser.fftSize / analyser.context.sampleRate);
      for (let i = 0; i < 80; i++) {
        const start = bin(i), end = Math.max(start + 1, bin(i + 1));
        let amplitude = 0;
        for (let k = start; k < end; k++) amplitude = Math.max(amplitude, spectrum[k] || 0);
        ctx.fillRect(i * 10, 160, 7, -amplitude * .61);
      }
    }, 50);
    return () => clearInterval(timer);
  }, [playing]);
  return <div className="output-meter">
    {detailed && <div className="spectrum"><canvas ref={canvas} width="800" height="160" aria-label="Live spectrum"/>
      <div><span>30 Hz</span><span>150</span><span>735</span><span>3.6k</span><span>18k</span></div></div>}
    <div className="meter-line">
      <div className="stereo">{levels.peaks.map((n,i) => <div key={i}>{i ? 'R' : 'L'}<i><b style={{clipPath: `inset(0 ${Math.min(100, Math.max(0, -gainToDb(n) / .6))}% 0 0)`}}/></i></div>)}</div>
      {detailed && <span>RMS <strong>{dbText(levels.rms)}</strong></span>}
      <button className={peak >= 1 ? 'over' : ''} title="Reset held sample peak (dBFS)" aria-label="Reset peak" onClick={() => hold(0)}>{peak >= 1 ? 'CLIP' : 'PEAK'} <strong>{dbText(peak)}</strong></button>
    </div>
  </div>;
}
