import jetBrainsMono from "@arashnrim/design/fonts/JetBrainsMono-Variable.woff2?inline";
import {
  getPath,
  GRID_HEIGHT,
  GRID_WIDTH,
  PAPERS,
  STROKE_WIDTHS,
  type Doodle,
} from "@lib/doodle";
import { Renderer } from "@takumi-rs/core";

/** A PNG for checking a doodle before it's approved, so it leaves out the grain. */
export async function renderDoodle(doodle: Doodle, name: string) {
  const { color, ink, pens } = PAPERS[doodle.paper];
  const paths = doodle.strokes.map(
    (stroke) =>
      `<path d="${getPath(stroke)}" stroke="${pens[stroke[0]].color}" stroke-width="${STROKE_WIDTHS[stroke[1]]}"/>`,
  );
  const drawing = `<svg xmlns="http://www.w3.org/2000/svg" width="${GRID_WIDTH}" height="${GRID_HEIGHT}" viewBox="0 0 ${GRID_WIDTH} ${GRID_HEIGHT}" fill="none" stroke-linecap="round" stroke-linejoin="round">${paths.join("")}</svg>`;

  // General Sans isn't available here, so the address is always in mono. It also
  // goes under the drawing, so that nothing is hidden from review.
  const renderer = new Renderer();
  await renderer.registerFont({
    name: "JetBrains Mono",
    data: Buffer.from(jetBrainsMono.split(",")[1], "base64"),
  });
  return renderer.render(
    {
      type: "container",
      style: {
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: GRID_WIDTH,
        height: GRID_HEIGHT,
        backgroundColor: color,
      },
      children: [
        {
          type: "text",
          text: `To: Arash\nFrom: ${name}`,
          style: {
            maxWidth: "62%",
            color: ink,
            fontFamily: "JetBrains Mono",
            fontSize: 56,
            fontWeight: 700,
            lineHeight: 1.4,
            whiteSpace: "pre-wrap",
            overflowWrap: "anywhere",
            lineClamp: 3,
          },
        },
        {
          type: "image",
          src: `data:image/svg+xml;base64,${Buffer.from(drawing).toString("base64")}`,
          style: { position: "absolute", left: 0, top: 0 },
        },
      ],
    },
    { width: GRID_WIDTH, height: GRID_HEIGHT, format: "png" },
  );
}
