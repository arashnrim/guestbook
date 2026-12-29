// Each colour has at least 3:1 contrast with the hand and the pencil on the
// stamp, and at least 4.5:1 with its white "hi".
const STAMP_COLORS = [
  "#4b2a78",
  "#1d3f86",
  "#0d4a2d",
  "#0a4853",
  "#6e1646",
  "#691616",
  "#54300f",
  "#3e4209",
  "#2d2a8c",
  "#66197a",
];
const BLANK_STAMP_COLOR = "#3d3d46";

/** The same name always gets the same colour, however it's capitalised. */
export function getStampColor(name: string) {
  const key = name.normalize("NFC").trim().toLowerCase();
  if (!key) return BLANK_STAMP_COLOR;

  let hash = 0;
  for (const character of key) {
    hash = (hash * 37 + character.codePointAt(0)!) >>> 0;
  }
  return STAMP_COLORS[hash % STAMP_COLORS.length];
}

const ORIGINS = new Map([
  ["website", "via arash.codes"],
  ["blog", "via the blog"],
  ["garden", "via the garden"],
  ["social", "via a friend"],
  ["exploring", "via the interwebs"],
  ["other", "via somewhere"],
]);

export function getOrigin(source?: string | null) {
  return ORIGINS.get(source ?? "") ?? "";
}

export function getPostmarkDate(date: Date) {
  const format = (options: Intl.DateTimeFormatOptions) =>
    date.toLocaleDateString("en-SG", options);
  return {
    day: format({ day: "2-digit", month: "short" }),
    year: format({ year: "numeric" }),
  };
}
