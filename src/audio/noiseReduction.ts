export async function reduceBackgroundNoise(context: BaseAudioContext, source: AudioBuffer): Promise<AudioBuffer> {
  const frameSize = Math.max(1, Math.round(source.sampleRate * 0.01));
  const channels = Array.from({ length: source.numberOfChannels }, (_, index) => source.getChannelData(index));
  const levels: number[] = [];
  for (let start = 0; start < source.length; start += frameSize) {
    let energy = 0;
    const end = Math.min(source.length, start + frameSize);
    for (let index = start; index < end; index += 1) {
      for (const channel of channels) energy += channel[index] * channel[index];
    }
    levels.push(Math.sqrt(energy / ((end - start) * channels.length)));
    if (start && start % (frameSize * 500) === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  const sorted = [...levels].sort((first, second) => first - second);
  const floor = Math.max(0.001, Math.min(0.06, sorted[Math.floor(sorted.length * 0.2)] ?? 0));
  const threshold = floor * 1.7;
  const output = context.createBuffer(source.numberOfChannels, source.length, source.sampleRate);
  const targets = channels.map((_, index) => output.getChannelData(index));
  const attack = Math.exp(-1 / (source.sampleRate * 0.008));
  const release = Math.exp(-1 / (source.sampleRate * 0.12));
  let gain = 1;
  for (let frame = 0; frame < levels.length; frame += 1) {
    const ratio = Math.max(0, Math.min(1, (levels[frame] - threshold * 0.6) / (threshold * 1.2)));
    const target = 0.2 + 0.8 * ratio;
    const end = Math.min(source.length, (frame + 1) * frameSize);
    for (let index = frame * frameSize; index < end; index += 1) {
      const smoothing = target > gain ? attack : release;
      gain = target + smoothing * (gain - target);
      for (let channel = 0; channel < channels.length; channel += 1) targets[channel][index] = channels[channel][index] * gain;
    }
    if (frame && frame % 500 === 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
  return output;
}
