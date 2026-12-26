import type { InstrumentSettings } from '../types';

const noiseCache = new WeakMap<BaseAudioContext, AudioBuffer>();

function getNoiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseCache.get(ctx);
  if (cached) {
    return cached;
  }
  const length = Math.floor(ctx.sampleRate * 1.5);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let state = 0x9e3779b9;
  for (let index = 0; index < length; index += 1) {
    state = (state * 1664525 + 1013904223) >>> 0;
    data[index] = (state / 0xffffffff) * 2 - 1;
  }
  noiseCache.set(ctx, buffer);
  return buffer;
}

function midiToFrequency(pitch: number): number {
  return 440 * Math.pow(2, (pitch - 69) / 12);
}

export function scheduleSynthNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  instrument: InstrumentSettings,
  midiPitch: number,
  startTime: number,
  duration: number,
  velocity = 0.8,
): void {
  const pitch = midiPitch + instrument.octave * 12;
  const frequency = midiToFrequency(pitch);
  const safeDuration = Math.max(0.03, duration);
  const attack = Math.max(0.002, instrument.attack);
  const decay = Math.max(0.01, instrument.decay);
  const release = Math.max(0.02, instrument.release);
  const sustain = Math.max(0.01, Math.min(1, instrument.sustain));
  const peak = Math.max(0.001, Math.min(1, velocity)) * 0.36;
  const noteOff = startTime + safeDuration;
  const attackEnd = startTime + Math.min(attack, safeDuration);
  const decayEnd = Math.min(attackEnd + decay, noteOff);
  const releaseEnd = noteOff + release;

  const mix = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();
  filter.type = 'lowpass';
  filter.Q.value = instrument.resonance;
  filter.frequency.setValueAtTime(Math.min(18000, instrument.cutoff * 1.8), startTime);
  filter.frequency.exponentialRampToValueAtTime(
    Math.max(80, instrument.cutoff),
    Math.min(noteOff, startTime + 0.35),
  );

  amp.gain.setValueAtTime(0.0001, startTime);
  amp.gain.linearRampToValueAtTime(peak, attackEnd);
  if (decayEnd > attackEnd) {
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0001, peak * sustain), decayEnd);
  }
  amp.gain.setValueAtTime(Math.max(0.0001, peak * sustain), noteOff);
  amp.gain.exponentialRampToValueAtTime(0.0001, releaseEnd);

  mix.gain.value = 0.52;
  mix.connect(filter).connect(amp).connect(destination);

  const detune = Math.max(0, instrument.detune);
  const oscillatorCount = detune > 0.5 ? 2 : 1;
  for (let index = 0; index < oscillatorCount; index += 1) {
    const oscillator = ctx.createOscillator();
    oscillator.type = instrument.waveform;
    oscillator.frequency.setValueAtTime(frequency, startTime);
    oscillator.detune.value = oscillatorCount === 1 ? 0 : index === 0 ? -detune : detune;
    oscillator.connect(mix);
    oscillator.start(startTime);
    oscillator.stop(releaseEnd + 0.06);
  }

  if (instrument.waveform !== 'sine' && pitch < 72) {
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(frequency / 2, startTime);
    subGain.gain.value = 0.18;
    sub.connect(subGain).connect(mix);
    sub.start(startTime);
    sub.stop(releaseEnd + 0.06);
  }
}

function connectNoise(
  ctx: BaseAudioContext,
  destination: AudioNode,
  startTime: number,
  duration: number,
  filterType: BiquadFilterType,
  frequency: number,
  q: number,
  gain: number,
  attack = 0.002,
): void {
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  const envelope = ctx.createGain();
  source.buffer = getNoiseBuffer(ctx);
  filter.type = filterType;
  filter.frequency.value = frequency;
  filter.Q.value = q;
  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.linearRampToValueAtTime(gain, startTime + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  source.connect(filter).connect(envelope).connect(destination);
  source.start(startTime);
  source.stop(startTime + duration + 0.03);
}

function connectTone(
  ctx: BaseAudioContext,
  destination: AudioNode,
  startTime: number,
  duration: number,
  type: OscillatorType,
  startFrequency: number,
  endFrequency: number,
  gain: number,
  attack = 0.002,
): void {
  const oscillator = ctx.createOscillator();
  const envelope = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(startFrequency, startTime);
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, endFrequency), startTime + duration);
  envelope.gain.setValueAtTime(0.0001, startTime);
  envelope.gain.linearRampToValueAtTime(gain, startTime + attack);
  envelope.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);
  oscillator.connect(envelope).connect(destination);
  oscillator.start(startTime);
  oscillator.stop(startTime + duration + 0.03);
}

export function triggerDrum(
  ctx: BaseAudioContext,
  destination: AudioNode,
  pitch: number,
  startTime: number,
  velocity = 0.85,
): void {
  const v = Math.max(0.05, Math.min(1, velocity));
  switch (pitch) {
    case 36: {
      connectTone(ctx, destination, startTime, 0.38, 'sine', 165, 43, 0.92 * v, 0.002);
      connectNoise(ctx, destination, startTime, 0.025, 'highpass', 1800, 0.7, 0.18 * v);
      break;
    }
    case 38:
    case 40: {
      connectNoise(ctx, destination, startTime, 0.19, 'bandpass', pitch === 38 ? 1900 : 2400, 0.8, 0.52 * v);
      connectTone(ctx, destination, startTime, 0.14, 'triangle', 190, 120, 0.34 * v);
      break;
    }
    case 39: {
      connectNoise(ctx, destination, startTime, 0.035, 'bandpass', 1300, 1.2, 0.42 * v);
      connectNoise(ctx, destination, startTime + 0.014, 0.035, 'bandpass', 1500, 1.2, 0.36 * v);
      connectNoise(ctx, destination, startTime + 0.028, 0.22, 'bandpass', 1200, 0.9, 0.3 * v);
      break;
    }
    case 42:
    case 44: {
      connectNoise(ctx, destination, startTime, 0.045, 'highpass', 8200, 0.8, 0.32 * v);
      break;
    }
    case 46: {
      connectNoise(ctx, destination, startTime, 0.34, 'highpass', 7000, 0.8, 0.28 * v);
      break;
    }
    case 41:
    case 43:
    case 45:
    case 47:
    case 48:
    case 50: {
      const base = pitch === 41 ? 112 : pitch === 45 || pitch === 47 ? 148 : 190;
      connectTone(ctx, destination, startTime, 0.32, 'sine', base * 1.45, base * 0.72, 0.62 * v, 0.003);
      connectNoise(ctx, destination, startTime, 0.04, 'bandpass', base * 6, 0.8, 0.12 * v);
      break;
    }
    case 49:
    case 57: {
      connectNoise(ctx, destination, startTime, 1.15, 'highpass', 4800, 0.6, 0.32 * v, 0.006);
      connectNoise(ctx, destination, startTime, 0.35, 'bandpass', 7600, 0.5, 0.16 * v, 0.002);
      break;
    }
    case 51:
    case 59: {
      connectNoise(ctx, destination, startTime, 0.55, 'highpass', 6200, 0.8, 0.2 * v, 0.002);
      connectTone(ctx, destination, startTime, 0.42, 'sine', 5600, 5200, 0.05 * v);
      break;
    }
    case 37: {
      connectTone(ctx, destination, startTime, 0.035, 'square', 1700, 1300, 0.22 * v);
      connectNoise(ctx, destination, startTime, 0.025, 'bandpass', 3200, 1.5, 0.26 * v);
      break;
    }
    case 56: {
      connectTone(ctx, destination, startTime, 0.24, 'square', 560, 540, 0.15 * v);
      connectTone(ctx, destination, startTime, 0.24, 'square', 845, 820, 0.12 * v);
      break;
    }
    case 54: {
      connectNoise(ctx, destination, startTime, 0.14, 'highpass', 6000, 0.7, 0.24 * v);
      connectNoise(ctx, destination, startTime + 0.035, 0.1, 'highpass', 7400, 0.7, 0.14 * v);
      break;
    }
    default: {
      connectNoise(ctx, destination, startTime, 0.12, 'bandpass', 1800, 0.8, 0.35 * v);
      connectTone(ctx, destination, startTime, 0.1, 'triangle', 180, 110, 0.2 * v);
    }
  }
}
