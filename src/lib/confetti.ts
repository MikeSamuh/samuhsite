/** The confetti burst, as the platform throws it (samuh-platform,
 *  apps/web/src/lib/confetti.js): a canvas over the whole screen, two side
 *  cannons firing inward and up, a hundred and forty pieces of tumbling
 *  foil that fall under gravity and dissolve (Mike, 13 Dec 2026: across the
 *  whole screen, with the platform's properties). The numbers below are the
 *  platform's; change them there and here together.
 *
 *  The colours are the platform's five, read from the tokens instead of
 *  typed in: the two accents, a lighter tint of each, and the text colour. */

const PIECES = 140;
const GRAVITY = 0.32;
const DRAG = 0.992;
/** ms before pieces start dissolving */
const FADE_AFTER = 1400;
const MAX_LIFE = 2600;

/** The five colours, as the tokens resolve where `scope` sits. */
const TONES = [
  "var(--accent)",
  "var(--accent-2)",
  "color-mix(in srgb, var(--accent) 80%, var(--text))",
  "color-mix(in srgb, var(--accent-2) 85%, var(--text))",
  "var(--text)",
];

function colours(scope: HTMLElement): string[] {
  const probe = document.createElement("i");
  probe.style.display = "none";
  scope.appendChild(probe);
  const out = TONES.map((tone) => {
    probe.style.color = tone;
    return getComputedStyle(probe).color;
  });
  probe.remove();
  return out;
}

/** Throw one burst. `scope` is any element inside the page, for the tokens.
 *  Returns the clean-up, which is safe to call at any time. Does nothing for
 *  a visitor who asked for reduced motion. */
export function burstConfetti(scope: HTMLElement): () => void {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  if (!ctx) return () => {};
  const palette = colours(scope);

  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "L-confetti";
  document.body.appendChild(canvas);

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = () => window.innerWidth;
  const h = () => window.innerHeight;
  const size = () => {
    canvas.width = w() * dpr;
    canvas.height = h() * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  size();
  window.addEventListener("resize", size);

  const pieces = Array.from({ length: PIECES }, (_, i) => {
    const fromLeft = i % 2 === 0;
    const spread = (Math.random() - 0.5) * 1.1;
    const power = 11 + Math.random() * 9;
    return {
      x: fromLeft ? w() * 0.12 : w() * 0.88,
      y: h() * 0.72,
      vx: (fromLeft ? 1 : -1) * (power * (0.55 + Math.random() * 0.5)),
      vy: -power * (0.85 + Math.random() * 0.6) + spread,
      w: 6 + Math.random() * 6,
      h: 9 + Math.random() * 7,
      rot: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.32,
      colour: palette[i % palette.length],
    };
  });

  const start = performance.now();
  let frame = 0;
  let done = false;

  const cleanup = () => {
    if (done) return;
    done = true;
    cancelAnimationFrame(frame);
    clearTimeout(safety);
    window.removeEventListener("resize", size);
    canvas.remove();
  };
  // requestAnimationFrame stops in a backgrounded tab, so the end of the
  // animation may never come. A timer still fires, and takes the canvas away
  const safety = setTimeout(cleanup, MAX_LIFE + 600);

  const tick = (now: number) => {
    const elapsed = now - start;
    ctx.clearRect(0, 0, w(), h());
    const fade = elapsed < FADE_AFTER ? 1 : Math.max(0, 1 - (elapsed - FADE_AFTER) / (MAX_LIFE - FADE_AFTER));

    for (const p of pieces) {
      p.vy += GRAVITY;
      p.vx *= DRAG;
      p.vy *= DRAG;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.spin;

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = fade;
      ctx.fillStyle = p.colour;
      // the height follows the spin, so a piece reads as tumbling foil
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot)));
      ctx.restore();
    }

    if (elapsed < MAX_LIFE) frame = requestAnimationFrame(tick);
    else cleanup();
  };
  frame = requestAnimationFrame(tick);
  return cleanup;
}
