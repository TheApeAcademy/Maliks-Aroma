"use client";

import { useEffect } from "react";
import { startEngine, stopEngine } from "./engine";
import { Hero } from "./Hero";
import { House } from "./House";
import { NotesCrown } from "./NotesCrown";
import { Stand } from "./Stand";
import { Families } from "./Families";
import { Finder } from "./Finder";
import { Footer, Letters, Offer, Story, WhyOil } from "./Closing";
import { Nav } from "./Nav";
import { BottleLayer } from "./BottleLayer";
import { BagDrawer } from "./BagDrawer";
import "./site.css";

export function Site() {
  useEffect(() => {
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
        <Stand />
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
