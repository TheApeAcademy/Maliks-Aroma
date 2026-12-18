"use client";

import { useSyncExternalStore } from "react";
import { PRODUCTS, type Product } from "@/components/landing/catalogue";

/** The bag: oil id to quantity, kept in localStorage. Every oil is £30 for 12ml. */
export const PRICE = 30;
type Lines = Record<string, number>;
let lines: Lines = {};
let loaded = false;
let open = false;
let toast = "";
let gift = { on: false, note: "" };
let toastTimer: ReturnType<typeof setTimeout> | undefined;
const subs = new Set<() => void>();
let snap = { lines, open, toast, gift, count: 0 };

function emit() {
  const count = Object.values(lines).reduce((a, b) => a + b, 0);
  snap = { lines, open, toast, gift, count };
  try {
    localStorage.setItem("ma-bag", JSON.stringify(lines));
    localStorage.setItem("ma-gift", JSON.stringify(gift));
  } catch {}
  subs.forEach((f) => f());
}
function boot() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const v = JSON.parse(localStorage.getItem("ma-bag") || "{}");
    if (v && typeof v === "object") for (const [k, n] of Object.entries(v)) if (PRODUCTS.some((p) => p.id === k) && typeof n === "number" && n > 0) lines[k] = Math.min(9, Math.floor(n));
    const g = JSON.parse(localStorage.getItem("ma-gift") || "{}");
    if (g && typeof g === "object") gift = { on: g.on === true, note: typeof g.note === "string" ? g.note.slice(0, 300) : "" };
  } catch {}
  emit();
}

export const bag = {
  add(id: string, n = 1, say = true) {
    lines = { ...lines, [id]: Math.min(9, (lines[id] || 0) + n) };
    if (say) bag.say(`${byId(id)?.name ?? "Oil"} added to your bag`);
    emit();
  },
  addMany(ids: string[]) {
    const next = { ...lines };
    ids.forEach((id) => (next[id] = Math.min(9, (next[id] || 0) + 1)));
    lines = next;
    bag.say(`${ids.length} oils added to your bag`);
    emit();
  },
  set(id: string, n: number) {
    const next = { ...lines };
    if (n <= 0) delete next[id];
    else next[id] = Math.min(9, n);
    lines = next;
    emit();
  },
  clear() {
    lines = {};
    emit();
  },
  setGift(g: Partial<typeof gift>) {
    gift = { ...gift, ...g };
    emit();
  },
  setOpen(v: boolean) {
    open = v;
    emit();
  },
  say(msg: string) {
    toast = msg;
    clearTimeout(toastTimer);
    emit();
    toastTimer = setTimeout(() => {
      toast = "";
      emit();
    }, 2600);
  },
};

export const byId = (id: string): Product | undefined => PRODUCTS.find((p) => p.id === id);

export function useBag() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      boot();
      return () => subs.delete(f);
    },
    () => snap,
    () => snap,
  );
}
