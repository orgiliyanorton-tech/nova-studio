import { useEffect, useState } from 'react';
import { AudioLines, ChevronDown, Sparkles } from 'lucide-react';
import { engine } from '../audio/engine';
import { analyzeVocal, type VocalAnalysis } from '../audio/vocalAnalysis';
import { NOTE_NAMES, SCALES } from '../constants';
import { useStudio } from '../store/useStudio';
import type { AudioClip, Track } from '../types';

export function VocalAssistant({ track, selectedClipId }: { track: Track; selectedClipId: string | null }) {
  const project = useStudio((state) => state.project);
  const applyDetectedTuning = useStudio((state) => state.applyDetectedTuning);
  const applySuggestedVocalMix = useStudio((state) => state.applySuggestedVocalMix);
  const clips = track.clips.filter((clip): clip is AudioClip => clip.kind === 'audio');
  const clip = clips.find((item) => item.id === selectedClipId) ?? clips[0];
  const [analysis, setAnalysis] = useState<VocalAnalysis | null>(null);
  const [key, setKey] = useState(project.key);
  const [scale, setScale] = useState(project.scale);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setAnalysis(null);
    setMessage('');
    setKey(project.key);
    setScale(project.scale);
  }, [track.id, clip?.id, clip?.offset, clip?.duration, clip?.bufferId, project.key, project.scale]);

  const runAnalysis = async (applyMix: boolean) => {
    setOpen(true);
    if (!clip) {
      setMessage('Import or record a vocal clip on this track first.');
      return;
    }
    const buffer = engine.getBuffer(clip.bufferId);
    if (!buffer) {
      setMessage('Audio is unavailable. Re-import the vocal clip and try again.');
      return;
    }
    setBusy(true);
    setMessage('Analyzing the selected clip…');
    await new Promise<void>((resolve) => window.setTimeout(resolve, 30));
    try {
      const result = analyzeVocal(buffer, clip);
      const current = useStudio.getState();
      const currentTrack = current.project.tracks.find((item) => item.id === track.id);
      if (
        current.project.id !== project.id ||
        current.selectedTrackId !== track.id ||
        !currentTrack?.clips.some((item) => item === clip)
      ) {
        setMessage('The selected clip changed. Analyze it again.');
        return;
      }
      if (!result) {
        setAnalysis(null);
        setMessage('Not enough clear pitched vocal was found. Try a longer, isolated vocal clip.');
        return;
      }
      setAnalysis(result);
      setKey(result.key);
      setScale(result.scale);
      if (applyMix) {
        const chosenKey = result.confidence === 'moderate' ? result.key : project.key;
        const chosenScale = result.confidence === 'moderate' ? result.scale : project.scale;
        setKey(chosenKey);
        setScale(chosenScale);
        applySuggestedVocalMix(track.id, chosenKey, chosenScale, result);
        setMessage(
          result.confidence === 'low'
            ? 'Key estimate is uncertain; the project key was used. Check it against the instrumental.'
            : 'Starting point applied. Check the suggested key against the instrumental.',
        );
      } else {
        setMessage('Key is an estimate from the melody, not detected chords. Check it against the instrumental.');
      }
    } catch (error) {
      console.error(error);
      setMessage('Vocal analysis failed. Try another audio clip.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={`vocal-assistant-layer ${open ? 'is-open' : ''}`} aria-label="Vocal assistant">
      <div className="vocal-layer-bar" onClick={() => setOpen((prev) => !prev)}>
        <div className="vocal-layer-left">
          <div className="vocal-layer-icon">
            <AudioLines size={15} aria-hidden="true" />
          </div>
          <div className="vocal-layer-copy">
            <strong>Vocal Assistant</strong>
            <span>{clip ? `Source: ${clip.name}` : 'Record or import a vocal clip to detect key & auto-mix'}</span>
          </div>
        </div>
        <div className="vocal-layer-actions" onClick={(event) => event.stopPropagation()}>
          <button className="mini-action" onClick={() => void runAnalysis(false)} disabled={busy || !clip}>
            <AudioLines size={13} /> {busy ? 'Analyzing…' : 'Detect key'}
          </button>
          <button className="mini-action primary" onClick={() => void runAnalysis(true)} disabled={busy || !clip}>
            <Sparkles size={13} /> Auto Vocal Mix
          </button>
          <button
            type="button"
            className={`plugin-expand-btn ${open ? 'is-open' : ''}`}
            onClick={() => setOpen((prev) => !prev)}
            aria-expanded={open}
            aria-label={open ? 'Hide vocal assistant details' : 'Show vocal assistant details'}
          >
            <ChevronDown size={15} />
          </button>
        </div>
      </div>

      {open && (
        <div className="vocal-layer-body">
          <p className="vocal-assistant-note">
            Auto mix builds a tailored vocal effect chain and master chain; Undo restores your previous chain.
          </p>
          {analysis && (
            <div className="vocal-analysis-result">
              <div className="vocal-analysis-summary">
                <span>
                  Typical pitch <strong>{analysis.note}</strong>
                </span>
                <span>
                  Suggested key <strong>{analysis.key} {analysis.scale}</strong> · {analysis.confidence} confidence
                </span>
                <span>
                  Suggested tonic <strong>{analysis.key}{analysis.scale === 'Minor' ? 'm' : ''}</strong>
                </span>
              </div>
              <div className="vocal-assistant-actions">
                <label>
                  Key
                  <select value={key} onChange={(event) => setKey(event.target.value)} aria-label="Detected vocal key">
                    {NOTE_NAMES.map((note) => (
                      <option key={note} value={note}>
                        {note}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Scale
                  <select value={scale} onChange={(event) => setScale(event.target.value)} aria-label="Detected vocal scale">
                    {Object.keys(SCALES).map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </label>
                <button className="mini-action" onClick={() => applyDetectedTuning(track.id, key, scale)}>
                  Apply key to AutoPitch
                </button>
              </div>
            </div>
          )}
          {message && (
            <p className="vocal-assistant-status" role="status">
              {message}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
