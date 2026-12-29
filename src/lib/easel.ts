import {
  createDoodle,
  getPath,
  getPoints,
  GRID_HEIGHT,
  GRID_WIDTH,
  isBlank,
  MAX_DOODLE_LENGTH,
  MAX_STROKES,
  PAPERS,
  parseDoodle,
  STROKE_WIDTHS,
  type Doodle,
  type PaperName,
  type Point,
  type Stroke,
} from "@lib/doodle";
import { createReadyMade, type ReadyMade } from "@lib/ready-made";

const SVG = "http://www.w3.org/2000/svg";
// Points closer than this add size but no visible detail.
const MIN_STEP = 8;
const MAX_UNDOS = 200;
const NUDGE = 25;
const MIN_SCALE = 0.4;
const RESIZE_STEP = 1.25;
const OUT_OF_INK = "This card's out of ink! Undo something to keep drawing.";
// Around the edges, clear of the address in the middle
const SPOTS: Point[] = [
  [215, 215],
  [1185, 215],
  [215, 785],
  [1185, 785],
  [700, 170],
  [700, 830],
];
const ARROWS: Record<string, Point> = {
  ArrowLeft: [-NUDGE, 0],
  ArrowRight: [NUDGE, 0],
  ArrowUp: [0, -NUDGE],
  ArrowDown: [0, NUDGE],
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

interface Held {
  name: ReadyMade;
  /** How many of the last strokes it's made of */
  count: number;
  center: Point;
  scale: number;
}

interface Easel {
  /** The back of the card, from `Doodle.astro` */
  sheet: HTMLElement;
  /** From `DoodleTools.astro` */
  tools: HTMLElement;
  /** Sent with the form, and disabled while there's nothing to send */
  field: HTMLInputElement;
}

export function setUpEasel({ sheet, tools, field }: Easel) {
  const svg = sheet.querySelector("svg")!;
  const undoButton = tools.querySelector<HTMLButtonElement>("#undo")!;
  const clearButton = tools.querySelector<HTMLButtonElement>("#start-over")!;
  const letteringButtons =
    tools.querySelectorAll<HTMLButtonElement>("[data-lettering]");
  const resizeButtons =
    tools.querySelectorAll<HTMLButtonElement>("[data-resize]");
  const deleteButton = tools.querySelector<HTMLButtonElement>("#delete")!;
  const status = tools.querySelector("#doodle-status")!;

  let doodle: Doodle = parseDoodle(field.value) ?? createDoodle();
  let history: string[] = [];
  let pen = 0;
  let width = 1;
  let spot = 0;
  /** The ready-made doodle just added, which can still be moved and resized */
  let held: Held | undefined;

  const say = (text: string) => {
    status.textContent = text;
  };

  const remember = () => {
    history.push(JSON.stringify(doodle));
    if (history.length > MAX_UNDOS) history.shift();
  };

  const createPath = (stroke: Stroke) => {
    const path = document.createElementNS(SVG, "path");
    path.setAttribute("d", getPath(stroke));
    path.setAttribute("stroke", PAPERS[doodle.paper].pens[stroke[0]].color);
    path.setAttribute("stroke-width", String(STROKE_WIDTHS[stroke[1]]));
    return path;
  };

  const getBox = (strokes: Stroke[]) => {
    const points = strokes.flatMap(getPoints);
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);
    return {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    };
  };

  const getHeldBox = () => getBox(doodle.strokes.slice(-held!.count));

  /** What pressing here would do to the held doodle, if anything */
  const getGrip = ([x, y]: Point) => {
    if (!held) return;
    const { left, right, top, bottom } = getHeldBox();
    // About the size of a fingertip on a phone
    if (Math.hypot(x - right - 30, y - bottom - 30) < 90) return "resize";
    const inside =
      x > left - 30 && x < right + 30 && y > top - 30 && y < bottom + 30;
    return inside ? "move" : undefined;
  };

  const updateCursor = (point: Point) => {
    const grip = getGrip(point);
    svg.style.cursor = grip
      ? { move: "grab", resize: "nwse-resize" }[grip]
      : "";
  };

  const render = () => {
    const paper = PAPERS[doodle.paper];
    sheet.dataset.lettering = doodle.lettering;
    sheet.style.setProperty("--paper", paper.color);
    sheet.style.setProperty("--ink", paper.ink);
    sheet.style.setProperty("--grain", `var(--grain-${paper.grain})`);

    svg.replaceChildren(...doodle.strokes.map(createPath));
    if (held) {
      const { left, right, top, bottom } = getHeldBox();
      const outline = document.createElementNS(SVG, "rect");
      const attributes = {
        x: left - 30,
        y: top - 30,
        width: right - left + 60,
        height: bottom - top + 60,
        rx: 16,
        stroke: paper.ink,
        "stroke-width": 4,
        "stroke-dasharray": "4 14",
      };
      for (const [name, value] of Object.entries(attributes)) {
        outline.setAttribute(name, String(value));
      }
      const handle = document.createElementNS(SVG, "circle");
      handle.setAttribute("cx", String(right + 30));
      handle.setAttribute("cy", String(bottom + 30));
      handle.setAttribute("r", "22");
      handle.setAttribute("fill", paper.ink);
      svg.append(outline, handle);
    } else {
      svg.style.cursor = "";
    }

    for (const input of tools.querySelectorAll("input")) {
      const value = {
        "doodle-paper": doodle.paper,
        "doodle-pen": String(pen),
        "doodle-width": String(width),
      }[input.name];
      input.checked = input.value === value;
      if (input.name !== "doodle-pen") continue;

      const { name, color } = paper.pens[Number(input.value)];
      input.ariaLabel = name;
      input.parentElement!.title = name;
      input.parentElement!.style.setProperty("--pen", color);
    }

    for (const button of letteringButtons) {
      const pressed = button.dataset.lettering === doodle.lettering;
      button.setAttribute("aria-pressed", String(pressed));
    }
    for (const button of resizeButtons) button.hidden = !held;
    deleteButton.hidden = !held;
    undoButton.disabled = !history.length;
    clearButton.disabled = !doodle.strokes.length;
    field.disabled = isBlank(doodle);
    field.value = field.disabled ? "" : JSON.stringify(doodle);
  };

  /** How many more characters the doodle can grow by */
  const getInk = () =>
    doodle.strokes.length < MAX_STROKES
      ? MAX_DOODLE_LENGTH - JSON.stringify(doodle).length - 30
      : 0;

  /** Redrawn from the original each time, so resizing never wears it down */
  const changeHeld = (center: Point, scale: number) => {
    if (!held) return;
    const { name, count } = held;
    const [oldPen, oldWidth] = doodle.strokes.at(-1)!;
    const natural = getBox(createReadyMade(name, [0, 0], oldPen, oldWidth));
    const largest = Math.min(
      GRID_WIDTH / (natural.right - natural.left),
      GRID_HEIGHT / (natural.bottom - natural.top),
    );
    scale = clamp(scale, MIN_SCALE, largest * 0.95);

    // Rounding can add a point to each side, hence the 1.
    const x = clamp(
      center[0],
      1 - natural.left * scale,
      GRID_WIDTH - 1 - natural.right * scale,
    );
    const y = clamp(
      center[1],
      1 - natural.top * scale,
      GRID_HEIGHT - 1 - natural.bottom * scale,
    );
    const strokes = [
      ...doodle.strokes.slice(0, -count),
      ...createReadyMade(name, [x, y], oldPen, oldWidth, scale),
    ];
    if (JSON.stringify({ ...doodle, strokes }).length > MAX_DOODLE_LENGTH) {
      return say(OUT_OF_INK);
    }
    doodle.strokes = strokes;
    held = { ...held, center: [x, y], scale };
    render();
  };

  const undo = () => {
    const previous = history.pop();
    if (!previous) return;
    doodle = JSON.parse(previous);
    held = undefined;
    say("");
    render();
  };

  const getPosition = (event: PointerEvent): Point => {
    const box = svg.getBoundingClientRect();
    const x = ((event.clientX - box.left) / box.width) * GRID_WIDTH;
    const y = ((event.clientY - box.top) / box.height) * GRID_HEIGHT;
    return [
      clamp(Math.round(x), 0, GRID_WIDTH),
      clamp(Math.round(y), 0, GRID_HEIGHT),
    ];
  };

  let drawing:
    | { stroke: Stroke; path: SVGPathElement; last: Point; ink: number }
    | undefined;
  let dragging:
    | { from: Point; held: Held; resizing: boolean; reach: number }
    | undefined;

  svg.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button || drawing || dragging) return;
    event.preventDefault();
    const [x, y] = getPosition(event);

    if (held) {
      const { center } = held;
      const grip = getGrip([x, y]);
      if (grip) {
        const resizing = grip === "resize";
        svg.setPointerCapture(event.pointerId);
        remember();
        const reach = Math.hypot(x - center[0], y - center[1]);
        dragging = { from: [x, y], held, resizing, reach };
        svg.style.cursor = resizing ? "nwse-resize" : "grabbing";
        return;
      }
      held = undefined;
      say("");
      render();
    }

    const ink = getInk();
    if (ink <= 0) return say(OUT_OF_INK);

    svg.setPointerCapture(event.pointerId);
    remember();
    const stroke = [pen, width, x, y];
    const path = createPath(stroke);
    svg.append(path);
    drawing = { stroke, path, last: [x, y], ink };
  });

  svg.addEventListener("pointermove", (event) => {
    if (dragging) {
      const [x, y] = getPosition(event);
      const { from, held, resizing, reach } = dragging;
      const [centerX, centerY] = held.center;
      if (resizing) {
        const distance = Math.hypot(x - centerX, y - centerY);
        changeHeld(held.center, (held.scale * distance) / reach);
      } else {
        changeHeld([centerX + x - from[0], centerY + y - from[1]], held.scale);
      }
      return;
    }
    if (!drawing) return updateCursor(getPosition(event));

    // Browsers group quick movements into one event.
    const moves = event.getCoalescedEvents?.() ?? [];
    for (const move of moves.length ? moves : [event]) {
      const [x, y] = getPosition(move);
      const step = [x - drawing.last[0], y - drawing.last[1]];
      if (Math.hypot(step[0], step[1]) < MIN_STEP) continue;

      drawing.ink -= String(step).length + 1;
      if (drawing.ink <= 0) {
        say(OUT_OF_INK);
        break;
      }
      drawing.stroke.push(...step);
      drawing.last = [x, y];
    }
    drawing.path.setAttribute("d", getPath(drawing.stroke));
  });

  const finish = (event: PointerEvent) => {
    if (drawing) doodle.strokes.push(drawing.stroke);
    if (drawing || dragging) {
      drawing = dragging = undefined;
      render();
      updateCursor(getPosition(event));
    }
  };
  svg.addEventListener("pointerup", finish);
  svg.addEventListener("pointercancel", finish);

  tools.addEventListener("change", (event) => {
    const { name, value } = event.target as HTMLInputElement;
    if (name === "doodle-paper") {
      remember();
      doodle.paper = value as PaperName;
    }
    if (name === "doodle-pen") pen = Number(value);
    if (name === "doodle-width") width = Number(value);
    render();
  });

  const resize = (bigger: boolean) => {
    if (!held) return;
    const { center, scale } = held;
    changeHeld(center, bigger ? scale * RESIZE_STEP : scale / RESIZE_STEP);
  };

  const deleteHeld = () => {
    if (!held) return;
    const { name, count } = held;
    remember();
    doodle.strokes = doodle.strokes.slice(0, -count);
    held = undefined;
    render();
    say(`Deleted the ${name}! Press 'Undo' to recover.`);
    // The delete button has just been hidden, which would lose the focus.
    tools.querySelector<HTMLElement>(`[data-ready-made="${name}"]`)!.focus();
  };
  deleteButton.addEventListener("click", deleteHeld);

  tools.addEventListener("click", (event) => {
    const button = (event.target as Element).closest("button");
    if (button?.dataset.resize && held) {
      remember();
      return resize(button.dataset.resize === "bigger");
    }

    const lettering = button?.dataset.lettering as
      | Doodle["lettering"]
      | undefined;
    if (lettering) {
      if (lettering === doodle.lettering) return;
      remember();
      doodle.lettering = lettering;
      return render();
    }

    const name = button?.dataset.readyMade as ReadyMade | undefined;
    if (!name) return;

    const center = SPOTS[spot];
    const strokes = createReadyMade(name, center, pen, width);
    if (
      JSON.stringify(strokes).length > getInk() ||
      doodle.strokes.length + strokes.length > MAX_STROKES
    ) {
      return say(OUT_OF_INK);
    }
    spot = (spot + 1) % SPOTS.length;
    remember();
    doodle.strokes.push(...strokes);
    held = { name, count: strokes.length, center, scale: 1 };
    render();
    say(
      `Drag the ${name} or use the arrow keys to move it around. To resize, drag its bottom right corner or use the + and − keys/button.`,
    );
  });

  tools.addEventListener("keydown", (event) => {
    const target = event.target as HTMLElement;
    // Enter on a radio button would send the whole form.
    if (event.key === "Enter" && target.matches("input")) {
      event.preventDefault();
    }

    const arrow = ARROWS[event.key];
    const bigger = event.key === "+" || event.key === "=";
    const smaller = event.key === "-";
    if (!held || !target.closest("#ready-made, .tools__status")) return;
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      return deleteHeld();
    }
    if (!(arrow || bigger || smaller) || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    if (!event.repeat) remember();
    if (!arrow) return resize(bigger);
    const [x, y] = held.center;
    changeHeld([x + arrow[0], y + arrow[1]], held.scale);
  });

  undoButton.addEventListener("click", undo);
  clearButton.addEventListener("click", () => {
    remember();
    doodle.strokes = [];
    held = undefined;
    render();
    say("Cleared! Press 'Undo' to recover.");
    undoButton.focus();
  });

  render();

  return {
    undo,
    /** Lets go of a ready-made doodle, so that its outline goes away. */
    release: () => {
      held = undefined;
      say("");
      render();
    },
  };
}
