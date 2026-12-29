const turn = (side: Element, from: number, to: number, easing: string) =>
  side.animate(
    [from, to].map((angle) => ({
      transform: `perspective(1800px) rotateY(${angle}deg)`,
    })),
    { duration: 210, easing },
  ).finished;

const flipping = new WeakSet<Element>();

export const isFlipped = (card: Element) => card.hasAttribute("data-flipped");

/** Turns a `.card` over. Its first child is the front, and its second the back. */
export async function flip(card: Element) {
  if (flipping.has(card)) return;
  flipping.add(card);

  const [front, back] = card.children;
  const flipped = isFlipped(card);
  const [from, to] = flipped ? [back, front] : [front, back];
  const direction = flipped ? -1 : 1;
  const swap = () => card.toggleAttribute("data-flipped", !flipped);

  try {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      swap();
      await to.animate({ opacity: [0, 1] }, 150).finished;
    } else {
      // The sides swap while the card is edge-on.
      await turn(from, 0, 90 * direction, "ease-in");
      swap();
      await turn(to, -90 * direction, 0, "ease-out");
    }
  } finally {
    flipping.delete(card);
  }
}
