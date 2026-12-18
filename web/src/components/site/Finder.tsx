"use client";

import { useEffect, useRef, useState } from "react";
import { bag } from "./bag";
import { TURN } from "./bottle";
import { FAMILIES, oilsOf } from "./Families";
import { useTheme } from "./theme";

const MOODS = [["Pure oud", "Classic, resinous, regal"], ["Sweet and warm", "Vanilla, caramel, amber"], ["Dark and smoky", "Leather, tobacco, night"], ["Floral", "Rose, jasmine, lily"], ["Fresh and bright", "Citrus, fruit, daylight"], ["Soft and clean", "Musk, iris, powder"]];
const WHEN = [["By day", "Work, errands, lunch"], ["After dark", "Dinner, events, date night"], ["Every day", "A signature you never skip"]];
const WHO = [["For me", "My own signature"], ["A gift", "Gift-ready, for someone else"]];
const QS = ["What mood are you chasing?", "When will you wear it?", "Who is it for?"];

/** 07 Find your scent: three questions, three real oils from that family (same pick as the first site). */
export function Finder() {
  const [step, setStep] = useState(0);
  const [ans, setAns] = useState<number[]>([]);
  const [added, setAdded] = useState(false);
  const head = useRef<HTMLHeadingElement>(null);
  const prev = useRef(0);
  const mode = useTheme();

  useEffect(() => {
    if (prev.current === step) return;
    prev.current = step;
    head.current?.focus({ preventScroll: true });
  }, [step]);

  const lists = [MOODS, WHEN, WHO];
  const done = step >= 3;
  const fam = done ? FAMILIES[ans[0]] : null;
  const pool = fam ? oilsOf(fam.name) : [];
  const res = done ? [0, 1, 2].map((i) => pool[(ans[1] * 2 + ans[2] + i) % pool.length]) : [];
  const pick = (i: number) => {
    setAns((a) => [...a.slice(0, step), i]);
    setStep((s) => s + 1);
    setAdded(false);
  };

  return (
    <section id="find" className="fd" data-chapter="find" data-tone={mode} aria-labelledby="fd-q">
      <div className="fd-left">
        <p className="v-mono fd-kick">Find your scent</p>
        <p className="fd-title">Three questions.<br /><em>Three oils.</em></p>
        <ol className="fd-prog">
          {["Mood", "When", "For"].map((q, i) => (
            <li key={q} data-on={i === step ? "true" : "false"}>
              <span className="v-mono">0{i + 1}</span>
              {q}
              {i < step && <b> · {lists[i][ans[i]][0]}</b>}
            </li>
          ))}
        </ol>
      </div>
      <div className="fd-right">
        {!done ? (
          <>
            <p className="v-mono fd-qno">Question {step + 1} of 3</p>
            <h2 id="fd-q" ref={head} tabIndex={-1} className="fd-q">{QS[step]}</h2>
            <ul className="fd-opts" data-step={step}>
              {lists[step].map((o, i) => (
                <li key={o[0]}>
                  <button type="button" onClick={() => pick(i)}>
                    <span className="fd-opt">{o[0]}</span>
                    <span className="fd-sub">{o[1]}</span>
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
              ))}
            </ul>
            {step > 0 && <button type="button" className="fd-back v-mono" onClick={() => setStep((s) => s - 1)}>← Back</button>}
          </>
        ) : (
          <>
            <p className="v-mono fd-qno">Three from {fam!.name} · {WHEN[ans[1]][0]} · {WHO[ans[2]][0]}</p>
            <h2 id="fd-q" ref={head} tabIndex={-1} className="fd-q">Your <em>three.</em></h2>
            <ul className="fd-res">
              {res.map((p, i) => (
                <li key={p.id + i}>
                  <img src={(mode === "dark" ? TURN.dark : TURN.light)[(i * 8 + 2) % 24]} alt="" loading="lazy" />
                  <p className="fd-rname">{p.name}</p>
                  <p className="fd-rprof">{p.profile}</p>
                  <p className="v-mono fd-rprice">£30 · 12ml</p>
                </li>
              ))}
            </ul>
            <div className="fd-act">
              <button type="button" className="v-btn" disabled={added} onClick={() => { bag.addMany(res.map((p) => p.id)); setAdded(true); }}>
                {added ? "Added · all three are in your bag" : "Add all three · £90"}
              </button>
              <button type="button" className="v-link fd-again" onClick={() => { setStep(0); setAns([]); setAdded(false); }}>Start again</button>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
