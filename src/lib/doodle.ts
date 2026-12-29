/** Every doodle is drawn on a grid of this size, whatever the card's size. */
export const GRID_WIDTH = 1400;
export const GRID_HEIGHT = 1000;

export const STROKE_WIDTHS = [8, 18, 36];
export const MAX_DOODLE_LENGTH = 32_000;
export const MAX_STROKES = 1000;

interface Paper {
  color: string;
  ink: string;
  grain: "light" | "dark";
  pens: { name: string; color: string }[];
}

// Saved doodles refer to papers by name and pens by position. Colours can change,
// but removing a paper or reordering its pens would change or break old doodles.
// Each pen has at least 3:1 contrast with its paper, and the ink at least 4.5:1.
export const PAPERS = {
  black: {
    color: "#1a1a1b",
    ink: "#ffffff",
    grain: "light",
    pens: [
      { name: "white", color: "#ffffff" },
      { name: "blue", color: "#5fe3ff" },
      { name: "pink", color: "#ff7dff" },
      { name: "yellow", color: "#ffd142" },
    ],
  },
  midnight: {
    color: "#17284f",
    ink: "#ffffff",
    grain: "light",
    pens: [
      { name: "white", color: "#ffffff" },
      { name: "blue", color: "#7fd6ff" },
      { name: "pink", color: "#ff9ecb" },
      { name: "yellow", color: "#ffd142" },
    ],
  },
  moss: {
    color: "#1a4530",
    ink: "#ffffff",
    grain: "light",
    pens: [
      { name: "white", color: "#ffffff" },
      { name: "mint", color: "#a8f0b0" },
      { name: "coral", color: "#ffa9a0" },
      { name: "yellow", color: "#ffe27a" },
    ],
  },
  plum: {
    color: "#4d1c41",
    ink: "#ffffff",
    grain: "light",
    pens: [
      { name: "white", color: "#ffffff" },
      { name: "blue", color: "#9fe0ff" },
      { name: "pink", color: "#ff9ad9" },
      { name: "orange", color: "#ffc46b" },
    ],
  },
  kraft: {
    color: "#c69c6d",
    ink: "#1d1712",
    grain: "dark",
    pens: [
      { name: "black", color: "#1d1712" },
      { name: "blue", color: "#123a7a" },
      { name: "red", color: "#8a1c14" },
      { name: "green", color: "#0f4a2c" },
    ],
  },
  white: {
    color: "#efeeea",
    ink: "#1b1b1f",
    grain: "dark",
    pens: [
      { name: "black", color: "#1b1b1f" },
      { name: "blue", color: "#1d56b8" },
      { name: "red", color: "#c2321d" },
      { name: "green", color: "#1b7a43" },
    ],
  },
} satisfies Record<string, Paper>;

export type PaperName = keyof typeof PAPERS;
export type Point = [x: number, y: number];

/**
 * `[pen, width, x, y, dx, dy, dx, dy, …]`: the pen's position in its paper's
 * list, the width's in `STROKE_WIDTHS`, where the stroke starts, and then how far
 * each point is from the one before it.
 */
export type Stroke = number[];

export interface Doodle {
  v: 1;
  paper: PaperName;
  lettering: "mono" | "sans";
  strokes: Stroke[];
}

export const createDoodle = (): Doodle => ({
  v: 1,
  paper: "black",
  lettering: "mono",
  strokes: [],
});

/** Choosing a paper or lettering counts, even with nothing drawn on it. */
export const isBlank = (doodle: Doodle) =>
  JSON.stringify(doodle) === JSON.stringify(createDoodle());

export function getPoints(stroke: Stroke): Point[] {
  let [, , x, y] = stroke;
  const points: Point[] = [[x, y]];
  for (let i = 4; i < stroke.length; i += 2) {
    x += stroke[i];
    y += stroke[i + 1];
    points.push([x, y]);
  }
  return points;
}

export function createStroke(pen: number, width: number, points: Point[]) {
  const rounded = points.map(([x, y]) => [Math.round(x), Math.round(y)]);
  const steps = rounded
    .slice(1)
    .flatMap(([x, y], i) => [x - rounded[i][0], y - rounded[i][1]]);
  return [pen, width, ...rounded[0], ...steps] satisfies Stroke;
}

/** Curves through the middle of each step, which smooths out a shaky hand. */
export function getPath(stroke: Stroke) {
  const points = getPoints(stroke);
  // A line this short still shows as a dot, thanks to its round ends.
  if (points.length === 1) return `M${points[0]}h.1`;

  let path = `M${points[0]}`;
  for (let i = 1; i < points.length - 1; i++) {
    const [x, y] = points[i];
    const [nextX, nextY] = points[i + 1];
    path += `Q${x},${y} ${(x + nextX) / 2},${(y + nextY) / 2}`;
  }
  return `${path}L${points.at(-1)}`;
}

const isIntegerUpTo = (value: unknown, max: number) =>
  Number.isInteger(value) && (value as number) >= 0 && (value as number) <= max;

function isStroke(value: unknown): value is Stroke {
  if (!Array.isArray(value) || value.length < 4 || value.length % 2) {
    return false;
  }
  return (
    value.every(Number.isInteger) &&
    isIntegerUpTo(value[0], 3) &&
    isIntegerUpTo(value[1], STROKE_WIDTHS.length - 1) &&
    getPoints(value).every(
      ([x, y]) => isIntegerUpTo(x, GRID_WIDTH) && isIntegerUpTo(y, GRID_HEIGHT),
    )
  );
}

/**
 * Reads a doodle from a visitor or the database, and returns nothing unless every
 * part of it is valid. The result is a copy with only the expected fields.
 */
export function parseDoodle(text?: string | null): Doodle | undefined {
  if (!text || text.length > MAX_DOODLE_LENGTH) return;

  let value: Partial<Doodle> | null;
  try {
    value = JSON.parse(text);
  } catch {
    return;
  }
  if (typeof value !== "object" || value === null) return;

  const { v, paper, lettering, strokes } = value;
  if (
    v !== 1 ||
    typeof paper !== "string" ||
    !Object.hasOwn(PAPERS, paper) ||
    (lettering !== "mono" && lettering !== "sans") ||
    !Array.isArray(strokes) ||
    strokes.length > MAX_STROKES ||
    !strokes.every(isStroke)
  ) {
    return;
  }
  return { v, paper, lettering, strokes };
}
