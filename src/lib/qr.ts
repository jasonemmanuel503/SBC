/**
 * Deterministic 21x21 QR-like matrix SVG generator for report card verification codes.
 * In Phase 5B this is replaced with a real scannable QR encoder pointing to verification URLs.
 */
export function buildQrCells(seedText: string): Array<{ x: number; y: number }> {
  const size = 21;
  const cells: Array<{ x: number; y: number }> = [];
  const used = new Set<string>();

  const addFinder = (ox: number, oy: number) => {
    for (let y = 0; y < 7; y += 1) {
      for (let x = 0; x < 7; x += 1) {
        const border = x === 0 || y === 0 || x === 6 || y === 6;
        const inner = x >= 2 && x <= 4 && y >= 2 && y <= 4;
        if (border || inner) {
          cells.push({ x: ox + x, y: oy + y });
        }
        used.add(`${ox + x},${oy + y}`);
      }
    }
  };

  addFinder(0, 0);
  addFinder(14, 0);
  addFinder(0, 14);

  let hash = 2166136261;
  for (let i = 0; i < seedText.length; i += 1) {
    hash ^= seedText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (used.has(`${x},${y}`)) continue;
      if ((x === 7 && (y < 8 || y > 13)) || (y === 7 && (x < 8 || x > 13))) continue;
      hash = Math.imul(hash ^ (x * 31 + y * 17), 16777619);
      if ((hash >>> 0) % 2 === 0) {
        cells.push({ x, y });
      }
    }
  }

  return cells;
}
