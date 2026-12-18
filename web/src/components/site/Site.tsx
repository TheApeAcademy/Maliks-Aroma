"use client";

import { useEffect } from "react";
import { startEngine, stopEngine } from "./engine";
import { Hero } from "./Hero";
import { House } from "./House";
import { NotesCrown } from "./NotesCrown";
import { Nav } from "./Nav";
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
      <main>
        <Hero />
        <House />
        <NotesCrown />
      </main>
    </div>
  );
}
