"use client";

import { useEffect } from "react";
import { startEngine, stopEngine } from "./engine";
import { Hero } from "./Hero";
import { House } from "./House";
import { NotesCrown } from "./NotesCrown";
import { Families } from "./Families";
import { Finder } from "./Finder";
import { Footer, Letters, Offer, Story, WhyOil } from "./Closing";
import { Nav } from "./Nav";
import { BottleLayer } from "./BottleLayer";
import { BagDrawer } from "./BagDrawer";
import "./site.css";

export function Site() {
  useEffect(() => {
    // Always open on the hero: the browser would otherwise put a reload back where the visitor last was.
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    if (!location.hash) window.scrollTo(0, 0);
    startEngine();
    return stopEngine;
  }, []);
  return (
    <div className="v">
      <a href="#house" className="v-skip">Skip to the oils</a>
      <Nav />
      <BottleLayer />
      <main>
        <Hero />
        <House />
        <NotesCrown />
        <Families />
        <Finder />
        <WhyOil />
        <Story />
        <Offer />
        <Letters />
      </main>
      <Footer />
      <BagDrawer />
    </div>
  );
}
