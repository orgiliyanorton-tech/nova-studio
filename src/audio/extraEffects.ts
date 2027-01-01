import { dbToGain } from '../constants';
import type { PluginType } from '../types';
import type { EffectInstance } from './effects';
import { isWorkletReady } from './worklets';

type CurveShape = 'tanh' | 'hard' | 'asym' | 'fold';

function num(params: Record<string, number>, key: string, fallback: number): number {
  const value = params[key];
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function makeCurve(shape: CurveShape, drive: number, bias: number): Float32Array<ArrayBuffer> {
  const samples = 4096;
  const out = new Float32Array(samples);
  const k = Math.max(0.2, Math.min(80, drive));
  for (let index = 0; index < samples; index += 1) {
    const x = (index / (samples - 1)) * 2 - 1;
    let y: number;
    if (shape === 'tanh') {
      y = Math.tanh(k * x) / Math.tanh(k);
    } else if (shape === 'hard') {
      y = Math.max(-1, Math.min(1, k * x));
    } else if (shape === 'fold') {
      y = Math.sin((k * 0.45) * x * Math.PI);
    } else {
      const shifted = Math.tanh(k * (x + bias));
      const edge = Math.tanh(k * (1 + bias));
      y = edge > 0.0001 ? shifted / edge : shifted;
    }
    out[index] = Math.max(-1, Math.min(1, y));
  }
  return out;
}

function makeImpulse(ctx: BaseAudioContext, seconds: number, decay: number, seed = 7919): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * Math.max(0.05, seconds)));
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel += 1) {
    const data = buffer.getChannelData(channel);
    let state = (seed + channel * 3571) >>> 0;
    let smooth = 0;
    for (let index = 0; index < length; index += 1) {
      state = (state * 1664525 + 1013904223) >>> 0;
      const white = (state / 0xffffffff) * 2 - 1;
      smooth = smooth * 0.62 + white * 0.38;
      const progress = index / length;
      const envelope = Math.pow(1 - progress, Math.max(0.25, decay));
      const early = index < ctx.sampleRate * 0.012 ? 1.35 : 1;
      data[index] = smooth * envelope * early;
    }
  }
  return buffer;
}

function makeMixPair(ctx: BaseAudioContext): {
  input: GainNode;
  output: GainNode;
  dry: GainNode;
  wet: GainNode;
} {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const dry = ctx.createGain();
  const wet = ctx.createGain();
  input.connect(dry).connect(output);
  wet.connect(output);
  return { input, output, dry, wet };
}

function applyMix(dry: GainNode, wet: GainNode, mix: number): void {
  const wetGain = Math.sin((mix * Math.PI) / 2);
  dry.gain.value = Math.cos((mix * Math.PI) / 2);
  wet.gain.value = wetGain;
}

/* ---------------------------------------------------------------- Dynamics */

function createDigitalComp(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const compressor = ctx.createDynamicsCompressor();
  input.connect(compressor).connect(wet);
  return {
    input,
    output,
    update(params) {
      compressor.threshold.value = num(params, 'threshold', -20);
      compressor.ratio.value = num(params, 'ratio', 6);
      compressor.attack.value = num(params, 'attack', 0.003);
      compressor.release.value = num(params, 'release', 0.12);
      compressor.knee.value = 4;
      applyMix(dry, wet, num(params, 'mix', 1));
    },
    dispose() {
      input.disconnect();
      compressor.disconnect();
      dry.disconnect();
      wet.disconnect();
      output.disconnect();
    },
  };
}

function createFeedComp(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  const makeup = ctx.createGain();
  input.connect(compressor).connect(makeup).connect(output);
  return {
    input,
    output,
    update(params) {
      compressor.threshold.value = num(params, 'threshold', -22);
      compressor.ratio.value = num(params, 'ratio', 4);
      compressor.attack.value = num(params, 'attack', 0.03);
      compressor.release.value = num(params, 'release', 0.35);
      compressor.knee.value = 18;
      makeup.gain.value = dbToGain(num(params, 'makeup', 3));
    },
    dispose() {
      input.disconnect();
      compressor.disconnect();
      makeup.disconnect();
      output.disconnect();
    },
  };
}

function createGtrSqueeze(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const compressor = ctx.createDynamicsCompressor();
  const makeup = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  input.connect(compressor).connect(tone).connect(makeup).connect(output);
  return {
    input,
    output,
    update(params) {
      compressor.threshold.value = num(params, 'threshold', -24);
      compressor.ratio.value = num(params, 'ratio', 8);
      compressor.attack.value = num(params, 'attack', 0.002);
      compressor.release.value = num(params, 'release', 0.09);
      compressor.knee.value = 2;
      tone.frequency.value = num(params, 'tone', 6200);
      makeup.gain.value = dbToGain(2);
    },
    dispose() {
      input.disconnect();
      compressor.disconnect();
      tone.disconnect();
      makeup.disconnect();
      output.disconnect();
    },
  };
}

function createMultiBandComp(ctx: BaseAudioContext): EffectInstance {
  const input = ctx.createGain();
  const output = ctx.createGain();
  const lowBand = ctx.createBiquadFilter();
  lowBand.type = 'lowpass';
  lowBand.frequency.value = 220;
  lowBand.Q.value = 0.6;
  const midLowSplit = ctx.createBiquadFilter();
  midLowSplit.type = 'highpass';
  midLowSplit.frequency.value = 220;
  midLowSplit.Q.value = 0.6;
  const midBand = ctx.createBiquadFilter();
  midBand.type = 'lowpass';
  midBand.frequency.value = 3200;
  midBand.Q.value = 0.6;
  const highBand = ctx.createBiquadFilter();
  highBand.type = 'highpass';
  highBand.frequency.value = 3200;
  highBand.Q.value = 0.6;
  const lowComp = ctx.createDynamicsCompressor();
  const midComp = ctx.createDynamicsCompressor();
  const highComp = ctx.createDynamicsCompressor();
  input.connect(lowBand).connect(lowComp).connect(output);
  input.connect(midLowSplit).connect(midBand).connect(midComp).connect(output);
  input.connect(highBand).connect(highComp).connect(output);
  return {
    input,
    output,
    update(params) {
      const ratio = num(params, 'ratio', 3);
      const attack = num(params, 'attack', 0.008);
      const release = num(params, 'release', 0.2);
      const bands: [DynamicsCompressorNode, number][] = [
        [lowComp, num(params, 'lowThreshold', -20)],
        [midComp, num(params, 'midThreshold', -22)],
        [highComp, num(params, 'highThreshold', -24)],
      ];
      for (const [compressor, threshold] of bands) {
        compressor.threshold.value = threshold;
        compressor.ratio.value = ratio;
        compressor.attack.value = attack;
        compressor.release.value = release;
        compressor.knee.value = 8;
      }
    },
    dispose() {
      for (const node of [input, lowBand, midLowSplit, midBand, highBand, lowComp, midComp, highComp, output]) {
        node.disconnect();
      }
    },
  };
}

function createShaper(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const pre = ctx.createBiquadFilter();
  pre.type = 'highpass';
  pre.frequency.value = 120;
  const shaper = ctx.createWaveShaper();
  shaper.oversample = '2x';
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  input.connect(pre).connect(shaper).connect(tone).connect(wet);
  const state = { drive: -1, bias: -1 };
  return {
    input,
    output,
    update(params) {
      const drive = num(params, 'drive', 4);
      const bias = num(params, 'bias', 0.25);
      if (Math.abs(drive - state.drive) > 0.01 || Math.abs(bias - state.bias) > 0.005) {
        state.drive = drive;
        state.bias = bias;
        shaper.curve = makeCurve('asym', drive, bias);
      }
      tone.frequency.value = num(params, 'tone', 6800);
      applyMix(dry, wet, num(params, 'mix', 0.6));
    },
    dispose() {
      for (const node of [input, pre, shaper, tone, dry, wet, output]) node.disconnect();
    },
  };
}

/* ------------------------------------------------------------ Space & Time */

function createDigitalDelay(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const delayLeft = ctx.createDelay(2);
  const delayRight = ctx.createDelay(2);
  const feedbackMerge = ctx.createGain();
  const feedbackTone = ctx.createBiquadFilter();
  feedbackTone.type = 'lowpass';
  const feedback = ctx.createGain();
  const merger = ctx.createChannelMerger(2);
  input.connect(delayLeft);
  input.connect(delayRight);
  delayLeft.connect(feedbackMerge);
  delayRight.connect(feedbackMerge);
  feedbackMerge.connect(feedbackTone).connect(feedback);
  feedback.connect(delayLeft);
  feedback.connect(delayRight);
  delayLeft.connect(merger, 0, 0);
  delayRight.connect(merger, 0, 1);
  merger.connect(wet);
  return {
    input,
    output,
    update(params) {
      const time = Math.max(0.02, Math.min(1.5, num(params, 'time', 0.32)));
      const width = Math.max(0, Math.min(1, num(params, 'width', 0.35)));
      delayLeft.delayTime.value = time;
      delayRight.delayTime.value = Math.min(1.95, time + width * 0.021);
      feedback.gain.value = Math.max(0, Math.min(0.92, num(params, 'feedback', 0.34)));
      feedbackTone.frequency.value = num(params, 'tone', 5200);
      applyMix(dry, wet, num(params, 'mix', 0.24));
    },
    dispose() {
      for (const node of [input, delayLeft, delayRight, feedbackMerge, feedbackTone, feedback, merger, dry, wet, output]) {
        node.disconnect();
      }
    },
  };
}

function createFilterEcho(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const delay = ctx.createDelay(2);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  const feedback = ctx.createGain();
  const guard = ctx.createWaveShaper();
  guard.curve = new Float32Array([-1, -0.5, 0, 0.5, 1]);
  input.connect(delay).connect(band).connect(feedback).connect(guard);
  guard.connect(delay);
  band.connect(wet);
  return {
    input,
    output,
    update(params) {
      delay.delayTime.value = Math.max(0.02, Math.min(1.5, num(params, 'time', 0.3)));
      band.frequency.value = Math.max(120, Math.min(9000, num(params, 'freq', 1100)));
      band.Q.value = Math.max(0.3, Math.min(18, num(params, 'resonance', 3.2)));
      feedback.gain.value = Math.max(0, Math.min(0.9, num(params, 'feedback', 0.5)));
      applyMix(dry, wet, num(params, 'mix', 0.28));
    },
    dispose() {
      for (const node of [input, delay, band, feedback, guard, dry, wet, output]) node.disconnect();
    },
  };
}

function createVocalVerb(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const preDelay = ctx.createDelay(0.5);
  const convolver = ctx.createConvolver();
  convolver.normalize = true;
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 160;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 6500;
  input.connect(preDelay).connect(lowCut).connect(convolver).connect(tone).connect(air).connect(wet);
  let currentDecay = -1;
  return {
    input,
    output,
    update(params) {
      const decay = num(params, 'decay', 2.4);
      if (Math.abs(decay - currentDecay) > 0.05) {
        currentDecay = decay;
        convolver.buffer = makeImpulse(ctx, Math.max(0.4, Math.min(8, decay * 1.25)), 2.6);
      }
      preDelay.delayTime.value = Math.max(0, Math.min(0.4, num(params, 'preDelay', 0.025)));
      tone.frequency.value = num(params, 'tone', 7800);
      air.gain.value = num(params, 'air', 3);
      applyMix(dry, wet, num(params, 'mix', 0.26));
    },
    dispose() {
      for (const node of [input, preDelay, lowCut, convolver, tone, air, dry, wet, output]) node.disconnect();
    },
  };
}

function createShimmer(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const convolver = ctx.createConvolver();
  convolver.normalize = true;
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  lowCut.frequency.value = 320;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  const shimmerGain = ctx.createGain();
  // Web Audio forbids cycles that contain no DelayNode; this guard delay keeps
  // the regenerated octave tail stable and prevents runaway feedback.
  const feedbackDelay = ctx.createDelay(1);
  feedbackDelay.delayTime.value = 0.16;
  let pitchNode: AudioWorkletNode | null = null;
  if (isWorkletReady(ctx)) {
    try {
      pitchNode = new AudioWorkletNode(ctx, 'nova-pitch-shift', { outputChannelCount: [2] });
      const semitones = pitchNode.parameters.get('semitones');
      if (semitones) semitones.value = 12;
      const blend = pitchNode.parameters.get('blend');
      if (blend) blend.value = 1;
    } catch {
      pitchNode = null;
    }
  }
  input.connect(convolver).connect(tone).connect(wet);
  if (pitchNode) {
    // Octave-up regeneration: the bright tail is fed back into the reverb tail.
    convolver.connect(pitchNode).connect(shimmerGain).connect(lowCut).connect(feedbackDelay).connect(convolver);
  } else {
    convolver.connect(shimmerGain).connect(lowCut).connect(feedbackDelay).connect(convolver);
  }
  let currentDecay = -1;
  return {
    input,
    output,
    update(params) {
      const decay = num(params, 'decay', 4.2);
      if (Math.abs(decay - currentDecay) > 0.05) {
        currentDecay = decay;
        convolver.buffer = makeImpulse(ctx, Math.max(1, Math.min(10, decay * 1.4)), 2.2, 5231);
      }
      const shimmer = Math.max(0, Math.min(0.7, num(params, 'shimmer', 0.35)));
      shimmerGain.gain.value = shimmer;
      tone.frequency.value = num(params, 'tone', 8800);
      applyMix(dry, wet, num(params, 'mix', 0.32));
    },
    dispose() {
      for (const node of [input, convolver, lowCut, tone, shimmerGain, feedbackDelay, dry, wet, output]) node.disconnect();
      pitchNode?.disconnect();
    },
  };
}

/* ----------------------------------------------- Distortion & saturation */

interface DriveFlavor {
  shape: CurveShape;
  defaultDrive: number;
  defaultTone: number;
  defaultBias?: number;
  highpass?: number;
  preType?: BiquadFilterType;
  preFreq?: number;
  preQ?: number;
  preGain?: number;
}

const DRIVE_FLAVORS: Partial<Record<PluginType, DriveFlavor>> = {
  deltaDriver: {
    shape: 'tanh', defaultDrive: 3.2, defaultTone: 7200,
    preType: 'peaking', preFreq: 760, preQ: 1, preGain: 5,
  },
  valveScreamer: {
    shape: 'asym', defaultDrive: 6, defaultTone: 6400, defaultBias: 0.09,
    preType: 'peaking', preFreq: 720, preQ: 1.2, preGain: 9,
  },
  distortionPlus: { shape: 'hard', defaultDrive: 9, defaultTone: 5200, highpass: 90 },
  buzzface: { shape: 'asym', defaultDrive: 13, defaultTone: 4200, defaultBias: 0.32, highpass: 120 },
  fuzzScreamer: {
    shape: 'asym', defaultDrive: 15, defaultTone: 5000, defaultBias: 0.2,
    preType: 'peaking', preFreq: 900, preQ: 1.1, preGain: 10,
  },
  houseOfMetal: { shape: 'hard', defaultDrive: 21, defaultTone: 6200, highpass: 150 },
  mousepro: {
    shape: 'asym', defaultDrive: 17, defaultTone: 3800, defaultBias: 0.36,
    preType: 'peaking', preFreq: 520, preQ: 0.9, preGain: -7,
  },
  puffPie: { shape: 'fold', defaultDrive: 11, defaultTone: 5000, highpass: 200 },
};

function createAnalogDrive(ctx: BaseAudioContext, type: PluginType): EffectInstance {
  const flavor = DRIVE_FLAVORS[type] ?? { shape: 'tanh', defaultDrive: 6, defaultTone: 6200 };
  const { input, output, dry, wet } = makeMixPair(ctx);
  const tight = ctx.createBiquadFilter();
  tight.type = 'highpass';
  tight.frequency.value = flavor.highpass ?? 20;
  const tightBypass = (flavor.highpass ?? 0) === 0;
  const pre = ctx.createBiquadFilter();
  pre.type = flavor.preType ?? 'peaking';
  pre.frequency.value = flavor.preFreq ?? 800;
  pre.Q.value = flavor.preQ ?? 1;
  pre.gain.value = flavor.preGain ?? 0;
  const shaper = ctx.createWaveShaper();
  shaper.oversample = '2x';
  const mid = ctx.createBiquadFilter();
  mid.type = 'peaking';
  mid.frequency.value = 900;
  mid.Q.value = 0.9;
  const presence = ctx.createBiquadFilter();
  presence.type = 'highshelf';
  presence.frequency.value = 4200;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  const level = ctx.createGain();
  if (!tightBypass) {
    input.connect(tight).connect(pre);
  } else {
    input.connect(pre);
  }
  pre.connect(shaper);
  shaper.connect(mid).connect(presence).connect(tone).connect(level).connect(wet);
  const state = { drive: -1, bias: -1 };
  return {
    input,
    output,
    update(params) {
      const drive = num(params, 'drive', flavor.defaultDrive);
      const bias = num(params, 'bias', flavor.defaultBias ?? 0);
      if (Math.abs(drive - state.drive) > 0.01 || Math.abs(bias - state.bias) > 0.01) {
        state.drive = drive;
        state.bias = bias;
        shaper.curve = makeCurve(flavor.shape, drive, bias);
      }
      mid.gain.value = num(params, 'mid', 0);
      presence.gain.value = num(params, 'presence', 0);
      if (!tightBypass) {
        tight.frequency.value = Math.max(30, Math.min(600, num(params, 'tight', flavor.highpass ?? 120)));
      }
      tone.frequency.value = Math.max(600, Math.min(16000, num(params, 'tone', flavor.defaultTone)));
      level.gain.value = dbToGain(num(params, 'level', 0));
      applyMix(dry, wet, num(params, 'mix', 1));
    },
    dispose() {
      for (const node of [input, tight, pre, shaper, mid, presence, tone, level, dry, wet, output]) {
        node.disconnect();
      }
    },
  };
}

function createTapeSim(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const preEmphasis = ctx.createBiquadFilter();
  preEmphasis.type = 'peaking';
  preEmphasis.frequency.value = 1800;
  preEmphasis.Q.value = 0.8;
  preEmphasis.gain.value = 3;
  const shaper = ctx.createWaveShaper();
  shaper.oversample = '2x';
  const delay = ctx.createDelay(0.05);
  delay.delayTime.value = 0.012;
  const wow = ctx.createOscillator();
  wow.type = 'sine';
  wow.frequency.value = 0.7;
  const wowDepth = ctx.createGain();
  wowDepth.gain.value = 0.0006;
  const flutter = ctx.createOscillator();
  flutter.type = 'triangle';
  flutter.frequency.value = 6.4;
  const flutterDepth = ctx.createGain();
  flutterDepth.gain.value = 0.00012;
  wow.connect(wowDepth).connect(delay.delayTime);
  flutter.connect(flutterDepth).connect(delay.delayTime);
  wow.start();
  flutter.start();
  const hfRoll = ctx.createBiquadFilter();
  hfRoll.type = 'lowpass';
  hfRoll.frequency.value = 11000;
  const hiss = ctx.createGain();
  const noise = ctx.createBufferSource();
  const noiseBuffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * 0.5)), ctx.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  let seed = 4211;
  for (let index = 0; index < noiseData.length; index += 1) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    noiseData[index] = ((seed / 0xffffffff) * 2 - 1) * 0.4;
  }
  noise.buffer = noiseBuffer;
  noise.loop = true;
  const hissTone = ctx.createBiquadFilter();
  hissTone.type = 'highpass';
  hissTone.frequency.value = 3000;
  noise.connect(hissTone).connect(hiss).connect(wet);
  try {
    noise.start();
  } catch {
    // Buffer sources cannot restart once stopped; ignore duplicate starts.
  }
  input.connect(preEmphasis).connect(shaper).connect(delay).connect(hfRoll).connect(wet);
  const state = { drive: -1 };
  return {
    input,
    output,
    update(params) {
      const drive = num(params, 'drive', 4);
      if (Math.abs(drive - state.drive) > 0.01) {
        state.drive = drive;
        shaper.curve = makeCurve('tanh', drive, 0);
      }
      hfRoll.frequency.value = Math.max(1800, Math.min(18000, num(params, 'tone', 11000)));
      wowDepth.gain.value = num(params, 'wow', 0.4) * 0.0014;
      flutterDepth.gain.value = num(params, 'flutter', 0.3) * 0.0004;
      hiss.gain.value = 0.006;
      applyMix(dry, wet, num(params, 'mix', 0.85));
    },
    dispose() {
      for (const oscillator of [wow, flutter]) {
        try {
          oscillator.stop();
        } catch {
          // Oscillator already stopped by the context.
        }
      }
      try {
        noise.stop();
      } catch {
        // Source already stopped by the context.
      }
      for (const node of [input, preEmphasis, shaper, delay, hfRoll, hissTone, hiss, wowDepth, flutterDepth, dry, wet, output]) {
        node.disconnect();
      }
    },
  };
}

/* ------------------------------------------------------------- Modulation */

function createAllpassStage(ctx: BaseAudioContext, sequence: number): BiquadFilterNode {
  const stage = ctx.createBiquadFilter();
  stage.type = 'allpass';
  stage.frequency.value = 300 + sequence * 260;
  stage.Q.value = 0.7;
  return stage;
}

function createPhaser(ctx: BaseAudioContext, type: PluginType): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const stages = [0, 1, 2, 3, 4, 5].map((sequence) => createAllpassStage(ctx, sequence));
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  const depth = ctx.createGain();
  lfo.connect(depth);
  for (const stage of stages) {
    depth.connect(stage.frequency);
  }
  const feedback = ctx.createGain();
  // A DelayNode is mandatory inside a feedback cycle, otherwise the graph is
  // rejected and the effect silences the channel.
  const loopDelay = ctx.createDelay(0.05);
  loopDelay.delayTime.value = 0.0006;
  let current: AudioNode = input;
  for (const stage of stages) {
    current.connect(stage);
    current = stage;
  }
  current.connect(feedback).connect(loopDelay).connect(stages[0]);
  current.connect(wet);
  lfo.start();
  return {
    input,
    output,
    update(params) {
      const rate = Math.max(0.02, Math.min(8, num(params, 'rate', type === 'vibeToo' ? 1.6 : 0.35)));
      lfo.frequency.value = rate;
      const depthAmount = num(params, 'depth', 0.5);
      const base = type === 'vibeToo' ? 420 : 320;
      depth.gain.value = 40 + depthAmount * (type === 'vibeToo' ? 900 : 1500);
      stages.forEach((stage, index) => {
        stage.frequency.value = base * (1 + index * 0.55);
      });
      feedback.gain.value = Math.max(-0.7, Math.min(0.7, num(params, 'feedback', type === 'vibeToo' ? 0 : 0.35)));
      applyMix(dry, wet, num(params, 'mix', 0.5));
    },
    dispose() {
      try {
        lfo.stop();
      } catch {
        // Oscillator already stopped by the context.
      }
      for (const node of [input, depth, feedback, loopDelay, dry, wet, output, ...stages]) node.disconnect();
    },
  };
}

function createFlanger(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);
  const delayLeft = ctx.createDelay(0.05);
  const delayRight = ctx.createDelay(0.05);
  const feedback = ctx.createGain();
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  const depthLeft = ctx.createGain();
  const depthRight = ctx.createGain();
  const invert = ctx.createGain();
  invert.gain.value = -1;
  lfo.connect(depthLeft).connect(delayLeft.delayTime);
  lfo.connect(invert).connect(depthRight).connect(delayRight.delayTime);
  input.connect(splitter);
  splitter.connect(delayLeft, 0);
  splitter.connect(delayRight, 1);
  delayLeft.connect(merger, 0, 0);
  delayRight.connect(merger, 0, 1);
  merger.connect(feedback);
  feedback.connect(delayLeft);
  feedback.connect(delayRight);
  merger.connect(wet);
  lfo.start();
  return {
    input,
    output,
    update(params) {
      lfo.frequency.value = Math.max(0.02, Math.min(6, num(params, 'rate', 0.28)));
      const depthAmount = Math.max(0, Math.min(1, num(params, 'depth', 0.6)));
      const sweep = 0.0006 + depthAmount * 0.0032;
      delayLeft.delayTime.value = 0.0035;
      delayRight.delayTime.value = 0.0035;
      depthLeft.gain.value = sweep;
      depthRight.gain.value = sweep;
      feedback.gain.value = Math.max(-0.85, Math.min(0.85, num(params, 'feedback', 0.42)));
      applyMix(dry, wet, num(params, 'mix', 0.5));
    },
    dispose() {
      try {
        lfo.stop();
      } catch {
        // Oscillator already stopped by the context.
      }
      for (const node of [input, splitter, merger, delayLeft, delayRight, feedback, depthLeft, depthRight, invert, dry, wet, output]) {
        node.disconnect();
      }
    },
  };
}

function createTremolo(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);
  const left = ctx.createGain();
  const right = ctx.createGain();
  const lfo = ctx.createOscillator();
  const shape = ctx.createGain();
  const invert = ctx.createGain();
  invert.gain.value = -1;
  lfo.connect(shape);
  shape.connect(left.gain);
  shape.connect(invert).connect(right.gain);
  input.connect(splitter);
  splitter.connect(left, 0);
  splitter.connect(right, 1);
  left.connect(merger, 0, 0);
  right.connect(merger, 0, 1);
  merger.connect(wet);
  lfo.start();
  return {
    input,
    output,
    update(params) {
      lfo.frequency.value = Math.max(0.05, Math.min(20, num(params, 'rate', 5)));
      const depth = Math.max(0, Math.min(1, num(params, 'depth', 0.7)));
      const stereo = Math.max(0, Math.min(1, num(params, 'stereo', 0.8)));
      const mode = Math.round(num(params, 'shape', 0));
      lfo.type = mode === 1 ? 'triangle' : mode === 2 ? 'square' : 'sine';
      const amount = depth * 0.5;
      left.gain.value = 1 - amount;
      right.gain.value = 1 - amount * stereo;
      shape.gain.value = amount;
      invert.gain.value = -stereo;
    },
    dispose() {
      try {
        lfo.stop();
      } catch {
        // Oscillator already stopped by the context.
      }
      for (const node of [input, splitter, merger, left, right, lfo, shape, invert, dry, wet, output]) node.disconnect();
    },
  };
}

function createAutoPan(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const splitter = ctx.createChannelSplitter(2);
  const merger = ctx.createChannelMerger(2);
  const left = ctx.createGain();
  const right = ctx.createGain();
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  const depth = ctx.createGain();
  const invert = ctx.createGain();
  invert.gain.value = -1;
  lfo.connect(depth);
  depth.connect(left.gain);
  depth.connect(invert).connect(right.gain);
  input.connect(splitter);
  splitter.connect(left, 0);
  splitter.connect(right, 1);
  left.connect(merger, 0, 0);
  right.connect(merger, 0, 1);
  merger.connect(wet);
  lfo.start();
  return {
    input,
    output,
    update(params) {
      lfo.frequency.value = Math.max(0.02, Math.min(10, num(params, 'rate', 0.8)));
      const amount = Math.max(0, Math.min(1, num(params, 'depth', 0.85))) * 0.5;
      left.gain.value = 1 - amount;
      right.gain.value = 1 - amount;
      depth.gain.value = amount;
      invert.gain.value = -1;
      applyMix(dry, wet, num(params, 'mix', 1));
    },
    dispose() {
      try {
        lfo.stop();
      } catch {
        // Oscillator already stopped by the context.
      }
      for (const node of [input, splitter, merger, left, right, lfo, depth, invert, dry, wet, output]) node.disconnect();
    },
  };
}

function createAutoWah(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  let worklet: AudioWorkletNode | null = null;
  if (isWorkletReady(ctx)) {
    try {
      worklet = new AudioWorkletNode(ctx, 'nova-autowah', { outputChannelCount: [2] });
    } catch {
      worklet = null;
    }
  }
  const lfo = ctx.createOscillator();
  lfo.type = 'sine';
  lfo.frequency.value = 1.1;
  const lfoDepth = ctx.createGain();
  const fallbackBand = ctx.createBiquadFilter();
  fallbackBand.type = 'bandpass';
  fallbackBand.Q.value = 4;
  fallbackBand.frequency.value = 900;
  if (worklet) {
    input.connect(worklet).connect(wet);
  } else {
    lfo.connect(lfoDepth).connect(fallbackBand.frequency);
    input.connect(fallbackBand).connect(wet);
  }
  lfo.start();
  return {
    input,
    output,
    update(params) {
      const sensitivity = Math.max(0.1, Math.min(12, num(params, 'sensitivity', 2.5)));
      const low = Math.max(80, Math.min(2500, num(params, 'low', 320)));
      const high = Math.max(low + 100, Math.min(8000, num(params, 'high', 2600)));
      const resonance = Math.max(0.5, Math.min(20, num(params, 'resonance', 5)));
      const drive = Math.max(0.2, Math.min(20, num(params, 'drive', 1.6)));
      const tone = Math.max(800, Math.min(16000, num(params, 'tone', 8000)));
      if (worklet) {
        const set = (name: string, value: number) => {
          const parameter = worklet?.parameters.get(name);
          if (parameter) parameter.value = value;
        };
        set('sensitivity', sensitivity);
        set('low', low);
        set('high', high);
        set('resonance', resonance);
        set('drive', drive);
        set('tone', tone);
      } else {
        lfoDepth.gain.value = Math.max(0, (high - low) * 0.35);
        fallbackBand.frequency.value = (low + high) / 2;
        fallbackBand.Q.value = resonance;
      }
      applyMix(dry, wet, num(params, 'mix', 0.9));
    },
    dispose() {
      try {
        lfo.stop();
      } catch {
        // Oscillator already stopped by the context.
      }
      worklet?.disconnect();
      for (const node of [input, lfo, lfoDepth, fallbackBand, dry, wet, output]) node.disconnect();
    },
  };
}

function createGater(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const gate = ctx.createGain();
  const lfo = ctx.createOscillator();
  const depth = ctx.createGain();
  const smoothing = ctx.createBiquadFilter();
  smoothing.type = 'lowpass';
  smoothing.frequency.value = 90;
  lfo.connect(depth).connect(smoothing).connect(gate.gain);
  input.connect(gate).connect(wet);
  lfo.start();
  return {
    input,
    output,
    update(params) {
      lfo.frequency.value = Math.max(0.2, Math.min(24, num(params, 'rate', 8)));
      const mode = Math.round(num(params, 'shape', 0));
      lfo.type = mode === 1 ? 'triangle' : mode === 2 ? 'sawtooth' : 'square';
      const amount = Math.max(0, Math.min(1, num(params, 'depth', 0.9)));
      gate.gain.value = 1 - amount * 0.5;
      depth.gain.value = amount * 0.5;
      smoothing.frequency.value = 40 + (1 - amount) * 400;
      applyMix(dry, wet, num(params, 'mix', 1));
    },
    dispose() {
      try {
        lfo.stop();
      } catch {
        // Oscillator already stopped by the context.
      }
      for (const node of [input, gate, lfo, depth, smoothing, dry, wet, output]) node.disconnect();
    },
  };
}

/* ------------------------------------------------------------------ Vocal */

function createHarmonizer(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  let worklet: AudioWorkletNode | null = null;
  if (isWorkletReady(ctx)) {
    try {
      worklet = new AudioWorkletNode(ctx, 'nova-pitch-shift', { outputChannelCount: [2] });
    } catch {
      worklet = null;
    }
  }
  const sub = ctx.createGain();
  if (worklet) {
    input.connect(worklet).connect(tone).connect(wet);
  } else {
    const doubling = ctx.createDelay(0.06);
    doubling.delayTime.value = 0.021;
    input.connect(doubling).connect(tone).connect(sub).connect(wet);
  }
  return {
    input,
    output,
    update(params) {
      const interval = Math.max(-12, Math.min(12, num(params, 'interval', 4)));
      if (worklet) {
        const semitones = worklet.parameters.get('semitones');
        if (semitones) semitones.value = interval;
      } else {
        sub.gain.value = 0.7;
      }
      tone.frequency.value = Math.max(1200, Math.min(16000, num(params, 'tone', 9500)));
      applyMix(dry, wet, num(params, 'mix', 0.4));
    },
    dispose() {
      worklet?.disconnect();
      for (const node of [input, tone, sub, dry, wet, output]) node.disconnect();
    },
  };
}

function createVoiceCleaner(ctx: BaseAudioContext): EffectInstance {
  const { input, output, dry, wet } = makeMixPair(ctx);
  const lowCut = ctx.createBiquadFilter();
  lowCut.type = 'highpass';
  const hiss = ctx.createBiquadFilter();
  hiss.type = 'highshelf';
  hiss.frequency.value = 7200;
  const harsh = ctx.createBiquadFilter();
  harsh.type = 'peaking';
  harsh.frequency.value = 3300;
  harsh.Q.value = 1.1;
  const compressor = ctx.createDynamicsCompressor();
  const makeup = ctx.createGain();
  const air = ctx.createBiquadFilter();
  air.type = 'highshelf';
  air.frequency.value = 9500;
  input.connect(lowCut).connect(harsh).connect(hiss).connect(compressor).connect(makeup).connect(air).connect(wet);
  return {
    input,
    output,
    update(params) {
      lowCut.frequency.value = Math.max(20, Math.min(400, num(params, 'hpf', 110)));
      const reduce = Math.max(0, Math.min(1, num(params, 'reduce', 0.5)));
      harsh.gain.value = -2 - reduce * 10;
      hiss.gain.value = -1 - reduce * 5;
      compressor.threshold.value = -26 - (1 - reduce) * 6;
      compressor.ratio.value = 2.5;
      compressor.attack.value = 0.01;
      compressor.release.value = 0.18;
      compressor.knee.value = 12;
      makeup.gain.value = dbToGain(num(params, 'compress', 2) + reduce * 2);
      air.gain.value = num(params, 'air', 2.5);
      applyMix(dry, wet, num(params, 'mix', 1));
    },
    dispose() {
      for (const node of [input, lowCut, harsh, hiss, compressor, makeup, air, dry, wet, output]) node.disconnect();
    },
  };
}

export function createExtraEffect(ctx: BaseAudioContext, type: PluginType): EffectInstance | null {
  switch (type) {
    case 'digiComp':
      return createDigitalComp(ctx);
    case 'fbkComp':
      return createFeedComp(ctx);
    case 'gtrSqueeze':
      return createGtrSqueeze(ctx);
    case 'multiBandComp':
      return createMultiBandComp(ctx);
    case 'shaper':
      return createShaper(ctx);
    case 'dDelay':
      return createDigitalDelay(ctx);
    case 'filterEcho':
      return createFilterEcho(ctx);
    case 'vocalVerb':
      return createVocalVerb(ctx);
    case 'shimmer':
      return createShimmer(ctx);
    case 'tapeSim':
      return createTapeSim(ctx);
    case 'phaser':
    case 'vibeToo':
      return createPhaser(ctx, type);
    case 'flanger':
      return createFlanger(ctx);
    case 'tremolo':
      return createTremolo(ctx);
    case 'autoPan':
      return createAutoPan(ctx);
    case 'ottawa':
      return createAutoWah(ctx);
    case 'gater':
      return createGater(ctx);
    case 'harmonizer':
      return createHarmonizer(ctx);
    case 'voiceCleaner':
      return createVoiceCleaner(ctx);
    default:
      return DRIVE_FLAVORS[type] ? createAnalogDrive(ctx, type) : null;
  }
}
