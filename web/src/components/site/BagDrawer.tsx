"use client";

import { useEffect, useRef } from "react";
import { PRICE, bag, byId, useBag } from "./bag";
import { TURN } from "./bottle";
import { holdScroll } from "./engine";

/** The bag: a drawer from the right on desktop, a sheet from the bottom on phones. Plus the site's toast. */
export function BagDrawer() {
  const { lines, open, toast, gift, count } = useBag();
  const panel = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);

  useEffect(() => {
    if (open) {
      opener.current = document.activeElement;
      closeBtn.current?.focus();
      document.documentElement.dataset.bag = "open";
      holdScroll(true);
    } else {
      delete document.documentElement.dataset.bag;
      holdScroll(false);
      (opener.current as HTMLElement | null)?.focus?.();
    }
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        bag.setOpen(false);
        return;
      }
      if (e.key !== "Tab" || !panel.current) return;
      const f = panel.current.querySelectorAll<HTMLElement>("button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled])");
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", k, true);
    return () => document.removeEventListener("keydown", k, true);
  }, [open]);

  const items = Object.entries(lines).map(([id, n]) => ({ p: byId(id)!, n })).filter((x) => x.p);
  const total = count * PRICE;

  return (
    <>
      <div className="bg-scrim" data-open={open ? "true" : "false"} onClick={() => bag.setOpen(false)} aria-hidden="true" />
      <div ref={panel} className="bg-panel" data-lenis-prevent role="dialog" aria-modal="true" aria-labelledby="bg-title" data-open={open ? "true" : "false"} hidden={!open}>
        <i className="bg-grip" aria-hidden="true" />
        <div className="bg-head">
          <h2 id="bg-title">Your bag <span className="v-mono">{count} {count === 1 ? "oil" : "oils"}</span></h2>
          <button ref={closeBtn} type="button" className="bg-close" onClick={() => bag.setOpen(false)} aria-label="Close the bag">✕</button>
        </div>
        {items.length === 0 ? (
          <div className="bg-empty">
            <p>Your bag is empty.</p>
            <a href="#house" className="v-link" onClick={() => bag.setOpen(false)}>Find an oil <span aria-hidden="true">→</span></a>
          </div>
        ) : (
          <>
            <ul className="bg-lines">
              {items.map(({ p, n }) => (
                <li key={p.id}>
                  <img src={TURN.light[2]} alt="" />
                  <div>
                    <p className="bg-name">{p.name}</p>
                    <p className="v-mono bg-meta">{p.family} · 12ml</p>
                    <div className="bg-qty" role="group" aria-label={`Quantity of ${p.name}`}>
                      <button type="button" onClick={() => bag.set(p.id, n - 1)} aria-label={`One fewer ${p.name}`}>−</button>
                      <span aria-live="polite">{n}</span>
                      <button type="button" onClick={() => bag.set(p.id, n + 1)} aria-label={`One more ${p.name}`} disabled={n >= 9}>+</button>
                    </div>
                  </div>
                  <div className="bg-right">
                    <p className="bg-price">£{n * PRICE}</p>
                    <button type="button" className="bg-remove" onClick={() => bag.set(p.id, 0)}>Remove<span className="v-sr"> {p.name}</span></button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="bg-foot">
              <label className="bg-gift">
                <input type="checkbox" checked={gift.on} onChange={(e) => bag.setGift({ on: e.target.checked })} />
                This is a gift · add a handwritten note
              </label>
              {gift.on && (
                <textarea className="bg-note" maxLength={160} rows={2} placeholder="Your note, in a few words" value={gift.note} onChange={(e) => bag.setGift({ note: e.target.value })} aria-label="Gift note" />
              )}
              <dl className="bg-sum">
                <div><dt>Subtotal</dt><dd>£{total}</dd></div>
                <div><dt>UK delivery</dt><dd>Free</dd></div>
                <div className="bg-total"><dt>Total</dt><dd>£{total}</dd></div>
              </dl>
              <a className="bg-checkout" href="/checkout">Checkout · £{total}</a>
              <button type="button" className="bg-wa" disabled title="The WhatsApp link is still to come">Or order on WhatsApp</button>
            </div>
          </>
        )}
      </div>
      <div className="v-toast-wrap" role="status">{toast && <div className="v-toast">{toast}</div>}</div>
    </>
  );
}
