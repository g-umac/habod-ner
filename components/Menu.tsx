"use client";

import { useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { MENU } from "@/lib/menu";

const CATS = Object.keys(MENU);

export default function Menu() {
  const [active, setActive] = useState(0);
  const tabsRef = useRef<HTMLDivElement>(null);

  const select = (i: number, focus = false) => {
    setActive(i);
    if (focus) {
      const btn = tabsRef.current?.children[i] as HTMLButtonElement | undefined;
      btn?.focus();
      btn?.scrollIntoView({ inline: "nearest", block: "nearest" });
    }
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowRight") select((active + 1) % CATS.length, true);
    if (e.key === "ArrowLeft") select((active - 1 + CATS.length) % CATS.length, true);
  };

  const reduce = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const tilt = (e: PointerEvent<HTMLElement>) => {
    if (reduce()) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    el.style.transform = `rotateY(${x * 14}deg) rotateX(${-y * 14}deg) translateZ(6px)`;
  };
  const untilt = (e: PointerEvent<HTMLElement>) => {
    e.currentTarget.style.transform = "";
  };

  return (
    <>
      <div className="tabs" role="tablist" ref={tabsRef} onKeyDown={onKey}>
        {CATS.map((c, i) => (
          <button
            key={c}
            role="tab"
            id={`tab-${i}`}
            aria-selected={i === active}
            aria-controls="menu-panel"
            tabIndex={i === active ? 0 : -1}
            onClick={() => select(i)}
          >
            {c}
          </button>
        ))}
      </div>
      <div className="grid" id="menu-panel" role="tabpanel" aria-labelledby={`tab-${active}`}>
        {MENU[CATS[active]].map((d) => (
          <article className="item" key={d.name} onPointerMove={tilt} onPointerLeave={untilt}>
            <div className="top">
              <h3>{d.name}</h3>
              <span className="price">{d.price}</span>
            </div>
            <p>{d.desc}</p>
            {d.tag && <span className="tag">{d.tag}</span>}
          </article>
        ))}
      </div>
      <p className="note">Beispielpreise – es gelten die aktuellen Preise im Laden.</p>
    </>
  );
}
