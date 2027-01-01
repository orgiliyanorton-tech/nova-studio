import { dbToGain, delayDivisionSeconds, nearestDelayDivision } from '../constants';
import type { PluginInstance, PluginType } from '../types';
import { createExtraEffect } from './extraEffects';
import { isWorkletReady } from './worklets';

// Tempo-synced effects (Ping Pong Delay, ...) read the project tempo from here.
// The engine and the offline renderer set it before building effect chains.
let effectTempo = 120;

export function setEffectTempo(bpm: number): void {
  effectTempo = Number.isFinite(bpm) ? Math.max(30, Math.min(300, bpm)) : 120;
}

export function getEffectTempo(): number {
  return effectTempo;
}

export interface EffectInstance {
  input: AudioNode;
  output: AudioNode;
  update(params: Record<string, number>): void;
  dispose(): void;
}

export interface EffectChain {
  input: GainNode;
  output: GainNode;
  instances: Map<string, EffectInstance>;
  dispose(): void;
}

function createSeededNoise(seed = 1337): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return (state / 0xffffffff) * 2 - 1;
  };
}

function createImpulseResponse(
  ctx: BaseAudioContext,
  seconds: number,
  decay: number,
  stereo = true,
): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buffer = ctx.createBuffer(stereo ? 2 : 1, length, ctx.sampleRate);
  for (let channel = 0; channel < buffer.numberOfChannels; channel += 1) {
    const data = buffer.getChannelData(channel);
    const noise = createSeededNoise(1337 + channel * 97);
    for (let index = 0; index < length; index += 1) {
      const progress = index / length;
      const envelope = Math.pow(1 - progress, Math.max(0.2, decay));
      data[index] = noise() * envelope;
    }
  }
  return buffer;
}

function createTanhCurve(amount: number, samples = 4096): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(samples);
  const k = Math.max(1, amount);
  const normalizer = Math.tanh(k);
  for (let index = 0; index < samples; index += 1) {
    const x = (index / (samples - 1)) * 2 - 1;
    curve[index] = Math.tanh(k * x) / normalizer;
  }
  return curve;
}

function createBitCurve(bits: number, samples = 4096): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(samples);
  const levels = Math.pow(2, Math.max(2, Math.min(16, bits)) - 1);
  for (let index = 0; index < samples; index += 1) {
    const x = (index / (samples - 1)) * 2 - 1;
    curve[index] = Math.round(x * levels) / levels;
  }
  return curve;
}

function createEq(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const low = ctx.createBiquadFilter();
  const mid = ctx.createBiquadFilter();
  const high = ctx.createBiquadFilter();
  low.type = 'lowshelf';
  low.frequency.value = 180;
  mid.type = 'peaking';
  mid.Q.value = 0.9;
  high.type = 'highshelf';
  high.frequency.value = 5200;
  input.connect(low).connect(mid).connect(high).connect(output);
  return {
    input,
    output,
    update(params) {
      low.gain.value = params.low ?? 0;
      mid.gain.value = params.mid ?? 0;
      mid.frequency.value = params.midFreq ?? 1200;
      high.gain.value = params.high ?? 0;
    },
    dispose() {
      input.disconnect();
      low.disconnect();
      mid.disconnect();
      high.disconnect();
      output.disconnect();
    },
  };
}

function createCompressor(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  const makeup = ctx.createGain();
  input.connect(compressor).connect(makeup).connect(output);
  return {
    input,
    output,
    update(params) {
      compressor.threshold.value = params.threshold ?? -18;
      compressor.ratio.value = params.ratio ?? 4;
      compressor.attack.value = params.attack ?? 0.012;
      compressor.release.value = params.release ?? 0.18;
      compressor.knee.value = 12;
      makeup.gain.value = dbToGain(params.makeup ?? 2);
    },
    dispose() {
      input.disconnect();
      compressor.disconnect();
      makeup.disconnect();
      output.disconnect();
    },
  };
}

function createReverb(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const preDelay = ctx.createDelay(0.5);
  const convolver = ctx.createConvolver();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  let lastDecay = -1;
  input.connect(dry).connect(output);
  input.connect(preDelay).connect(convolver).connect(tone).connect(wet).connect(output);
  return {
    input,
    output,
    update(params) {
      const mix = Math.max(0, Math.min(1, params.mix ?? 0.26));
      dry.gain.value = Math.cos((mix * Math.PI) / 2);
      wet.gain.value = Math.sin((mix * Math.PI) / 2) * 0.9;
      preDelay.delayTime.value = params.preDelay ?? 0.018;
      tone.frequency.value = params.tone ?? 7200;
      const decay = params.decay ?? 2.2;
      if (Math.abs(decay - lastDecay) > 0.01) {
        lastDecay = decay;
        convolver.buffer = createImpulseResponse(ctx, decay, 2.4);
      }
    },
    dispose() {
      input.disconnect();
      dry.disconnect();
      preDelay.disconnect();
      convolver.disconnect();
      tone.disconnect();
      wet.disconnect();
      output.disconnect();
    },
  };
}

function createDelay(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  // Stereo ping-pong: input -> delayL -> delayR -> feedback -> delayL, so echoes
  // alternate left -> right -> left. Left/Right delay times are tempo-synced note
  // divisions, Cutoff darkens every repeat and Spread sets how hard the echoes
  // are panned (1 = hard ping-pong, 0 = centred).
  const mono = ctx.createGain();
  mono.channelCount = 1;
  mono.channelCountMode = 'explicit';
  mono.channelInterpretation = 'speakers';
  const delayL = ctx.createDelay(4.5);
  const delayR = ctx.createDelay(4.5);
  for (const delay of [delayL, delayR]) {
    delay.channelCount = 1;
    delay.channelCountMode = 'explicit';
  }
  const cutoffL = ctx.createBiquadFilter();
  const cutoffR = ctx.createBiquadFilter();
  cutoffL.type = 'lowpass';
  cutoffR.type = 'lowpass';
  cutoffL.Q.value = 0.707;
  cutoffR.Q.value = 0.707;
  const feedback = ctx.createGain();
  // Spread matrix: tap -> gain -> merger channel.
  const tapLToL = ctx.createGain();
  const tapLToR = ctx.createGain();
  const tapRToL = ctx.createGain();
  const tapRToR = ctx.createGain();
  const merger = ctx.createChannelMerger(2);
  input.connect(dry).connect(output);
  input.connect(mono).connect(delayL);
  delayL.connect(cutoffL);
  cutoffL.connect(delayR);
  delayR.connect(cutoffR);
  cutoffR.connect(feedback).connect(delayL);
  cutoffL.connect(tapLToL).connect(merger, 0, 0);
  cutoffL.connect(tapLToR).connect(merger, 0, 1);
  cutoffR.connect(tapRToL).connect(merger, 0, 0);
  cutoffR.connect(tapRToR).connect(merger, 0, 1);
  merger.connect(wet).connect(output);
  return {
    input,
    output,
    update(params) {
      const mix = Math.max(0, Math.min(1, params.mix ?? 0.24));
      dry.gain.value = Math.cos((mix * Math.PI) / 2);
      wet.gain.value = Math.sin((mix * Math.PI) / 2);
      // Legacy projects stored a free-running `time` in seconds; map it onto the
      // closest note division at the current tempo.
      const legacyTime = typeof params.time === 'number' ? params.time : null;
      const leftIndex = params.leftDelay ?? (legacyTime !== null ? nearestDelayDivision(legacyTime, effectTempo) : 2);
      const rightIndex = params.rightDelay ?? leftIndex;
      delayL.delayTime.value = Math.max(0.01, Math.min(4, delayDivisionSeconds(leftIndex, effectTempo)));
      delayR.delayTime.value = Math.max(0.01, Math.min(4, delayDivisionSeconds(rightIndex, effectTempo)));
      feedback.gain.value = Math.max(0, Math.min(0.92, params.feedback ?? 0.34));
      const cutoff = Math.max(400, Math.min(16000, params.cutoff ?? params.tone ?? 6000));
      cutoffL.frequency.value = cutoff;
      cutoffR.frequency.value = cutoff;
      const spread = Math.max(0, Math.min(1, params.spread ?? 1));
      const same = 0.5 + 0.5 * spread;
      const cross = 0.5 - 0.5 * spread;
      tapLToL.gain.value = same;
      tapRToR.gain.value = same;
      tapLToR.gain.value = cross;
      tapRToL.gain.value = cross;
    },
    dispose() {
      for (const node of [
        input, dry, mono, delayL, delayR, cutoffL, cutoffR, feedback,
        tapLToL, tapLToR, tapRToL, tapRToR, merger, wet, output,
      ]) {
        node.disconnect();
      }
    },
  };
}

function createChorus(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  input.channelCount = 2;
  input.channelCountMode = 'explicit';
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);
  const delayL = ctx.createDelay(0.2);
  const delayR = ctx.createDelay(0.2);
  const wetL = ctx.createGain();
  const wetR = ctx.createGain();
  const lfoL = ctx.createOscillator();
  const lfoR = ctx.createOscillator();
  const depthL = ctx.createGain();
  const depthR = ctx.createGain();
  // Quadrature LFOs (0° / 90°) give the left and right voices independent movement.
  lfoL.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 0]), new Float32Array([0, 1]), { disableNormalization: true }));
  lfoR.setPeriodicWave(ctx.createPeriodicWave(new Float32Array([0, 1]), new Float32Array([0, 0]), { disableNormalization: true }));
  lfoL.connect(depthL).connect(delayL.delayTime);
  lfoR.connect(depthR).connect(delayR.delayTime);
  lfoL.start();
  lfoR.start();
  input.connect(dry).connect(output);
  input.connect(splitter);
  splitter.connect(delayL, 0);
  splitter.connect(delayR, 1);
  delayL.connect(wetL).connect(merger, 0, 0);
  delayR.connect(wetR).connect(merger, 0, 1);
  merger.connect(wet).connect(output);
  return {
    input,
    output,
    update(params) {
      const mix = Math.max(0, Math.min(1, params.mix ?? 0.36));
      dry.gain.value = Math.cos((mix * Math.PI) / 2);
      wet.gain.value = Math.sin((mix * Math.PI) / 2);
      const base = Math.max(0.005, Math.min(0.05, params.delay ?? 0.018));
      delayL.delayTime.value = base;
      delayR.delayTime.value = base;
      // Keep modulation below the base delay so delayTime never dips under zero.
      const sweep = Math.min(0.0005 + Math.max(0, Math.min(1, params.depth ?? 0.55)) * 0.006, base * 0.85);
      depthL.gain.value = sweep;
      depthR.gain.value = sweep;
      const rate = Math.max(0.05, Math.min(8, params.rate ?? 0.7));
      lfoL.frequency.value = rate;
      lfoR.frequency.value = rate;
    },
    dispose() {
      for (const lfo of [lfoL, lfoR]) {
        try {
          lfo.stop();
        } catch {
          // Oscillator may already be stopped by the context.
        }
      }
      input.disconnect();
      splitter.disconnect();
      delayL.disconnect();
      delayR.disconnect();
      wetL.disconnect();
      wetR.disconnect();
      merger.disconnect();
      lfoL.disconnect();
      lfoR.disconnect();
      depthL.disconnect();
      depthR.disconnect();
      dry.disconnect();
      wet.disconnect();
      output.disconnect();
    },
  };
}

function createDistortion(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const shaper = ctx.createWaveShaper();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  shaper.oversample = '2x';
  input.connect(dry).connect(output);
  input.connect(shaper).connect(tone).connect(wet).connect(output);
  let lastDrive = -1;
  return {
    input,
    output,
    update(params) {
      const mix = Math.max(0, Math.min(1, params.mix ?? 0.5));
      dry.gain.value = Math.cos((mix * Math.PI) / 2);
      wet.gain.value = Math.sin((mix * Math.PI) / 2);
      tone.frequency.value = params.tone ?? 5600;
      const drive = params.drive ?? 6;
      if (Math.abs(drive - lastDrive) > 0.01) {
        lastDrive = drive;
        shaper.curve = createTanhCurve(drive);
      }
    },
    dispose() {
      input.disconnect();
      dry.disconnect();
      shaper.disconnect();
      tone.disconnect();
      wet.disconnect();
      output.disconnect();
    },
  };
}

function createFilter(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  input.connect(filter).connect(output);
  return {
    input,
    output,
    update(params) {
      filter.frequency.value = params.cutoff ?? 4200;
      filter.Q.value = params.resonance ?? 2.4;
    },
    dispose() {
      input.disconnect();
      filter.disconnect();
      output.disconnect();
    },
  };
}

function createBitcrusher(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  let crusher: AudioWorkletNode | null = null;
  let shaper: WaveShaperNode | null = null;
  if (isWorkletReady(ctx)) {
    try {
      crusher = new AudioWorkletNode(ctx, 'nova-bitcrusher', {
        numberOfInputs: 1,
        numberOfOutputs: 1,
        outputChannelCount: [2],
      });
      input.connect(crusher);
      crusher.connect(tone);
    } catch {
      crusher = null;
    }
  }
  if (!crusher) {
    // Fallback for contexts without AudioWorklet: waveshaper-only bit reduction.
    shaper = ctx.createWaveShaper();
    input.connect(shaper).connect(tone);
  }
  input.connect(dry).connect(output);
  tone.connect(wet).connect(output);
  let lastBits = -1;
  return {
    input,
    output,
    update(params) {
      const mix = Math.max(0, Math.min(1, params.mix ?? 0.55));
      dry.gain.value = Math.cos((mix * Math.PI) / 2);
      wet.gain.value = Math.sin((mix * Math.PI) / 2);
      tone.frequency.value = params.tone ?? 6200;
      const bits = Math.round(params.bits ?? 9);
      if (crusher) {
        const bitsParam = crusher.parameters.get('bits');
        if (bitsParam) bitsParam.value = bits;
        const rateParam = crusher.parameters.get('rate');
        if (rateParam) rateParam.value = Math.max(200, Math.min(ctx.sampleRate, params.rate ?? 12000));
      } else if (shaper && bits !== lastBits) {
        lastBits = bits;
        shaper.curve = createBitCurve(bits);
      }
    },
    dispose() {
      input.disconnect();
      dry.disconnect();
      crusher?.disconnect();
      shaper?.disconnect();
      tone.disconnect();
      wet.disconnect();
      output.disconnect();
    },
  };
}

function createMaximizer(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  const makeup = ctx.createGain();
  let workletLimiter: AudioWorkletNode | null = null;
  if (isWorkletReady(ctx)) {
    try {
      workletLimiter = new AudioWorkletNode(ctx, 'nova-peak-limiter', { outputChannelCount: [2] });
    } catch {
      workletLimiter = null;
    }
  }
  const limiter: AudioNode = workletLimiter ?? ctx.createDynamicsCompressor();
  compressor.ratio.value = 3;
  compressor.knee.value = 10;
  input.connect(compressor).connect(makeup).connect(limiter);
  if (workletLimiter) {
    limiter.connect(output);
  } else {
    // Fallback for contexts without AudioWorklet. Bound compressor overshoot.
    const fallback = limiter as DynamicsCompressorNode;
    fallback.ratio.value = 20;
    fallback.knee.value = 0;
    fallback.attack.value = 0.001;
    const guard = ctx.createWaveShaper();
    guard.curve = new Float32Array([-1, 0, 1]);
    fallback.connect(guard).connect(output);
  }
  return {
    input,
    output,
    update(params) {
      compressor.threshold.value = params.threshold ?? -12;
      compressor.attack.value = 0.006;
      const release = params.release ?? 0.12;
      compressor.release.value = release * 2.2;
      const ceiling = params.ceiling ?? -0.8;
      const boost = dbToGain(params.makeup ?? 3);
      if (workletLimiter) {
        const ceilingParam = workletLimiter.parameters.get('ceiling');
        if (ceilingParam) ceilingParam.value = ceiling;
        const releaseParam = workletLimiter.parameters.get('release');
        if (releaseParam) releaseParam.value = release;
        makeup.gain.value = boost;
      } else {
        const fallback = limiter as DynamicsCompressorNode;
        fallback.threshold.value = 0;
        fallback.release.value = release;
        output.gain.value = dbToGain(ceiling);
        makeup.gain.value = boost / output.gain.value;
      }
    },
    dispose() {
      input.disconnect();
      compressor.disconnect();
      limiter.disconnect();
      makeup.disconnect();
      output.disconnect();
    },
  };
}

function createPassthrough(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  input.connect(output);
  return {
    input,
    output,
    update() {
      // Passthrough is used until the audio worklet module has finished loading.
    },
    dispose() {
      input.disconnect();
      output.disconnect();
    },
  };
}

function createStudioImpulse(ctx: BaseAudioContext, space: number, seconds: number): AudioBuffer {
  const sampleRate = ctx.sampleRate;
  const length = Math.max(1, Math.floor(sampleRate * seconds));
  const buffer = ctx.createBuffer(2, length, sampleRate);
  const decayRate = 6.9 / Math.max(0.2, seconds);
  const earlyCount = space === 2 ? 7 : space === 3 ? 5 : space === 1 ? 3 : 1;
  const earlyMax = space === 2 ? 0.028 : space === 3 ? 0.05 : space === 1 ? 0.085 : 0.012;
  const brightness = space === 0 ? 13000 : space === 1 ? 7500 : space === 2 ? 9500 : 8500;
  const lpCoeff = Math.exp((-2 * Math.PI * brightness) / sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    const noise = createSeededNoise(1337 + channel * 97 + space * 131);
    let lp = 0;
    let energy = 0;
    for (let index = 0; index < length; index += 1) {
      const env = Math.exp((-index / sampleRate) * decayRate);
      const raw = noise() * env;
      lp = raw * (1 - lpCoeff) + lp * lpCoeff;
      data[index] = lp;
      energy += lp * lp;
    }
    for (let e = 0; e < earlyCount; e += 1) {
      const delaySeconds = 0.004 + ((e + 1) / (earlyCount + 1)) * earlyMax;
      const delaySamples = Math.floor(delaySeconds * sampleRate * (0.8 + 0.4 * ((channel + e) % 2)));
      if (delaySamples < length) {
        const amp = (0.55 - e * 0.055) * (0.6 + 0.4 * Math.abs(noise()));
        data[delaySamples] += channel === 0 ? amp : amp * 0.85;
        energy += amp * amp;
      }
    }
    const norm = energy > 0 ? 1 / Math.sqrt(energy) : 1;
    for (let index = 0; index < length; index += 1) {
      data[index] *= norm;
    }
  }
  return buffer;
}

function createStudioReverb(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const preDelay = ctx.createDelay(0.5);
  const convolver = ctx.createConvolver();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 9000;

  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);
  const midL = ctx.createGain();
  const midR = ctx.createGain();
  const sideL = ctx.createGain();
  const sideR = ctx.createGain();
  const midSum = ctx.createGain();
  const sideSum = ctx.createGain();
  const sideGainL = ctx.createGain();
  const sideGainR = ctx.createGain();
  const outL = ctx.createGain();
  const outR = ctx.createGain();
  midL.gain.value = 0.5;
  midR.gain.value = 0.5;
  sideL.gain.value = 0.5;
  sideR.gain.value = -0.5;

  input.connect(dry).connect(output);
  input.connect(preDelay).connect(convolver).connect(tone).connect(splitter);
  splitter.connect(midL, 0);
  splitter.connect(sideL, 0);
  splitter.connect(midR, 1);
  splitter.connect(sideR, 1);
  midL.connect(midSum);
  midR.connect(midSum);
  sideL.connect(sideSum);
  sideR.connect(sideSum);
  midSum.connect(outL);
  sideSum.connect(sideGainL).connect(outL);
  midSum.connect(outR);
  sideSum.connect(sideGainR).connect(outR);
  outL.connect(merger, 0, 0);
  outR.connect(merger, 0, 1);
  merger.connect(wet).connect(output);

  let lastKey = '';
  return {
    input,
    output,
    update(params) {
      const mix = Math.max(0, Math.min(1, params.mix ?? 0.28));
      dry.gain.value = Math.cos((mix * Math.PI) / 2);
      wet.gain.value = Math.sin((mix * Math.PI) / 2) * 0.95;
      preDelay.delayTime.value = params.preDelay ?? 0.02;
      tone.frequency.value = params.tone ?? 9000;
      const width = Math.max(0, Math.min(1, params.width ?? 0.8));
      sideGainL.gain.value = width;
      sideGainR.gain.value = -width;
      const space = Math.round(params.space ?? 1);
      const decay = params.decay ?? 2.6;
      const key = `${space}:${decay.toFixed(2)}`;
      if (key !== lastKey) {
        lastKey = key;
        convolver.buffer = createStudioImpulse(ctx, space, decay);
      }
    },
    dispose() {
      input.disconnect();
      dry.disconnect();
      preDelay.disconnect();
      convolver.disconnect();
      tone.disconnect();
      splitter.disconnect();
      merger.disconnect();
      midL.disconnect();
      midR.disconnect();
      sideL.disconnect();
      sideR.disconnect();
      midSum.disconnect();
      sideSum.disconnect();
      sideGainL.disconnect();
      sideGainR.disconnect();
      outL.disconnect();
      outR.disconnect();
      wet.disconnect();
      output.disconnect();
    },
  };
}

function createVocalEq(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const hpf = ctx.createBiquadFilter();
  hpf.type = 'highpass';
  hpf.Q.value = 0.707;
  const body = ctx.createBiquadFilter();
  body.type = 'lowshelf';
  body.frequency.value = 160;
  const mud = ctx.createBiquadFilter();
  mud.type = 'peaking';
  mud.frequency.value = 320;
  mud.Q.value = 1;
  const presence = ctx.createBiquadFilter();
  presence.type = 'peaking';
  presence.frequency.value = 3500;
  presence.Q.value = 1.1;
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 9500;
  input.connect(hpf).connect(body).connect(mud).connect(presence).connect(air).connect(output);
  return {
    input,
    output,
    update(params) {
      hpf.frequency.value = params.hpf ?? 90;
      body.gain.value = params.body ?? 0;
      mud.gain.value = params.mud ?? 0;
      presence.gain.value = params.presence ?? 0;
      air.gain.value = params.air ?? 0;
    },
    dispose() {
      input.disconnect();
      hpf.disconnect();
      body.disconnect();
      mud.disconnect();
      presence.disconnect();
      air.disconnect();
      output.disconnect();
    },
  };
}

function createVocalComp(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  const dryDelay = ctx.createDelay(0.05);
  dryDelay.delayTime.value = 0.006;
  const compressor = ctx.createDynamicsCompressor();
  compressor.knee.value = 8;
  const makeup = ctx.createGain();
  input.connect(dryDelay).connect(dry).connect(output);
  input.connect(compressor).connect(makeup).connect(wet).connect(output);
  return {
    input,
    output,
    update(params) {
      const mix = Math.max(0, Math.min(1, params.mix ?? 1));
      dry.gain.value = Math.cos((mix * Math.PI) / 2);
      wet.gain.value = Math.sin((mix * Math.PI) / 2);
      compressor.threshold.value = params.threshold ?? -22;
      compressor.ratio.value = params.ratio ?? 4;
      compressor.attack.value = params.attack ?? 0.01;
      compressor.release.value = params.release ?? 0.12;
      makeup.gain.value = dbToGain(params.makeup ?? 3);
    },
    dispose() {
      input.disconnect();
      dryDelay.disconnect();
      dry.disconnect();
      compressor.disconnect();
      makeup.disconnect();
      wet.disconnect();
      output.disconnect();
    },
  };
}

function createDeesser(ctx: BaseAudioContext): EffectInstance {
  if (!isWorkletReady(ctx)) {
    return createPassthrough(ctx);
  }
  const input = ctx.createGain();
  const output = ctx.createGain();
  const node = new AudioWorkletNode(ctx, 'nova-deesser', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
  input.connect(node).connect(output);
  const setParam = (name: string, value: number) => {
    const param = node.parameters.get(name);
    if (param) {
      param.value = value;
    }
  };
  return {
    input,
    output,
    update(params) {
      setParam('freq', params.freq ?? 6000);
      setParam('threshold', params.threshold ?? -24);
      setParam('ratio', params.ratio ?? 6);
      setParam('attack', params.attack ?? 0.002);
      setParam('release', params.release ?? 0.06);
    },
    dispose() {
      input.disconnect();
      node.disconnect();
      output.disconnect();
    },
  };
}

function createAutotune(ctx: BaseAudioContext): EffectInstance {
  if (!isWorkletReady(ctx)) {
    return createPassthrough(ctx);
  }
  const input = ctx.createGain();
  const output = ctx.createGain();
  const node = new AudioWorkletNode(ctx, 'nova-autotune', {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [2],
  });
  input.connect(node).connect(output);
  const setParam = (name: string, value: number) => {
    const param = node.parameters.get(name);
    if (param) {
      param.value = value;
    }
  };
  return {
    input,
    output,
    update(params) {
      setParam('key', params.key ?? 0);
      setParam('scale', params.scale ?? 0);
      setParam('strength', params.strength ?? 1);
      setParam('retune', params.retune ?? 20);
      setParam('humanize', params.humanize ?? 0);
      setParam('stability', params.stability ?? 10);
      setParam('sensitivity', params.sensitivity ?? 0.5);
      setParam('formant', params.formant ?? 0);
      setParam('transpose', params.transpose ?? 0);
      setParam('mix', params.mix ?? 1);
    },
    dispose() {
      input.disconnect();
      node.disconnect();
      output.disconnect();
    },
  };
}

function createNoiseGate(ctx: BaseAudioContext): EffectInstance {
  if (!isWorkletReady(ctx)) return createPassthrough(ctx);
  const input = ctx.createGain();
  const output = ctx.createGain();
  const node = new AudioWorkletNode(ctx, 'nova-gate', {
    numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2],
  });
  input.connect(node).connect(output);
  return {
    input, output,
    update(params) {
      for (const [name, fallback] of Object.entries({ threshold: -48, range: 30, attack: 0.005, release: 0.2 })) {
        const param = node.parameters.get(name);
        if (param) param.value = params[name] ?? fallback;
      }
    },
    dispose() { input.disconnect(); node.disconnect(); output.disconnect(); },
  };
}

function createParametricEq(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const low = ctx.createBiquadFilter();
  const mid1 = ctx.createBiquadFilter();
  const mid2 = ctx.createBiquadFilter();
  const high = ctx.createBiquadFilter();
  low.type = 'lowshelf'; low.frequency.value = 150;
  mid1.type = 'peaking'; mid2.type = 'peaking';
  high.type = 'highshelf'; high.frequency.value = 8000;
  input.connect(low).connect(mid1).connect(mid2).connect(high).connect(output);
  return {
    input, output,
    update(params) {
      low.gain.value = params.low ?? 0;
      mid1.frequency.value = params.mid1Freq ?? 350;
      mid1.gain.value = params.mid1Gain ?? 0;
      mid1.Q.value = params.mid1Q ?? 1;
      mid2.frequency.value = params.mid2Freq ?? 3500;
      mid2.gain.value = params.mid2Gain ?? 0;
      mid2.Q.value = params.mid2Q ?? 1;
      high.gain.value = params.high ?? 0;
    },
    dispose() { input.disconnect(); low.disconnect(); mid1.disconnect(); mid2.disconnect(); high.disconnect(); output.disconnect(); },
  };
}

function createStereoWidth(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  input.channelCount = 2;
  input.channelCountMode = 'explicit';
  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);
  const directLeft = ctx.createGain();
  const crossLeft = ctx.createGain();
  const crossRight = ctx.createGain();
  const directRight = ctx.createGain();
  const output = ctx.createGain();
  input.connect(splitter);
  splitter.connect(directLeft, 0); splitter.connect(crossRight, 0);
  splitter.connect(crossLeft, 1); splitter.connect(directRight, 1);
  directLeft.connect(merger, 0, 0); crossLeft.connect(merger, 0, 0);
  crossRight.connect(merger, 0, 1); directRight.connect(merger, 0, 1);
  merger.connect(output);
  return {
    input, output,
    update(params) {
      const width = params.width ?? 1;
      directLeft.gain.value = directRight.gain.value = (1 + width) / 2;
      crossLeft.gain.value = crossRight.gain.value = (1 - width) / 2;
      output.gain.value = dbToGain(params.output ?? 0);
    },
    dispose() {
      input.disconnect(); splitter.disconnect(); directLeft.disconnect(); crossLeft.disconnect();
      crossRight.disconnect(); directRight.disconnect(); merger.disconnect(); output.disconnect();
    },
  };
}

export function createEffect(
  ctx: BaseAudioContext,
  type: PluginType,
  params: Record<string, number>,
): EffectInstance {
  let effect: EffectInstance;
  switch (type) {
    case 'eq':
      effect = createEq(ctx);
      break;
    case 'compressor':
      effect = createCompressor(ctx);
      break;
    case 'reverb':
      effect = createReverb(ctx);
      break;
    case 'delay':
      effect = createDelay(ctx);
      break;
    case 'chorus':
      effect = createChorus(ctx);
      break;
    case 'distortion':
      effect = createDistortion(ctx);
      break;
    case 'filter':
      effect = createFilter(ctx);
      break;
    case 'bitcrusher':
      effect = createBitcrusher(ctx);
      break;
    case 'maximizer':
      effect = createMaximizer(ctx);
      break;
    case 'studioReverb':
      effect = createStudioReverb(ctx);
      break;
    case 'deesser':
      effect = createDeesser(ctx);
      break;
    case 'vocalEq':
      effect = createVocalEq(ctx);
      break;
    case 'vocalComp':
      effect = createVocalComp(ctx);
      break;
    case 'autotune':
      effect = createAutotune(ctx);
      break;
    case 'noiseGate':
      effect = createNoiseGate(ctx);
      break;
    case 'parametricEq':
      effect = createParametricEq(ctx);
      break;
    case 'stereoWidth':
      effect = createStereoWidth(ctx);
      break;
    default: {
      const extra = createExtraEffect(ctx, type);
      effect = extra ?? createEq(ctx);
    }
  }
  effect.update(params);
  return effect;
}

export function buildEffectChain(ctx: BaseAudioContext, plugins: PluginInstance[]): EffectChain {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const instances = new Map<string, EffectInstance>();
  let current: AudioNode = input;
  for (const plugin of plugins) {
    if (!plugin.enabled) {
      continue;
    }
    const effect = createEffect(ctx, plugin.type, plugin.params);
    current.connect(effect.input);
    current = effect.output;
    instances.set(plugin.id, effect);
  }
  current.connect(output);
  return {
    input,
    output,
    instances,
    dispose() {
      instances.forEach((effect) => effect.dispose());
      input.disconnect();
      output.disconnect();
    },
  };
}
