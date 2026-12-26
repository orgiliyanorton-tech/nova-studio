export function computeWaveform(buffer: AudioBuffer, buckets = 2048): number[] {
  const channels = Math.min(2, buffer.numberOfChannels);
  const length = buffer.length;
  const dataA = buffer.getChannelData(0);
  const dataB = channels > 1 ? buffer.getChannelData(1) : dataA;
  const result: number[] = [];
  for (let bucket = 0; bucket < buckets; bucket += 1) {
    const start = Math.floor(bucket * length / buckets);
    const end = Math.floor((bucket + 1) * length / buckets);
    let peak = 0;
    for (let index = start; index < end; index += 1) {
      peak = Math.max(peak, Math.abs(dataA[index]), Math.abs(dataB[index]));
    }
    result.push(Math.min(1, peak));
  }
  return result;
}
