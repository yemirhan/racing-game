export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  // Normalize to [-PI, PI]
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export interface InterpolationBuffer<T> {
  buffer: Array<{ state: T; timestamp: number }>;
  push(state: T, timestamp: number): void;
  interpolate(renderTime: number, lerpFn: (a: T, b: T, t: number) => T): T | null;
}

export function createInterpolationBuffer<T>(bufferSize: number = 5): InterpolationBuffer<T> {
  const buffer: Array<{ state: T; timestamp: number }> = [];

  return {
    buffer,
    push(state: T, timestamp: number) {
      buffer.push({ state, timestamp });
      while (buffer.length > bufferSize) {
        buffer.shift();
      }
    },
    interpolate(renderTime: number, lerpFn: (a: T, b: T, t: number) => T): T | null {
      if (buffer.length === 0) return null;
      if (buffer.length === 1) return buffer[0].state;

      // Find the two states to interpolate between
      for (let i = 0; i < buffer.length - 1; i++) {
        const a = buffer[i];
        const b = buffer[i + 1];
        if (renderTime >= a.timestamp && renderTime <= b.timestamp) {
          const t = (renderTime - a.timestamp) / (b.timestamp - a.timestamp);
          return lerpFn(a.state, b.state, Math.min(1, Math.max(0, t)));
        }
      }

      // If we're past all buffered states, use the last one
      return buffer[buffer.length - 1].state;
    },
  };
}
