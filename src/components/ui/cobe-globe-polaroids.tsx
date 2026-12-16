import createGlobe, { type Globe } from "cobe";
import Image from "next/image";
import { type CSSProperties, useEffect, useRef } from "react";
import { COVERED_EVENT, pageCovered } from "@/utils/covered";

/*
 * a slowly turning globe (cobe) with polaroids pinned to places. adapted
 * from Efe's "cobe globe polaroids" component: no tailwind, no remote
 * pictures, and it rests when it can't be seen.
 *
 * where cobe 2's markers are on screen comes two ways:
 * - with css anchor positioning, cobe puts a 1px anchor named
 *   `--cobe-<id>` at each marker and sets `--cobe-visible-<id>` on :root
 *   while the marker faces us; each polaroid hangs off its anchor.
 * - without it, the same projection cobe uses is worked out here every
 *   frame and written onto the polaroids as left/top and opacity.
 *
 * drag turns it (sideways freely, up and down a little; on touch screens
 * only sideways drags, so the page still scrolls); it also turns by
 * itself, unless motion is turned down. it's all picture (hidden from
 * screen readers): say the places in words beside it. nothing runs while
 * it's off screen or the tab is hidden, nor, with motion turned down,
 * between drags. cobe only ever runs in effects, so the server
 * renders just the empty frame.
 */

export interface PolaroidMarker {
  /** a css-safe name: letters, digits, dashes */
  id: string;
  /** [latitude, longitude] in degrees */
  location: [number, number];
  image: string;
  caption: string;
  /** degrees */
  rotate: number;
}

const THETA = 0.25; // how far it's tipped towards us
const THETA_RANGE = 0.45; // how far a drag may tip it either way
const RADIUS = 0.8; // cobe's globe radius, in its own units

/** cobe 2's lat/long to a point on the unit sphere */
function onSphere([lat, lng]: [number, number]): [number, number, number] {
  const r = (lat * Math.PI) / 180;
  const a = (lng * Math.PI) / 180 - Math.PI;
  const c = Math.cos(r);
  return [-c * Math.cos(a), Math.sin(r), c * Math.sin(a)];
}

/** where a point lands on a square canvas (0 to 1 across and down), and
 * whether it faces us: cobe 2's own sums, for a globe with no offset,
 * scale, flattening or marker elevation */
function project(
  p: [number, number, number],
  phi: number,
  theta: number,
): { x: number; y: number; front: boolean } {
  const [sx, sy, sz] = p.map((v) => v * RADIUS);
  const x = Math.cos(phi) * sx + Math.sin(phi) * sz;
  const z = Math.cos(phi) * sz - Math.sin(phi) * sx;
  const b = Math.cos(theta) * sy - Math.sin(theta) * z;
  return {
    x: (x + 1) / 2,
    y: (1 - b) / 2,
    front:
      Math.sin(theta) * sy + Math.cos(theta) * z >= 0 ||
      Math.hypot(x, b) >= RADIUS,
  };
}

/** the turn (phi) that puts a longitude in the middle, facing us */
const facing = (lng: number) => (3 * Math.PI) / 2 - (lng * Math.PI) / 180;

export function GlobePolaroids({
  markers,
  speed = 0.0025,
  className,
}: {
  markers: readonly PolaroidMarker[];
  /** radians a frame when turning by itself */
  speed?: number;
  className?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const box = host.current;
    const el = canvas.current;
    if (!box || !el) return;

    // anchor positioning, where the browser has it (the server can't know)
    const anchored = CSS.supports("position-anchor: --a");
    if (anchored) box.dataset.anchored = "";
    markers.forEach((m, i) => {
      const pin = pins.current[i];
      if (!pin || !anchored) return;
      pin.style.setProperty("position-anchor", `--cobe-${m.id}`);
      pin.style.setProperty("--shown", `var(--cobe-visible-${m.id}, 0)`);
    });

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const points = markers.map((m) => onSphere(m.location));
    let globe: Globe | null = null;
    let raf = 0;
    let seen = false;
    let size = 0;
    // start just short of the first place, so it turns into view
    let phi = markers.length ? facing(markers[0].location[1]) - 0.5 : 0;
    let theta = THETA;
    let drag: { x: number; y: number; phi: number; theta: number } | null =
      null;

    const place = () => {
      if (anchored) return;
      points.forEach((p, i) => {
        const pin = pins.current[i];
        if (!pin) return;
        const at = project(p, phi, theta);
        pin.style.left = `${(at.x * 100).toFixed(2)}%`;
        pin.style.top = `${(at.y * 100).toFixed(2)}%`;
        if (at.front) pin.dataset.front = "";
        else delete pin.dataset.front;
      });
    };

    const frame = () => {
      raf = 0;
      if (!globe) return;
      if (!drag && !still.matches) phi += speed;
      globe.update({ phi, theta });
      place();
      // only keep going while something turns it; otherwise this frame
      // was a one-off (a resize, the first draw) and the loop rests
      if (running() && (drag || !still.matches))
        raf = requestAnimationFrame(frame);
    };
    // (under a modal, the life board, it rests as in a hidden tab)
    const running = () => seen && !document.hidden && !pageCovered();
    const wake = () => {
      if (!raf && globe && running()) raf = requestAnimationFrame(frame);
    };
    const nap = () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    };

    const start = (width: number) => {
      size = width;
      globe = createGlobe(el, {
        devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
        width,
        height: width,
        phi,
        theta,
        dark: 0,
        diffuse: 1.5,
        mapSamples: 16000,
        mapBrightness: 9,
        baseColor: [1, 1, 1],
        markerColor: [0.4, 0.6, 0.9],
        glowColor: [0.94, 0.93, 0.91],
        markerElevation: 0,
        markers: markers.map((m) => ({
          location: m.location,
          size: 0.03,
          id: m.id,
        })),
        opacity: 0.75,
      });
      place();
      el.dataset.ready = "";
      wake();
    };

    const sized = new ResizeObserver(([entry]) => {
      const width = Math.round(entry?.contentRect.width ?? 0);
      if (!width || width === size) return;
      if (!globe) start(width);
      else {
        size = width;
        globe.update({ width, height: width });
        wake();
      }
    });
    sized.observe(el);

    const watch = new IntersectionObserver(([entry]) => {
      seen = !!entry?.isIntersecting;
      if (running()) wake();
      else nap();
    });
    watch.observe(box);
    const shown = () => (running() ? wake() : nap());
    document.addEventListener("visibilitychange", shown);
    document.addEventListener(COVERED_EVENT, shown);
    // motion turned back up: start turning again
    still.addEventListener("change", wake);

    // dragging: sideways turns it, up and down tips it a little
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      drag = { x: e.clientX, y: e.clientY, phi, theta };
      el.setPointerCapture(e.pointerId);
      el.dataset.dragging = "";
      wake();
    };
    const move = (e: PointerEvent) => {
      if (!drag) return;
      phi = drag.phi + (e.clientX - drag.x) / 160;
      theta = Math.max(
        THETA - THETA_RANGE,
        Math.min(THETA + THETA_RANGE, drag.theta + (e.clientY - drag.y) / 400),
      );
      // with motion turned down the loop may be idle between drags
      wake();
    };
    const up = () => {
      drag = null;
      delete el.dataset.dragging;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);

    return () => {
      nap();
      sized.disconnect();
      watch.disconnect();
      document.removeEventListener("visibilitychange", shown);
      document.removeEventListener(COVERED_EVENT, shown);
      still.removeEventListener("change", wake);
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      globe?.destroy();
      delete el.dataset.ready;
      delete box.dataset.anchored;
      for (const pin of pins.current) {
        if (!pin) continue;
        for (const name of ["position-anchor", "--shown", "left", "top"])
          pin.style.removeProperty(name);
        delete pin.dataset.front;
      }
      // cobe wraps the canvas in a div of its own; put it back as it was
      const wrap = el.parentElement;
      if (wrap && wrap !== box) {
        box.insertBefore(el, wrap);
        wrap.remove();
      }
    };
  }, [markers, speed]);

  return (
    <div
      ref={host}
      className={`globe${className ? ` ${className}` : ""}`}
      aria-hidden="true"
    >
      <canvas ref={canvas} className="globe-canvas" />
      {markers.map((m, i) => (
        <div
          key={m.id}
          ref={(node) => {
            pins.current[i] = node;
          }}
          className="globe-pin"
          style={{ "--rotate": `${m.rotate}deg` } as CSSProperties}
        >
          <Image src={m.image} alt="" width={60} height={60} />
          <span>{m.caption}</span>
        </div>
      ))}
    </div>
  );
}
