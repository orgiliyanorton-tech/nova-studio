const WORKLET_SOURCE = `
class NovaAutotuneProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'key', defaultValue: 0, minValue: 0, maxValue: 11, automationRate: 'k-rate' },
      { name: 'scale', defaultValue: 0, minValue: 0, maxValue: 6, automationRate: 'k-rate' },
      { name: 'strength', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'retune', defaultValue: 20, minValue: 0, maxValue: 200, automationRate: 'k-rate' },
      { name: 'humanize', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'stability', defaultValue: 10, minValue: 0, maxValue: 50, automationRate: 'k-rate' },
      { name: 'sensitivity', defaultValue: 0.5, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'formant', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate' },
      { name: 'transpose', defaultValue: 0, minValue: -12, maxValue: 12, automationRate: 'k-rate' },
      { name: 'mix', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.decimation = Math.max(1, Math.floor(sampleRate / 22050));
    this.analysisRate = sampleRate / this.decimation;
    this.minLag = Math.max(2, Math.floor(this.analysisRate / 1000));
    this.maxLag = Math.floor(this.analysisRate / 80);
    this.detectWindow = Math.max(1300, this.maxLag * 2 + 64);
    this.bufSize = 1;
    while (this.bufSize < Math.max(this.detectWindow * this.decimation + 128, sampleRate * 0.05)) this.bufSize *= 2;
    this.buffers = [new Float32Array(this.bufSize), new Float32Array(this.bufSize)];
    this.residuals = [new Float32Array(this.bufSize), new Float32Array(this.bufSize)];
    this.lpcOrder = Math.max(12, Math.min(48, Math.round(sampleRate / 1200)));
    this.lpcWindow = Math.round(sampleRate * 0.025);
    this.lpcCoefficients = new Float64Array(this.lpcOrder + 1);
    this.lpcTemp = new Float64Array(this.lpcOrder + 1);
    this.lpcCorrelation = new Float64Array(this.lpcOrder + 1);
    this.lpcSamples = new Float64Array(this.lpcWindow);
    this.synthesisHistory = [new Float64Array(this.lpcOrder), new Float64Array(this.lpcOrder)];
    this.formantMix = 0;
    this.formantActive = false;
    this.writePos = 0;
    this.ratio = 1;
    this.targetRatio = 1;
    this.sampleCount = 0;
    this.detectInterval = Math.round(sampleRate * 0.025);
    this.detectBuf = new Float32Array(this.detectWindow);
    this.diff = new Float32Array(this.maxLag + 1);
    this.cmnd = new Float32Array(this.maxLag + 1);
    this.phase = 0;
    this.lastNote = null;
    this.lastKeyScale = '';
    this.voicedMix = 0;
    this.voicedTarget = 0;
    this.delayMin = Math.floor(sampleRate * 0.004);
    this.delayRange = Math.floor(sampleRate * 0.032);
    this.scaleTable = [
      [0, 2, 3, 5, 7, 8, 10],
      [0, 2, 4, 5, 7, 9, 11],
      [0, 2, 3, 5, 7, 9, 10],
      [0, 1, 3, 5, 7, 8, 10],
      [0, 2, 4, 6, 7, 9, 11],
      [0, 2, 4, 5, 7, 9, 10],
      [0, 2, 4, 7, 9]
    ];
  }
  readFrac(buf, pos) {
    var p = pos % this.bufSize;
    if (p < 0) p += this.bufSize;
    var i0 = Math.floor(p);
    var frac = p - i0;
    var i1 = i0 + 1;
    if (i1 >= this.bufSize) i1 -= this.bufSize;
    return buf[i0] * (1 - frac) + buf[i1] * frac;
  }
  updateFormants(endPos) {
    var order = this.lpcOrder, size = this.lpcWindow;
    var leftEnergy = 0, rightEnergy = 0;
    for (var i = 0; i < size; i++) {
      var pos = (endPos - size + i + this.bufSize) % this.bufSize;
      leftEnergy += this.buffers[0][pos] * this.buffers[0][pos];
      rightEnergy += this.buffers[1][pos] * this.buffers[1][pos];
    }
    if (Math.max(leftEnergy, rightEnergy) < size * 0.000001) {
      this.lpcCoefficients.fill(0);
      return;
    }
    var source = this.buffers[rightEnergy > leftEnergy ? 1 : 0];
    for (var j = 0; j < size; j++) {
      var index = (endPos - size + j + this.bufSize) % this.bufSize;
      this.lpcSamples[j] = source[index] * (0.54 - 0.46 * Math.cos(2 * Math.PI * j / (size - 1)));
    }
    var corr = this.lpcCorrelation;
    for (var lag = 0; lag <= order; lag++) {
      var sum = 0;
      for (var n = lag; n < size; n++) sum += this.lpcSamples[n] * this.lpcSamples[n - lag];
      corr[lag] = sum;
    }
    var coefficients = this.lpcCoefficients, temp = this.lpcTemp;
    coefficients.fill(0);
    coefficients[0] = 1;
    var error = corr[0] * 1.001 + 1e-12;
    for (var k = 1; k <= order; k++) {
      var value = corr[k];
      for (var m = 1; m < k; m++) value += coefficients[m] * corr[k - m];
      var reflection = Math.max(-0.98, Math.min(0.98, -value / error));
      for (var t = 1; t < k; t++) temp[t] = coefficients[t] + reflection * coefficients[k - t];
      for (var u = 1; u < k; u++) coefficients[u] = temp[u];
      coefficients[k] = reflection;
      error = Math.max(1e-12, error * (1 - reflection * reflection));
    }
    for (var band = 1; band <= order; band++) coefficients[band] *= Math.pow(0.985, band);
  }
  snapToScale(midi, key, scaleIdx) {
    var scale = this.scaleTable[scaleIdx] || this.scaleTable[0];
    var rounded = Math.round(midi);
    var best = rounded, distance = Infinity;
    for (var cand = rounded - 4; cand <= rounded + 4; cand++) {
      var rel = ((cand - key) % 12 + 12) % 12;
      if (scale.indexOf(rel) !== -1 && Math.abs(cand - midi) < distance) {
        best = cand;
        distance = Math.abs(cand - midi);
      }
    }
    return best;
  }
  detectPitch(endPos, sensitivity) {
    var W = this.detectWindow;
    var buf = this.buffers[0], right = this.buffers[1];
    var i, idx, s;
    var rms = 0, rightRms = 0;
    for (i = 0; i < W; i++) {
      idx = ((endPos - (W - i) * this.decimation) % this.bufSize + this.bufSize) % this.bufSize;
      rms += buf[idx] * buf[idx];
      rightRms += right[idx] * right[idx];
    }
    if (rightRms > rms) { buf = right; rms = rightRms; }
    rms = Math.sqrt(rms / W);
    if (rms < 0.002 + (1 - sensitivity) * 0.012) return 0;
    for (i = 0; i < W; i++) {
      idx = (endPos - (W - i) * this.decimation) % this.bufSize;
      if (idx < 0) idx += this.bufSize;
      s = buf[idx];
      this.detectBuf[i] = s;
    }
    var minLag = this.minLag;
    var maxLag = this.maxLag;
    var Iw = W - maxLag;
    if (Iw < 32) return 0;
    var d = this.diff;
    var cm = this.cmnd;
    var tau, j;
    d[0] = 0;
    for (tau = 1; tau <= maxLag; tau++) {
      var sum = 0;
      for (j = 0; j < Iw; j++) {
        var diff = this.detectBuf[j] - this.detectBuf[j + tau];
        sum += diff * diff;
      }
      d[tau] = sum;
    }
    var running = 0;
    cm[0] = 1;
    for (tau = 1; tau <= maxLag; tau++) {
      running += d[tau];
      cm[tau] = running > 1e-9 ? (d[tau] * tau / running) : 1;
    }
    var threshold = 0.15;
    var tauEst = -1;
    for (tau = minLag; tau <= maxLag; tau++) {
      if (cm[tau] < threshold) {
        while (tau + 1 <= maxLag && cm[tau + 1] < cm[tau]) tau++;
        tauEst = tau;
        break;
      }
    }
    if (tauEst === -1) {
      var minVal = 1;
      var minTau = -1;
      for (tau = minLag; tau <= maxLag; tau++) {
        if (cm[tau] < minVal) { minVal = cm[tau]; minTau = tau; }
      }
      if (minTau === -1 || minVal > 0.18 + sensitivity * 0.17) return 0;
      tauEst = minTau;
    }
    var betterTau = tauEst;
    if (tauEst > minLag && tauEst < maxLag) {
      var s0 = cm[tauEst - 1], s1 = cm[tauEst], s2 = cm[tauEst + 1];
      var denom = s0 - 2 * s1 + s2;
      if (Math.abs(denom) > 1e-9) {
        betterTau = tauEst + 0.5 * (s0 - s2) / denom;
      }
    }
    if (betterTau <= 0) return 0;
    var f0 = this.analysisRate / betterTau;
    if (f0 < 60 || f0 > 1200) return 0;
    return f0;
  }
  process(inputs, outputs, parameters) {
    var input = inputs[0];
    var output = outputs[0];
    if (!input || input.length === 0) {
      for (var c0 = 0; c0 < output.length; c0++) output[c0].fill(0);
      return true;
    }
    var outLen = output[0].length;
    var key = parameters.key[0];
    var scaleIdx = parameters.scale[0];
    var strength = parameters.strength[0];
    var retune = parameters.retune[0];
    var humanize = parameters.humanize[0];
    var stability = parameters.stability[0] / 100;
    var sensitivity = parameters.sensitivity[0];
    var formant = parameters.formant[0];
    var transpose = parameters.transpose[0];
    var mix = parameters.mix[0];
    var c, i;
    for (c = 0; c < this.buffers.length; c++) {
      var src = input[Math.min(c, input.length - 1)];
      var b = this.buffers[c];
      for (i = 0; i < outLen; i++) {
        b[(this.writePos + i) % this.bufSize] = src[i];
      }
    }
    this.sampleCount += outLen;
    if (this.sampleCount >= this.detectInterval) {
      this.sampleCount = 0;
      var keyScale = key + ':' + scaleIdx;
      if (keyScale !== this.lastKeyScale) { this.lastNote = null; this.lastKeyScale = keyScale; }
      var f0 = this.detectPitch(this.writePos + outLen, sensitivity);
      if (formant > 0 || this.formantMix > 0.001) this.updateFormants(this.writePos + outLen);
      if (f0 > 0) {
        var midi = 69 + 12 * Math.log2(f0 / 440);
        var note = this.snapToScale(midi, key, scaleIdx);
        if (this.lastNote !== null && note !== this.lastNote && Math.abs(midi - this.lastNote) <= Math.abs(midi - note) + stability) note = this.lastNote;
        this.lastNote = note;
        var target = note + transpose;
        var error = target - midi;
        var naturalError = Math.sign(error) * Math.max(0, Math.abs(error) - humanize * 0.3);
        var corr = midi + naturalError * strength;
        var r = Math.pow(2, (corr - midi) / 12);
        if (r < 0.5) r = 0.5;
        if (r > 2) r = 2;
        this.targetRatio = r;
        this.voicedTarget = 1;
      } else {
        this.targetRatio = 1;
        this.voicedTarget = 0;
        this.lastNote = null;
      }
    }
    var blockDur = outLen / sampleRate;
    if (retune <= 1) {
      this.ratio = this.targetRatio;
    } else {
      var alpha = 1 - Math.exp(-blockDur / (retune / 1000));
      this.ratio += (this.targetRatio - this.ratio) * alpha;
    }
    var ratio = this.ratio;
    var phaseInc = (1 - ratio) / this.delayRange;
    var delayMin = this.delayMin;
    var delayRange = this.delayRange;
    var dryDelay = delayMin + delayRange * 0.5;
    var voicedAlpha = 1 - Math.exp(-1 / (sampleRate * 0.01));
    var formantAlpha = 1 - Math.exp(-1 / (sampleRate * 0.03));
    var useFormants = formant > 0.0001 || this.formantMix > 0.0001;
    if (useFormants && !this.formantActive) {
      this.residuals[0].fill(0);
      this.residuals[1].fill(0);
    }
    if (!useFormants && this.formantActive) {
      this.synthesisHistory[0].fill(0);
      this.synthesisHistory[1].fill(0);
    }
    this.formantActive = useFormants;
    for (i = 0; i < outLen; i++) {
      this.voicedMix += (this.voicedTarget - this.voicedMix) * voicedAlpha;
      this.formantMix += (formant - this.formantMix) * formantAlpha;
      this.phase += phaseInc;
      this.phase -= Math.floor(this.phase);
      var p1 = this.phase;
      var p2 = p1 + 0.5;
      if (p2 >= 1) p2 -= 1;
      var w1 = 0.5 - 0.5 * Math.cos(6.283185307179586 * p1);
      var w2 = 0.5 - 0.5 * Math.cos(6.283185307179586 * p2);
      var d1 = delayMin + p1 * delayRange;
      var d2 = delayMin + p2 * delayRange;
      var wp = this.writePos + i;
      for (c = 0; c < output.length; c++) {
        var bc = this.buffers[Math.min(c, this.buffers.length - 1)];
        var s1 = this.readFrac(bc, wp - d1);
        var s2 = this.readFrac(bc, wp - d2);
        var shifted = w1 * s1 + w2 * s2;
        if (useFormants) {
          var residual = this.residuals[Math.min(c, this.residuals.length - 1)];
          var ringPos = (this.writePos + i) % this.bufSize;
          var excitation = bc[ringPos];
          for (var lpc = 1; lpc <= this.lpcOrder; lpc++) {
            excitation += this.lpcCoefficients[lpc] * bc[(ringPos - lpc + this.bufSize) % this.bufSize];
          }
          residual[ringPos] = excitation;
          var excitationShifted = w1 * this.readFrac(residual, wp - d1) + w2 * this.readFrac(residual, wp - d2);
          var history = this.synthesisHistory[Math.min(c, this.synthesisHistory.length - 1)];
          var preserved = excitationShifted;
          for (var coeff = 1; coeff <= this.lpcOrder; coeff++) preserved -= this.lpcCoefficients[coeff] * history[coeff - 1];
          if (!Number.isFinite(preserved) || Math.abs(preserved) > 8) {
            history.fill(0);
            preserved = shifted;
          }
          for (var h = this.lpcOrder - 1; h > 0; h--) history[h] = history[h - 1];
          history[0] = preserved;
          shifted += (preserved - shifted) * this.formantMix;
        }
        var dry = this.readFrac(bc, wp - dryDelay);
        var effectiveMix = mix * this.voicedMix;
        output[c][i] = shifted * effectiveMix + dry * (1 - effectiveMix);
      }
    }
    this.writePos = (this.writePos + outLen) % this.bufSize;
    return true;
  }
}
registerProcessor('nova-autotune', NovaAutotuneProcessor);

class NovaGateProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'threshold', defaultValue: -48, minValue: -80, maxValue: -10, automationRate: 'k-rate' },
      { name: 'range', defaultValue: 30, minValue: 0, maxValue: 80, automationRate: 'k-rate' },
      { name: 'attack', defaultValue: 0.005, minValue: 0.001, maxValue: 0.1, automationRate: 'k-rate' },
      { name: 'release', defaultValue: 0.2, minValue: 0.02, maxValue: 1, automationRate: 'k-rate' }
    ];
  }
  constructor() { super(); this.envelope = 0; this.gain = 1; }
  process(inputs, outputs, parameters) {
    var input = inputs[0], output = outputs[0];
    if (!input || !input.length) { for (var channel of output) channel.fill(0); return true; }
    var threshold = Math.pow(10, parameters.threshold[0] / 20);
    var minGain = Math.pow(10, -parameters.range[0] / 20);
    var attack = Math.exp(-1 / (sampleRate * parameters.attack[0]));
    var release = Math.exp(-1 / (sampleRate * parameters.release[0]));
    for (var i = 0; i < output[0].length; i++) {
      var peak = 0;
      for (var c = 0; c < input.length; c++) peak = Math.max(peak, Math.abs(input[c][i]));
      var envCoef = peak > this.envelope ? attack : release;
      this.envelope = envCoef * this.envelope + (1 - envCoef) * peak;
      var target = Math.max(minGain, Math.min(1, this.envelope / threshold));
      target = Math.max(minGain, target * target);
      var gainCoef = target > this.gain ? attack : release;
      this.gain = gainCoef * this.gain + (1 - gainCoef) * target;
      for (var out = 0; out < output.length; out++) output[out][i] = input[Math.min(out, input.length - 1)][i] * this.gain;
    }
    return true;
  }
}
registerProcessor('nova-gate', NovaGateProcessor);

class NovaDeesserProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'freq', defaultValue: 6000, minValue: 1000, maxValue: 12000, automationRate: 'k-rate' },
      { name: 'threshold', defaultValue: -24, minValue: -60, maxValue: 0, automationRate: 'k-rate' },
      { name: 'ratio', defaultValue: 6, minValue: 1, maxValue: 20, automationRate: 'k-rate' },
      { name: 'attack', defaultValue: 0.002, minValue: 0.0005, maxValue: 0.05, automationRate: 'k-rate' },
      { name: 'release', defaultValue: 0.06, minValue: 0.005, maxValue: 0.5, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.env = [0, 0];
    this.bp = [{ x1: 0, x2: 0, y1: 0, y2: 0 }, { x1: 0, x2: 0, y1: 0, y2: 0 }];
    this.lastFreq = -1;
    this.coef = { b0: 0, b1: 0, b2: 0, a1: 0, a2: 0 };
  }
  updateCoef(freq) {
    var w0 = 2 * Math.PI * freq / sampleRate;
    var cosw = Math.cos(w0);
    var sinw = Math.sin(w0);
    var alpha = sinw / (2 * 1.2);
    var a0 = 1 + alpha;
    this.coef = {
      b0: alpha / a0,
      b1: 0,
      b2: -alpha / a0,
      a1: (-2 * cosw) / a0,
      a2: (1 - alpha) / a0
    };
  }
  process(inputs, outputs, parameters) {
    var input = inputs[0];
    var output = outputs[0];
    if (!input || input.length === 0) {
      for (var c0 = 0; c0 < output.length; c0++) output[c0].fill(0);
      return true;
    }
    var freq = parameters.freq[0];
    if (Math.abs(freq - this.lastFreq) > 1) {
      this.updateCoef(freq);
      this.lastFreq = freq;
    }
    var thr = parameters.threshold[0];
    var ratio = parameters.ratio[0];
    var att = parameters.attack[0];
    var rel = parameters.release[0];
    var aCoef = Math.exp(-1 / (sampleRate * Math.max(0.0005, att)));
    var rCoef = Math.exp(-1 / (sampleRate * Math.max(0.005, rel)));
    var coef = this.coef;
    var invRatio = 1 - 1 / Math.max(1, ratio);
    for (var ch = 0; ch < output.length; ch++) {
      var src = input[Math.min(ch, input.length - 1)];
      var dst = output[ch];
      var st = this.bp[Math.min(ch, 1)];
      var env = this.env[Math.min(ch, 1)];
      for (var i = 0; i < dst.length; i++) {
        var x = src[i];
        var y = coef.b0 * x + coef.b1 * st.x1 + coef.b2 * st.x2 - coef.a1 * st.y1 - coef.a2 * st.y2;
        st.x2 = st.x1; st.x1 = x; st.y2 = st.y1; st.y1 = y;
        var absY = y < 0 ? -y : y;
        env = absY > env ? (aCoef * env + (1 - aCoef) * absY) : (rCoef * env + (1 - rCoef) * absY);
        var levelDb = 20 * Math.log10(env + 1e-9);
        var gain = 1;
        if (levelDb > thr) {
          var redDb = (levelDb - thr) * invRatio;
          gain = Math.pow(10, -redDb / 20);
        }
        dst[i] = x * gain;
      }
      this.env[Math.min(ch, 1)] = env;
    }
    return true;
  }
}
registerProcessor('nova-deesser', NovaDeesserProcessor);

// Render the previous quantum while inspecting the next one. Both channels
// share the same envelope so peaks cannot shift the stereo image.
class NovaPeakLimiter extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      {name: 'ceiling', defaultValue: -0.8, minValue: -6, maxValue: 0, automationRate: 'k-rate'},
      {name: 'release', defaultValue: 0.12, minValue: 0.02, maxValue: 0.5, automationRate: 'k-rate'}
    ];
  }
  constructor() {
    super();
    this.gain = 1;
    this.peak = 0;
    this.left = new Float32Array(128);
    this.right = new Float32Array(128);
  }
  process(inputs, outputs, params) {
    const [l, r = l] = inputs[0];
    const [outL, outR] = outputs[0];
    const n = outL.length;
    if (this.left.length !== n) {
      this.left = new Float32Array(n);
      this.right = new Float32Array(n);
    }
    let peak = 0;
    if (l) {
      for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    }
    const ceiling = Math.pow(10, params.ceiling[0] / 20);
    const currentLimit = ceiling / Math.max(ceiling, this.peak);
    const start = Math.min(currentLimit, this.gain);
    const recovery = 1 - (1 - start) * Math.exp(-n / (params.release[0] * sampleRate));
    const end = Math.min(recovery, currentLimit, ceiling / Math.max(ceiling, peak));
    for (let i = 0; i < n; i++) {
      const gain = start + (end - start) * (i + 1) / n;
      outL[i] = this.left[i] * gain;
      outR[i] = this.right[i] * gain;
      this.left[i] = l ? l[i] : 0;
      this.right[i] = r ? r[i] : 0;
    }
    this.gain = end;
    this.peak = peak;
    return true;
  }
}
registerProcessor('nova-peak-limiter', NovaPeakLimiter);

// Bit Bandit: sample-and-hold rate reduction followed by bit-depth quantization.
class NovaBitcrusherProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'bits', defaultValue: 9, minValue: 2, maxValue: 16, automationRate: 'k-rate' },
      { name: 'rate', defaultValue: 12000, minValue: 200, maxValue: 48000, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.phase = 0;
    this.held = [0, 0];
  }
  process(inputs, outputs, parameters) {
    var input = inputs[0], output = outputs[0];
    if (!input || !input.length) {
      for (var c = 0; c < output.length; c++) output[c].fill(0);
      return true;
    }
    var bits = Math.max(2, Math.min(16, Math.round(parameters.bits[0])));
    var levels = Math.pow(2, bits - 1);
    var rate = Math.max(200, Math.min(sampleRate, parameters.rate[0]));
    var step = rate / sampleRate;
    var n = output[0].length;
    var phase = this.phase;
    for (var ch = 0; ch < output.length; ch++) {
      var slot = Math.min(ch, 1);
      var src = input[Math.min(ch, input.length - 1)];
      var dst = output[ch];
      var held = this.held[slot];
      var p = phase;
      for (var i = 0; i < n; i++) {
        p += step;
        if (p >= 1) {
          p -= Math.floor(p);
          var s = src[i];
          if (s > 1) s = 1; else if (s < -1) s = -1;
          held = Math.round(s * levels) / levels;
        }
        dst[i] = held;
      }
      this.held[slot] = held;
    }
    this.phase = phase + n * step;
    this.phase -= Math.floor(this.phase);
    return true;
  }
}
registerProcessor('nova-bitcrusher', NovaBitcrusherProcessor);

// Nova Pitch Shift: two crossfaded granular taps produce a clean chromatic
// pitch shift. Used by the AutoPitch harmonizer and the Shimmer reverb.
class NovaPitchShiftProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'semitones', defaultValue: 0, minValue: -12, maxValue: 12, automationRate: 'k-rate' },
      { name: 'blend', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.size = 8192;
    this.mask = this.size - 1;
    this.bufL = new Float32Array(this.size);
    this.bufR = new Float32Array(this.size);
    this.grain = 1536;
    this.write = 0;
    this.phase = 0;
  }
  read(buffer, position) {
    var base = Math.floor(position);
    var frac = position - base;
    var i0 = ((base % this.size) + this.size) % this.size;
    var i1 = (i0 + 1) % this.size;
    return buffer[i0] * (1 - frac) + buffer[i1] * frac;
  }
  process(inputs, outputs, parameters) {
    var output = outputs[0];
    if (!output || !output.length) return true;
    var input = inputs[0];
    var n = output[0].length;
    var ratio = Math.pow(2, parameters.semitones[0] / 12);
    var blend = parameters.blend[0];
    var stepPhase = (ratio - 1) / this.grain;
    var win = this.grain;
    var hasInput = input && input.length;
    var dryL = hasInput ? input[0] : null;
    var dryR = hasInput ? (input[1] || input[0]) : null;
    var outL = output[0];
    var outR = output[1] || output[0];
    for (var i = 0; i < n; i++) {
      var inL = dryL ? dryL[i] : 0;
      var inR = dryR ? dryR[i] : inL;
      var w = this.write & this.mask;
      this.bufL[w] = inL;
      this.bufR[w] = inR;
      var pa = this.phase;
      var pb = pa + 0.5;
      if (pb >= 1) pb -= 1;
      var ga = 0.5 - 0.5 * Math.cos(6.283185307179586 * pa);
      var gb = 0.5 - 0.5 * Math.cos(6.283185307179586 * pb);
      var posA = this.write - win * (1 - pa);
      var posB = this.write - win * (1 - pb);
      var wetL = this.read(this.bufL, posA) * ga + this.read(this.bufL, posB) * gb;
      var wetR = this.read(this.bufR, posA) * ga + this.read(this.bufR, posB) * gb;
      outL[i] = wetL * blend + inL * (1 - blend);
      if (outR !== outL) outR[i] = wetR * blend + inR * (1 - blend);
      this.write += 1;
      this.phase += stepPhase;
      if (this.phase >= 1) this.phase -= 1;
      else if (this.phase < 0) this.phase += 1;
    }
    return true;
  }
}
registerProcessor('nova-pitch-shift', NovaPitchShiftProcessor);

// Nova Auto Wah (Ottawa): envelope-following resonant filter. A state variable
// filter sweeps between the low/high bounds based on input level, then adds
// analogue-style drive and a tone low-pass.
class NovaAutoWahProcessor extends AudioWorkletProcessor {
  static get parameterDescriptors() {
    return [
      { name: 'sensitivity', defaultValue: 2.5, minValue: 0.1, maxValue: 12, automationRate: 'k-rate' },
      { name: 'low', defaultValue: 320, minValue: 80, maxValue: 2500, automationRate: 'k-rate' },
      { name: 'high', defaultValue: 2600, minValue: 180, maxValue: 8000, automationRate: 'k-rate' },
      { name: 'resonance', defaultValue: 5, minValue: 0.5, maxValue: 20, automationRate: 'k-rate' },
      { name: 'drive', defaultValue: 1.6, minValue: 0.2, maxValue: 20, automationRate: 'k-rate' },
      { name: 'tone', defaultValue: 8000, minValue: 800, maxValue: 16000, automationRate: 'k-rate' }
    ];
  }
  constructor() {
    super();
    this.env = 0;
    this.fc = 0;
    this.toneL = 0;
    this.toneR = 0;
    this.lowL = 0;
    this.bandL = 0;
    this.lowR = 0;
    this.bandR = 0;
  }
  process(inputs, outputs, parameters) {
    var output = outputs[0];
    if (!output || !output.length) return true;
    var input = inputs[0];
    var n = output[0].length;
    var sens = parameters.sensitivity[0];
    var low = parameters.low[0];
    var high = Math.max(low + 100, parameters.high[0]);
    var q = 1 / Math.max(0.3, parameters.resonance[0]);
    var drive = parameters.drive[0];
    var toneCoef = 1 - Math.exp(-6.283185307179586 * parameters.tone[0] / sampleRate);
    var attack = 1 - Math.exp(-1 / (0.004 * sampleRate));
    var release = 1 - Math.exp(-1 / (0.09 * sampleRate));
    var driveNorm = Math.tanh(drive);
    var hasInput = input && input.length;
    var inL = hasInput ? input[0] : null;
    var inR = hasInput ? (input[1] || input[0]) : null;
    var outL = output[0];
    var outR = output[1] || output[0];
    for (var i = 0; i < n; i++) {
      var xL = inL ? inL[i] : 0;
      var xR = inR ? inR[i] : xL;
      var level = Math.max(Math.abs(xL), Math.abs(xR));
      this.env += (level - this.env) * (level > this.env ? attack : release);
      var target = low + (high - low) * Math.min(1, this.env * sens);
      this.fc += (target - this.fc) * 0.25;
      var f = Math.min(1, Math.max(0.001, 2 * Math.sin(3.141592653589793 * this.fc / sampleRate)));
      this.lowL += f * this.bandL;
      this.bandL += f * (xL - this.lowL - q * this.bandL);
      this.lowR += f * this.bandR;
      this.bandR += f * (xR - this.lowR - q * this.bandR);
      var yL = Math.tanh(this.bandL * drive) / driveNorm;
      var yR = Math.tanh(this.bandR * drive) / driveNorm;
      this.toneL += (yL - this.toneL) * toneCoef;
      this.toneR += (yR - this.toneR) * toneCoef;
      outL[i] = this.toneL;
      if (outR !== outL) outR[i] = this.toneR;
    }
    return true;
  }
}
registerProcessor('nova-autowah', NovaAutoWahProcessor);
`;

let workletUrl: string | null = null;
const loadedContexts = new WeakSet<BaseAudioContext>();
const loadingPromises = new WeakMap<BaseAudioContext, Promise<void>>();

function getWorkletUrl(): string {
  if (!workletUrl) {
    // Local HTML files have opaque origins; Chromium rejects blob:null worklet modules.
    workletUrl = location.protocol === 'file:'
      ? `data:text/javascript;charset=utf-8,${encodeURIComponent(WORKLET_SOURCE)}`
      : URL.createObjectURL(new Blob([WORKLET_SOURCE], { type: 'application/javascript' }));
  }
  return workletUrl;
}

export function isWorkletReady(ctx: BaseAudioContext): boolean {
  return loadedContexts.has(ctx);
}

export function ensureWorklet(ctx: BaseAudioContext): Promise<void> {
  if (loadedContexts.has(ctx)) {
    return Promise.resolve();
  }
  if (!ctx.audioWorklet) {
    return Promise.resolve();
  }
  const existing = loadingPromises.get(ctx);
  if (existing) {
    return existing;
  }
  const promise = ctx.audioWorklet
    .addModule(getWorkletUrl())
    .then(() => {
      loadedContexts.add(ctx);
    })
    .catch((error) => {
      console.error('Failed to load NOVA audio worklets', error);
    });
  loadingPromises.set(ctx, promise);
  return promise;
}
