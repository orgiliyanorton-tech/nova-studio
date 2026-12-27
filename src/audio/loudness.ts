// Stereo BS.1770-style integrated loudness estimate, using 48 kHz K-weighting.
// The peak is the actual sample maximum, not an oversampled true peak.
export function analyseMix(buffer: AudioBuffer) {
  if (buffer.sampleRate !== 48000 || buffer.numberOfChannels !== 2) throw new Error('Expected 48 kHz stereo');
  const hop = 4800;
  const energies = new Float64Array(Math.max(4, Math.ceil(buffer.length / hop)));
  let peak = 0;
  for (let ch = 0; ch < 2; ch++) {
    const samples = buffer.getChannelData(ch);
    let x1 = 0, x2 = 0, y1 = 0, y2 = 0, z1 = 0, z2 = 0;
    for (let i = 0; i < samples.length; i++) {
      const x = samples[i];
      peak = Math.max(peak, Math.abs(x));
      const y = 1.53512485958697 * x - 2.69169618940638 * x1 + 1.19839281085285 * x2
        + 1.69065929318241 * y1 - 0.73248077421585 * y2;
      const z = y - 2 * y1 + y2 + 1.99004745483398 * z1 - 0.99007225036621 * z2;
      x2 = x1; x1 = x; y2 = y1; y1 = y; z2 = z1; z1 = z;
      energies[Math.floor(i / hop)] += z * z;
    }
  }
  const blocks: number[] = [];
  for (let i = 3; i < Math.max(4, Math.floor(buffer.length / hop)); i++) {
    const mean = (energies[i - 3] + energies[i - 2] + energies[i - 1] + energies[i]) / (4 * hop);
    if (-0.691 + 10 * Math.log10(mean) > -70) blocks.push(mean);
  }
  const average = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;
  if (!blocks.length || !Number.isFinite(peak)) throw new Error('No measurable audio in this mix');
  const gate = average(blocks) / 10;
  const lufs = -0.691 + 10 * Math.log10(average(blocks.filter(value => value > gate)));
  return { lufs, peakDb: 20 * Math.log10(peak) };
}
