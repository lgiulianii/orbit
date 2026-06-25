import { useRef, useState } from "react";

type Props = { onComplete: () => void };

/** iOS-style slide-to-confirm. Drag the thumb to the right edge to stop releasing. */
export function SlideToStop({ onComplete }: Props) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [x, setX] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [done, setDone] = useState(false);
  const startXRef = useRef(0);
  const startPosRef = useRef(0);

  const THUMB = 44;

  function maxX() {
    const w = trackRef.current?.clientWidth ?? 0;
    return Math.max(0, w - THUMB - 4);
  }

  function onPointerDown(e: React.PointerEvent) {
    if (done) return;
    (e.target as Element).setPointerCapture(e.pointerId);
    setDragging(true);
    startXRef.current = e.clientX;
    startPosRef.current = x;
  }
  function onPointerMove(e: React.PointerEvent) {
    if (!dragging) return;
    const dx = e.clientX - startXRef.current;
    const next = Math.max(0, Math.min(maxX(), startPosRef.current + dx));
    setX(next);
  }
  function onPointerUp() {
    if (!dragging) return;
    setDragging(false);
    const m = maxX();
    if (m > 0 && x >= m * 0.85) {
      setX(m);
      setDone(true);
      setTimeout(onComplete, 180);
    } else {
      setX(0);
    }
  }

  const progress = (() => {
    const m = maxX();
    return m > 0 ? Math.min(1, x / m) : 0;
  })();

  return (
    <div
      ref={trackRef}
      className="relative h-12 w-full overflow-hidden rounded-full select-none"
      style={{ background: "#182045" }}
    >
      {/* fill */}
      <div
        className="absolute inset-y-0 left-0 rounded-full"
        style={{ width: x + THUMB + 4, background: "#E4B486", transition: dragging ? "none" : "width 200ms" }}
      />
      {/* hint */}
      <div
        className="pointer-events-none absolute inset-0 grid place-items-center text-[12px] font-bold uppercase tracking-[0.14em] text-white"
        style={{ opacity: 1 - progress * 1.4 }}
      >
        slide to stop releasing
      </div>
      {/* thumb */}
      <div
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        className="absolute top-1/2 grid h-11 w-11 -translate-y-1/2 cursor-grab place-items-center rounded-full bg-white shadow-md active:cursor-grabbing"
        style={{ left: x + 2, transition: dragging ? "none" : "left 200ms", touchAction: "none" }}
        role="slider"
        aria-label="Slide to stop releasing"
        aria-valuenow={Math.round(progress * 100)}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#182045" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 12h14" /><path d="M13 6l6 6-6 6" />
        </svg>
      </div>
    </div>
  );
}
