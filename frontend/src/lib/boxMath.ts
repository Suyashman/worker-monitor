import type { PpeBox } from "@/types/ppe";

export interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
  className: string;
  confidence: number;
}

export function normalizedToPixelBoxes(boxes: PpeBox[], imgWidth: number, imgHeight: number): PixelBox[] {
  return boxes.map((b) => ({
    x: b.x1 * imgWidth,
    y: b.y1 * imgHeight,
    width: (b.x2 - b.x1) * imgWidth,
    height: (b.y2 - b.y1) * imgHeight,
    className: b.class_name,
    confidence: b.confidence,
  }));
}

// Known PPE classes get fixed, meaningful colors; anything trained later falls back to a
// hash-based color so new classes never need a code change here.
const KNOWN_COLORS: Record<string, string> = {
  safetyhelmet: "#22c55e",
  reflective: "#f59e0b",
};

export function classColor(className: string): string {
  if (KNOWN_COLORS[className]) return KNOWN_COLORS[className];
  let hash = 0;
  for (let i = 0; i < className.length; i++) hash = className.charCodeAt(i) + ((hash << 5) - hash);
  const hue = Math.abs(hash) % 360;
  return `hsl(${hue}, 80%, 55%)`;
}
