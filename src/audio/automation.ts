import type { AutomationPoint } from '../types';

export function automationValueAt(points: AutomationPoint[], time: number): number {
  if (points.length === 0) {
    return 1;
  }
  const sorted = [...points].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) {
    return sorted[0].value;
  }
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const current = sorted[index];
    const next = sorted[index + 1];
    if (time >= current.time && time <= next.time) {
      const progress = (time - current.time) / Math.max(0.0001, next.time - current.time);
      return current.value + (next.value - current.value) * progress;
    }
  }
  return sorted[sorted.length - 1].value;
}

export function scheduleAutomation(
  param: AudioParam,
  points: AutomationPoint[],
  when: number,
  fromTime: number,
  toTime: number,
): void {
  if (points.length === 0) {
    param.setValueAtTime(1, when);
    return;
  }
  const sorted = [...points].sort((a, b) => a.time - b.time);
  param.setValueAtTime(Math.max(0, automationValueAt(sorted, fromTime)), when);
  for (const point of sorted) {
    if (point.time > fromTime && point.time <= toTime) {
      param.linearRampToValueAtTime(Math.max(0, point.value), when + (point.time - fromTime));
    }
  }
}
