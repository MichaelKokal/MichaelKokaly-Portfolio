import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { Value } from "../anim";
import { ProjectCard } from "../cards/ProjectCard";
import type { PreviewCtl } from "../cards/preview";
import type { Project } from "../cards/projects";
import { attachGestures, createWriter, hitSlot } from "../cards/runtime";
import { nearestAngle, recycledIndex } from "../math";
import { CARD_COUNT, mixPose, poseTransform, ringIntroPose, ringSlotOf, scenePerspective, stripMetrics, stripPose, type StripLayout } from "./morph";

type Props = {
  projects: Project[];
  /** Deals the cards around the ring. */
  formation: Value;
  /** Carries every card from the ring to its place in the row. */
  expansion: Value;
  interactive: boolean;
  /** Something covers the row (the About me panel): hold it and its previews still. */
  paused: boolean;
  /** Spotlight this language: other cards dim and the row glides to the nearest match. */
  language: string | null;
  reduced: boolean;
  /** The bar under the row; the row keeps clear of its height. */
  bar?: RefObject<HTMLElement | null>;
};

/** How much a dimmed card shrinks. */
const DIM_SHRINK = 0.07;

/** How fast the row slides to the right on its own, in px per second. */
const SPEED = 38;

const STEP = 360 / CARD_COUNT;
const cards = Array.from({ length: CARD_COUNT }, (_, i) => i);
const ringSlots = cards.map((i) => ringSlotOf(i));

/** The project that lands in the middle when the intro ends. */
const MIDDLE = "oriental";

/** The space the row keeps clear for the header and the bar below it. */
function rowLayout(w: number, h: number, bar: number): StripLayout {
  // Keep the cards clear of the bar under them: its real height, plus its gap
  // from the frame's edge and a little air. Before it is measured, a fair guess.
  const bottom = bar > 0 ? bar + 56 : w < 720 ? 330 : 230;
  return { w, h, top: 92, bottom };
}

/** How big the intro ring can be in this frame. */
function ringFit(w: number, h: number) {
  return Math.max(0.45, Math.min(1, (h / 2 - 60) / 351, w / 820));
}

/**
 * The intro is the ring: cards are dealt round a small tilted ring while the
 * page loads. The reveal then carries each card to its place in a row of big,
 * flat cards that slides slowly to the right and answers to drag, swipe and
 * scroll.
 */
export function PortfolioHero({ projects, formation, expansion, interactive, paused, language, reduced, bar }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const n = projects.length;
  // Shift the whole list so MIDDLE sits on the middle card, keeping the order.
  const shift = Math.max(0, projects.findIndex((p) => p.id === MIDDLE));
  const shiftRef = useRef(shift);
  shiftRef.current = shift;
  const [reels, setReels] = useState(() => cards.map((i) => (recycledIndex(i, CARD_COUNT, i * STEP, n) + shift) % n));
  const reelsRef = useRef(reels);
  const els = useRef<(HTMLElement | null)[]>([]);
  const ctls = useRef<(PreviewCtl | null)[]>([]);
  const playing = useRef<boolean[]>([]);
  // The row's position, counted in the same degrees the intro ring uses: one
  // card step is 360 / CARD_COUNT.
  const target = useRef(0);
  const spin = useRef(0);
  const live = useRef(interactive);
  live.current = interactive;
  const held = useRef(paused);
  held.current = paused;
  const lang = useRef(language);
  lang.current = language;
  const projectsRef = useRef(projects);
  projectsRef.current = projects;

  const onMount = useCallback((slot: number, el: HTMLElement | null, ctl: PreviewCtl | null) => {
    els.current[slot] = el;
    ctls.current[slot] = ctl;
    playing.current[slot] = false;
  }, []);

  // Tabbing to a card slides it to the middle.
  const onFocusSlot = useCallback((slot: number) => {
    target.current = nearestAngle(spin.current, slot * STEP);
  }, []);

  useEffect(() => {
    const el = root.current!;
    const write = createWriter();
    let size = { w: el.clientWidth, h: el.clientHeight };
    const ro = new ResizeObserver(([e]) => (size = { w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);

    let velocity = 0, frame = 0, hovered = -1, raf = 0, last = performance.now(), lastStart = 0, drift = 0, onCardAt = -Infinity, barH = bar?.current?.offsetHeight ?? 0;
    let pxToStep = STEP / 300;
    let spotlit: string | null = null;
    // How dimmed each card is, 0 to 1, eased toward its target.
    const dim = cards.map(() => 0);
    /** The project a slot shows at the row's current position. */
    const projectAt = (i: number) => projectsRef.current[(recycledIndex(i, CARD_COUNT, i * STEP - spin.current, n) + shiftRef.current) % n];

    const { pointer, detach } = attachGestures(
      el,
      {
        drag: (dx) => {
          velocity = 0;
          target.current -= dx * pxToStep;
        },
        // Keep the flick's speed and let it decay, so it glides.
        release: (v) => (velocity = -v * pxToStep),
        wheel: (d) => (target.current += d * pxToStep),
      },
      () => live.current,
    );

    // Once the row has scrolled off screen it stops drawing altogether, so scrolling
    // the rest of the page (on a phone above all) isn't slowed by cards nobody sees.
    let onScreen = true;
    const io = new IntersectionObserver(([e]) => {
      onScreen = e.isIntersecting;
      if (onScreen && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(tick);
      }
    });
    io.observe(el);

    const tick = (now: number) => {
      if (!onScreen) {
        raf = 0;
        ctls.current.forEach((ctl, i) => {
          if (ctl && playing.current[i]) {
            playing.current[i] = false;
            ctl.pause();
          }
        });
        return;
      }
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      // Read layout before this frame's writes, and only every third frame.
      if (++frame % 3 === 0) hovered = live.current ? hitSlot(pointer) : -1;

      const form = formation.get();
      const m = expansion.get();
      const fit = ringFit(size.w, size.h);
      if (frame % 3 === 0) barH = bar?.current?.offsetHeight ?? 0;
      const row = rowLayout(size.w, size.h, barH);
      // One card width of drag moves the row one card.
      pxToStep = STEP / stripPose(0, 0, row).pitch;

      // The row slides slowly to the right on its own, easing in as the cards land.
      // It holds still under the pointer, so a moving card is easy to click, and
      // under the About me panel, whose blur would otherwise redraw every frame.
      // It eases to a stop while the mouse is on a card, so that card is easy to click.
      // A short grace period covers the gaps between cards, so moving across the row
      // doesn't stop and start it. Only a drag, swipe or sideways scroll moves it otherwise.
      if (hovered >= 0) onCardAt = now;
      const hold = reduced || held.current || pointer.dragging || now - onCardAt < 120;
      // Stops gently, but picks the slide back up quickly once the mouse leaves.
      drift += ((hold ? 0 : 1) - drift) * (1 - Math.exp(-dt * (hold ? 7 : 14)));
      if (drift < 0.001) drift = 0;
      target.current -= SPEED * pxToStep * m * dt * drift;

      // A new language picked: glide the nearest matching card to the middle.
      const picked = live.current ? lang.current : null;
      if (picked !== spotlit) {
        spotlit = picked;
        if (picked) {
          let to: number | null = null;
          for (const i of cards) {
            if (projectAt(i).lang !== picked) continue;
            const a = nearestAngle(spin.current, i * STEP);
            if (to === null || Math.abs(a - spin.current) < Math.abs(to - spin.current)) to = a;
          }
          if (to !== null) {
            target.current = to;
            velocity = 0;
          }
        }
      }
      const ease = reduced ? 1 : 1 - Math.exp(-dt * 8);
      target.current += velocity * dt;
      velocity *= Math.exp(-dt * 3.2);
      // Exponential follow: the same feel at any frame rate.
      spin.current += (target.current - spin.current) * (1 - Math.exp(-dt * 5));

      write.style(el, "--persp", `${Math.round(scenePerspective(m))}px`);
      // Cards are laid out at their size in the row, and only ever scaled down from it.
      // While the intro plays the browser keeps each card's first drawing, so a card
      // laid out small and scaled up came out blurry until the row settled.
      const cardSize = Math.round(stripMetrics(row).scale * 1000) / 1000;
      write.style(el, "--card-size", String(cardSize));

      let swapped: number[] | null = null;
      for (const i of cards) {
        const card = els.current[i];
        if (!card) continue;
        // Where this card rests once the intro is over.
        const rest = stripPose(i, spin.current, row);
        const k = ringSlots[i];

        let visible: boolean, appear = 1, pose = rest.pose;
        if (m >= 1) {
          visible = rest.visible;
        } else if (k === null) {
          // Cards that sit the ring out join only once the rest are nearly settled.
          visible = rest.visible && m > 0.95;
        } else {
          const ring = ringIntroPose(k, form, fit);
          visible = ring.appear > 0;
          // Only the very first card fades in, from the white page. Every card after
          // it is dealt solid: cards fading on their own schedules overlapped as
          // light and dark stripes that flickered as they moved.
          appear = Math.min(1, form / 0.05);
          pose = mixPose(ring.pose, rest.pose, m);
        }

        // Dim cards outside the spotlight. Off screen the change is instant, so a card
        // never slides in still easing from what it showed before it was recycled.
        const off = spotlit !== null && projectsRef.current[reelsRef.current[i]]?.lang !== spotlit;
        dim[i] = visible ? dim[i] + ((off ? 1 : 0) - dim[i]) * ease : off ? 1 : 0;
        if (Math.abs(dim[i] - (off ? 1 : 0)) < 0.002) dim[i] = off ? 1 : 0;
        write.attr(card, "data-dim", off ? "" : null);

        // Hide, don't fade: hidden cards cost the compositor nothing.
        write.style(card, "visibility", visible ? "visible" : "hidden");
        if (visible) {
          write.style(card, "transform", poseTransform({ ...pose, scale: (pose.scale / cardSize) * (1 - DIM_SHRINK * dim[i]) }));
          write.style(card, "--appear", String(Math.round(appear * 100) / 100));
        } else if (!rest.visible && (m >= 1 || k === null)) {
          // Off screen: safe to swap which project this card shows.
          const want = (recycledIndex(i, CARD_COUNT, i * STEP - spin.current, n) + shiftRef.current) % n;
          if (want !== reelsRef.current[i]) (swapped ??= [...reelsRef.current])[i] = want;
        }
        write.attr(card, "data-hover", i === hovered ? "" : null);

        // Previews wait until the row has settled, then start one at a time.
        // Starting several at once in the middle of the move made it stutter.
        const play = !reduced && !held.current && !off && visible && m >= 1 && rest.inView;
        const ctl = ctls.current[i];
        if (ctl && play !== playing.current[i] && !(play && now - lastStart < 150)) {
          playing.current[i] = play;
          if (play) {
            ctl.play();
            lastStart = now;
          } else ctl.pause();
        }
      }
      if (swapped) {
        reelsRef.current = swapped;
        setReels(swapped);
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      detach();
    };
  }, [formation, expansion, reduced, n, bar]);

  return (
    <div className="hero" ref={root}>
      <div className="scene">
        <div className="stage">
          {cards.map((i) => (
            <ProjectCard
              key={i}
              slot={i}
              project={projects[reels[i]]}
              number={reels[i] + 1}
              onMount={onMount}
              onFocusSlot={onFocusSlot}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
