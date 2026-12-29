import { createStroke, type Point } from "@lib/doodle";

const TAU = 2 * Math.PI;

const times = <T>(count: number, create: (i: number) => T) =>
  Array.from({ length: count }, (_, i) => create(i));

// Strokes are smoothed when shown, so corners need points close together.
const line = (...corners: Point[]): Point[] => [
  ...corners.slice(1).flatMap(([x, y], i) => {
    const [fromX, fromY] = corners[i];
    const count = Math.round(Math.hypot(x - fromX, y - fromY) / 14) || 1;
    return times<Point>(count, (step) => [
      fromX + ((x - fromX) * step) / count,
      fromY + ((y - fromY) * step) / count,
    ]);
  }),
  corners[corners.length - 1],
];

const loop = (count: number, at: (angle: number) => Point) =>
  times(count + 1, (i) => at((i / count) * TAU));

const circle = (radius: number, y = 0) =>
  loop(30, (angle) => [
    radius * Math.cos(angle),
    y + radius * Math.sin(angle),
  ]);

const around = (angle: number, radius: number): Point => [
  radius * Math.cos(angle),
  radius * Math.sin(angle),
];

/** Each is centred on 0, 0 and about 220 across on the doodle's grid. */
export const READY_MADE = {
  star: [
    line(
      ...times(11, (i) => around((i * TAU) / 10 - TAU / 4, i % 2 ? 46 : 112)),
    ),
  ],
  heart: [
    loop(44, (t) => [
      102 * Math.sin(t) ** 3,
      -6.4 *
        (13 * Math.cos(t) -
          5 * Math.cos(2 * t) -
          2 * Math.cos(3 * t) -
          Math.cos(4 * t)),
    ]),
  ],
  sun: [
    circle(50),
    ...times(8, (i) => {
      const angle = (i * TAU) / 8 + 0.2;
      return line(around(angle, 72), around(angle, 112));
    }),
  ],
  flower: [
    loop(70, (angle) => {
      const radius = 42 + 17 * Math.cos(5 * angle);
      return [radius * Math.cos(angle), radius * Math.sin(angle) - 48];
    }),
    circle(13, -48),
    times<Point>(12, (i) => [8 * Math.sin(i / 3), 14 + i * 9]),
    [
      [-2, 88],
      [16, 84],
      [32, 70],
      [40, 50],
    ],
  ],
  cat: [
    line([-78, -30], [-72, -104], [-30, -66], [30, -66], [72, -104], [78, -30]),
    times<Point>(27, (i) => {
      const angle = (i / 26) * (TAU / 2);
      return [78 * Math.cos(angle), 104 * Math.sin(angle) - 30];
    }),
    [[-30, -12]],
    [[30, -12]],
    line([-20, 28], [0, 38], [20, 28]),
    line([-52, 18], [-108, 8]),
    line([-52, 34], [-106, 42]),
    line([52, 18], [108, 8]),
    line([52, 34], [106, 42]),
  ],
  plane: [
    line([-112, -8], [112, -84], [30, 92], [-18, 26], [-112, -8]),
    line([112, -84], [-18, 26], [-26, 88], [6, 58]),
  ],
} satisfies Record<string, Point[][]>;

export type ReadyMade = keyof typeof READY_MADE;

export const createReadyMade = (
  name: ReadyMade,
  [x, y]: Point,
  pen: number,
  width: number,
  scale = 1,
) =>
  (READY_MADE[name] as Point[][]).map((points) =>
    createStroke(
      pen,
      width,
      points.map(([dx, dy]) => [x + dx * scale, y + dy * scale]),
    ),
  );
