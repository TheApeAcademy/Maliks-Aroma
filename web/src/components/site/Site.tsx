"use client";

import { useEffect } from "react";
import { startEngine, stopEngine } from "./engine";
import { Hero } from "./Hero";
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
      </main>
    </div>
  );
}
