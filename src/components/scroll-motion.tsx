"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Blocks that glide in as they scroll into view. Order inside a batch gives the stagger. */
const REVEAL = [
  ".section-head", ".card", ".tournament-card", ".game-tile", ".stat", ".podium-card", ".feature", ".cta-band",
  ".roster-card", ".empty", ".table-wrap", ".entrant-grid", ".bracket-scroll", ".champion", ".admin-banner", ".tabs", ".toolbar",
].join(",");
/** Areas that already have their own entrance (hero, page headers) or must never be hidden. */
const SKIP = ".hero, .site-header, .site-footer, .mobile-nav, .reveal, dialog";

const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * One small controller for the whole site's motion:
 *  - navbar turns into frosted glass once the page leaves the top (IntersectionObserver on a sentinel — no scroll listener),
 *  - blocks below the fold fade/rise in once, staggered within the batch that becomes visible,
 *  - blocks already on screen are left untouched, so nothing flashes or shifts on load.
 * Only opacity/transform are animated; all distances and timings come from CSS variables so they adapt per screen size.
 */
export function ScrollMotion() {
  const pathname = usePathname();

  useEffect(() => {
    const sentinel = document.getElementById("scroll-sentinel");
    if (!sentinel || !("IntersectionObserver" in window)) return;
    const html = document.documentElement;
    const observer = new IntersectionObserver(([entry]) => html.toggleAttribute("data-scrolled", !entry.isIntersecting));
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!("IntersectionObserver" in window) || !("animate" in Element.prototype)) return;
    const reduced = reducedMotion(); // reduced motion: opacity-only fade, no travel
    const root = document.documentElement;
    const token = (name: string, fallback: number) => parseFloat(getComputedStyle(root).getPropertyValue(name)) || fallback;
    const seen = new WeakSet<Element>();
    const held = new Map<Element, Animation>(); // paused at their hidden starting frame until they scroll into view

    const reveal = new IntersectionObserver((entries) => {
      const hits = entries
        .filter((entry) => entry.isIntersecting)
        .sort((a, b) => (a.target.compareDocumentPosition(b.target) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
      const step = token("--rv-step", 70);
      hits.forEach((entry, index) => {
        const animation = held.get(entry.target);
        reveal.unobserve(entry.target);
        held.delete(entry.target);
        if (!animation) return;
        animation.effect?.updateTiming({ delay: Math.min(index, 5) * step });
        animation.onfinish = () => animation.cancel(); // release the element so hover lift etc. behave normally
        animation.play();
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.06 });

    const insideHeld = (el: Element) => {
      for (let node = el.parentElement; node; node = node.parentElement) if (held.has(node)) return true;
      return false;
    };

    const scan = () => {
      const y = token("--rv-y", 20);
      const duration = reduced ? 450 : token("--rv-dur", 0.8) * 1000;
      document.querySelectorAll<HTMLElement>(REVEAL).forEach((el) => {
        if (seen.has(el)) return;
        seen.add(el);
        if (el.closest(SKIP) || insideHeld(el)) return;
        if (el.getBoundingClientRect().top < window.innerHeight * 0.92) return; // already visible (or above): leave alone
        const animation = el.animate(
          reduced ? [{ opacity: 0 }, { opacity: 1 }] : [{ opacity: 0, transform: `translate3d(0, ${y}px, 0)` }, { opacity: 1, transform: "translate3d(0, 0, 0)" }],
          { duration, easing: "cubic-bezier(.2, .8, .2, 1)", fill: "both" },
        );
        animation.pause();
        held.set(el, animation);
        reveal.observe(el);
      });
    };

    // Content that streams in later (Suspense, filters, client lists) is picked up too.
    let frame = 0;
    const mutations = new MutationObserver((records) => {
      if (frame || !records.some((record) => Array.from(record.addedNodes).some((node) => node.nodeType === 1))) return;
      frame = requestAnimationFrame(() => { frame = 0; scan(); });
    });
    mutations.observe(document.getElementById("main") ?? document.body, { childList: true, subtree: true });
    scan();

    return () => {
      reveal.disconnect(); mutations.disconnect(); cancelAnimationFrame(frame);
      held.forEach((animation) => animation.cancel()); // never leave anything stuck invisible
    };
  }, [pathname]);

  return <div id="scroll-sentinel" aria-hidden="true" />;
}
