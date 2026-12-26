import { NOTE_NAMES, clamp } from '../constants';
import type { AudioClip } from '../types';

export interface VocalAnalysis {
  note: string;
  frequency: number;
  key: string;
  scale: 'Major' | 'Minor';
  confidence: 'low' | 'moderate';
  voicedFrames: number;
  rmsDb: number;
  peakDb: number;
}

const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

function pitchForFrame(frame: Float32Array, rate: number): number | null {
  const minLag = Math.max(2, Math.floor(rate / 900));
  const maxLag = Math.min(Math.floor(rate / 70), Math.floor(frame.length / 2));
  const differences = new Float32Array(maxLag + 1);
  let running = 0;
  let best = 1;
  let bestLag = 0;
  for (let lag = 1; lag <= maxLag; lag += 1) {
    let sum = 0;
    for (let index = 0; index < frame.length - maxLag; index += 1) {
      const delta = frame[index] - frame[index + lag];
      sum += delta * delta;
    }
    differences[lag] = sum;
    running += sum;
    const normalized = running > 0 ? sum * lag / running : 1;
    differences[lag] = normalized;
    if (lag >= minLag && normalized < best) {
      best = normalized;
      bestLag = lag;
    }
    if (lag > minLag && differences[lag - 1] < 0.16 && normalized > differences[lag - 1]) {
      bestLag = lag - 1;
      best = differences[bestLag];
      break;
    }
  }
  if (!bestLag || best > 0.2) return null;
  const left = differences[bestLag - 1];
  const center = differences[bestLag];
  const right = differences[Math.min(maxLag, bestLag + 1)];
  const denominator = left - 2 * center + right;
  const refined = bestLag + (Math.abs(denominator) > 1e-8 ? clamp(0.5 * (left - right) / denominator, -0.5, 0.5) : 0);
  const frequency = rate / refined;
  return frequency >= 70 && frequency <= 900 ? frequency : null;
}

export function analyzeVocal(buffer: AudioBuffer, clip: AudioClip): VocalAnalysis | null {
  const channel = buffer.getChannelData(0);
  const start = Math.max(0, Math.floor(clip.offset * buffer.sampleRate));
  const end = Math.min(channel.length, Math.floor((clip.offset + clip.duration) * buffer.sampleRate));
  const stride = Math.max(1, Math.round(buffer.sampleRate / 11025));
  const rate = buffer.sampleRate / stride;
  const frameLength = 512;
  const span = frameLength * stride;
  if (end - start < span) return null;
  const frames = Math.min(120, Math.max(1, Math.floor((end - start) / span)));
  const frame = new Float32Array(frameLength);
  const pitches: number[] = [];
  const histogram = new Array<number>(12).fill(0);
  let squaredSum = 0;
  let sampleCount = 0;
  let peak = 0;
  for (let frameIndex = 0; frameIndex < frames; frameIndex += 1) {
    const frameStart = start + Math.floor((end - start - span) * frameIndex / Math.max(1, frames - 1));
    let energy = 0;
    for (let index = 0; index < frameLength; index += 1) {
      const value = channel[frameStart + index * stride];
      frame[index] = value;
      energy += value * value;
      peak = Math.max(peak, Math.abs(value));
    }
    squaredSum += energy;
    sampleCount += frameLength;
    if (Math.sqrt(energy / frameLength) < 0.008) continue;
    const frequency = pitchForFrame(frame, rate);
    if (!frequency) continue;
    const midi = Math.round(69 + 12 * Math.log2(frequency / 440));
    pitches.push(midi);
    histogram[((midi % 12) + 12) % 12] += 1;
  }
  if (pitches.length < 4) return null;
  const candidates: { key: number; scale: 'Major' | 'Minor'; score: number }[] = [];
  for (let key = 0; key < 12; key += 1) {
    for (const [scale, profile] of [['Major', MAJOR_PROFILE], ['Minor', MINOR_PROFILE]] as const) {
      let score = 0;
      for (let note = 0; note < 12; note += 1) score += histogram[(key + note) % 12] * profile[note];
      candidates.push({ key, scale, score: score / pitches.length });
    }
  }
  candidates.sort((first, second) => second.score - first.score);
  pitches.sort((first, second) => first - second);
  const median = pitches[Math.floor(pitches.length / 2)];
  const distinct = histogram.filter((count) => count > 0).length;
  const winner = candidates[0];
  return {
    note: `${NOTE_NAMES[median % 12]}${Math.floor(median / 12) - 1}`,
    frequency: 440 * 2 ** ((median - 69) / 12),
    key: NOTE_NAMES[winner.key],
    scale: winner.scale,
    confidence: pitches.length >= 12 && distinct >= 4 && winner.score - candidates[1].score > 0.15 ? 'moderate' : 'low',
    voicedFrames: pitches.length,
    rmsDb: 20 * Math.log10(Math.max(1e-8, Math.sqrt(squaredSum / sampleCount))),
    peakDb: 20 * Math.log10(Math.max(1e-8, peak)),
  };
}
