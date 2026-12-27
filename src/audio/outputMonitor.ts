// Monitoring belongs to the live graph only. Neither A/B nor mono is printed to a bounce.
export class OutputMonitor {
  private dry: GainNode;
  private wet: GainNode;
  private output: GainNode;
  private split: ChannelSplitterNode;
  private taps: AnalyserNode[];
  private samples = new Float32Array(4096);

  constructor(ctx: AudioContext, input: GainNode, processed: AudioNode, trim: GainNode,
    analyser: AnalyserNode, before: boolean, mono: boolean) {
    this.dry = ctx.createGain();
    this.wet = ctx.createGain();
    this.dry.gain.value = Number(before);
    this.wet.gain.value = Number(!before);
    input.connect(this.dry).connect(trim);
    processed.connect(this.wet).connect(trim);
    this.output = ctx.createGain();
    this.output.channelCountMode = 'explicit';
    this.output.channelCount = mono ? 1 : 2;
    trim.connect(this.output).connect(analyser).connect(ctx.destination);
    // Explicit stereo also duplicates a mono signal into both meter channels.
    analyser.channelCountMode = 'explicit';
    analyser.channelCount = 2;
    this.split = ctx.createChannelSplitter(2);
    analyser.connect(this.split);
    this.taps = [0, 1].map(channel => {
      const tap = ctx.createAnalyser();
      tap.fftSize = this.samples.length;
      this.split.connect(tap, channel);
      return tap;
    });
  }

  set(before: boolean, mono: boolean) {
    const now = this.dry.context.currentTime;
    this.dry.gain.setTargetAtTime(Number(before), now, 0.006);
    this.wet.gain.setTargetAtTime(Number(!before), now, 0.006);
    this.output.channelCount = mono ? 1 : 2;
  }

  levels() {
    let energy = 0;
    const peaks = this.taps.map(tap => {
      tap.getFloatTimeDomainData(this.samples);
      let peak = 0;
      for (let i = 0; i < this.samples.length; i++) {
        const x = this.samples[i];
        energy += x * x;
        peak = Math.max(peak, Math.abs(x));
      }
      return peak;
    });
    return { peaks, rms: Math.sqrt(energy / (2 * this.samples.length)) };
  }

  dispose() {
    this.dry.disconnect();
    this.wet.disconnect();
    this.output.disconnect();
    this.split.disconnect();
  }
}
