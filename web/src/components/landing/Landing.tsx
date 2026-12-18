"use client";

import Image from "next/image";
import Lenis from "lenis";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { FEATURED, PRODUCTS, notesOf, type Family } from "./catalogue";
import "./landing.css";

const BOTTLE = "/landing/bottle.jpg";
const SCENE = "/landing/scene.jpg";
const CROWN = "/landing/crown.png";

const FAMILIES: { name: Family; tone: string; line: string }[] = [
  { name: "Signature Oud", tone: "#d9b56f", line: "The heart of the house. Deep, resinous oud with saffron, rose and amber." },
  { name: "Sweet & Warm", tone: "#e0a260", line: "Vanilla, caramel and amber. Soft heat that lingers on the collar." },
  { name: "Dark & Bold", tone: "#c2574a", line: "Smoke, leather, tobacco and black fruit. Made for the evening." },
  { name: "Floral & Elegant", tone: "#d99aa8", line: "Rose, jasmine and lily over warm woods. Graceful, never quiet." },
  { name: "Fresh & Bright", tone: "#b9c97c", line: "Citrus, fruit and clean woods. Easy light for the daytime." },
  { name: "Soft & Clean", tone: "#d8cfc0", line: "White musk, iris and powder. Close to the skin and quietly clean." },
];

const MOODS: [string, string, Family][] = [
  ["Pure oud", "Classic, resinous, regal", "Signature Oud"],
  ["Sweet and warm", "Vanilla, caramel, amber", "Sweet & Warm"],
  ["Dark and smoky", "Leather, tobacco, night", "Dark & Bold"],
  ["Floral", "Rose, jasmine, lily", "Floral & Elegant"],
  ["Fresh and bright", "Citrus, fruit, daylight", "Fresh & Bright"],
  ["Soft and clean", "Musk, iris, powder", "Soft & Clean"],
];
const WHEN: [string, string][] = [["By day", "Work, errands, lunch"], ["After dark", "Dinner, events, date night"], ["Every day", "A signature you never skip"]];
const WHO: [string, string][] = [["For me", "My own signature"], ["A gift", "Gift-ready, for someone else"]];

// Real reviews from maliksaroma.com.
const REVIEWS = [
  { t: "Strong, smooth and lasts for hours. The packaging makes it feel like a proper gift.", n: "A.K. · London" },
  { t: "Ordered through WhatsApp and got help choosing the right scent. Really clean service.", n: "H.M. · Manchester" },
  { t: "Black Cherry Noir is unreal. Sweet, smoky and different.", n: "S.R. · Birmingham" },
  { t: "Malik Gold is fresh, warm and easy to wear every day.", n: "Y.A. · Leicester" },
  { t: "Bought one as a gift and ended up ordering another for myself.", n: "F.D. · London" },
];

const pad = (i: number) => String(i + 1).padStart(2, "0");

export function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const [navHidden, setNavHidden] = useState(false);
  const [bag, setBag] = useState(0);
  const [toast, setToast] = useState<string | null>(null);
  const [sel, setSel] = useState(0);
  const [fam, setFam] = useState<Family>("Signature Oud");
  const [step, setStep] = useState(0);
  const [mood, setMood] = useState<Family>("Signature Oud");
  const [when, setWhen] = useState(0);
  const [who, setWho] = useState(0);
  const [joined, setJoined] = useState(false);
  const qHead = useRef<HTMLHeadingElement>(null);
  const joinedRef = useRef<HTMLParagraphElement>(null);
  const firstStep = useRef(true);

  // Keep keyboard and screen reader users in place as the finder moves on.
  useEffect(() => {
    if (firstStep.current) { firstStep.current = false; return; }
    qHead.current?.focus({ preventScroll: true });
  }, [step]);
  useEffect(() => { if (joined) joinedRef.current?.focus({ preventScroll: true }); }, [joined]);

  // Smooth scroll, hiding nav, scroll reveals. All of it stands down under reduced motion.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let lenis: Lenis | null = null;
    let raf = 0;
    if (!reduce) {
      lenis = new Lenis({ lerp: 0.09, anchors: { offset: -72 } });
      const loop = (t: number) => { lenis?.raf(t); raf = requestAnimationFrame(loop); };
      raf = requestAnimationFrame(loop);
    }
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (Math.abs(y - last) > 6) { setNavHidden(y > last && y > 240); last = y; }
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    let io: IntersectionObserver | null = null;
    if (!reduce && "IntersectionObserver" in window) {
      el.classList.add("ma-js");
      io = new IntersectionObserver((entries) => {
        for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io?.unobserve(e.target); }
      }, { rootMargin: "0px 0px -8% 0px" });
      el.querySelectorAll(".ma-rv").forEach((n) => io?.observe(n));
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
      cancelAnimationFrame(raf);
      lenis?.destroy();
      el.classList.remove("ma-js");
    };
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  const add = (n: number, what: string) => { setBag((b) => b + n); setToast(`${what} added to your bag`); };

  const picked = FEATURED[sel];
  const family = FAMILIES.find((f) => f.name === fam)!;
  const famItems = PRODUCTS.filter((p) => p.family === fam);
  const pool = PRODUCTS.filter((p) => p.family === mood);
  const results = step < 3 ? [] : Array.from({ length: Math.min(3, pool.length) }, (_, i) => pool[(when * 2 + who + i) % pool.length]);

  const join = (e: FormEvent) => { e.preventDefault(); setJoined(true); };

  return (
    <div className="ma" ref={root}>
      <header className={`ma-nav${navHidden ? " is-hidden" : ""}`}>
        <a href="#top" className="ma-brand" aria-label="Malik's Aroma, back to top">
          <img src={CROWN} alt="" width={46} height={42} />
          <span className="ma-d">MALIK&apos;S AROMA</span>
        </a>
        <nav className="ma-links" aria-label="Main">
          <a className="ma-lab" href="#scents">Scents</a>
          <a className="ma-lab" href="#families">Families</a>
          <a className="ma-lab" href="#finder">Find your scent</a>
          <a className="ma-lab" href="#house">The house</a>
          <a className="ma-btn ma-btn-ghost ma-nav3d" href="/story">3D boutique</a>
          <a className="ma-btn ma-btn-gold ma-bag" href="#stand" aria-label={`Bag, ${bag} items`}>Bag · {bag}</a>
        </nav>
      </header>

      <main>
        {/* Film 01: hero. Scroll-scrubbed footage lands here. */}
        <section id="top" className="ma-film ma-hero" aria-label="Introduction">
          <p className="ma-lab ma-film-tag">Film 01 · gold flows through charred oud and forms the bottle<span className="ma-film-note" style={{ display: "block" }}>Scroll-scrubbed footage goes here</span></p>
          <div className="ma-hero-in">
            <div style={{ maxWidth: 980 }}>
              <p className="ma-lab">London atelier · Concentrated oud oils</p>
              <h1 className="ma-d">Crafted<br /><span className="ma-gold ma-it">for Presence.</span></h1>
            </div>
            <div className="ma-hero-side">
              <p className="ma-body">Concentrated 12ml oud oils from our London atelier. Long lasting, gift-ready, unmistakably yours.</p>
              <div><a className="ma-btn ma-btn-gold" href="#stand">Shop the collection</a></div>
            </div>
          </div>
        </section>

        <section id="scents" className="ma-section">
          <div className="ma-head ma-rv">
            <h2 className="ma-d ma-h2">The house<br />of <span className="ma-gold ma-it">oud.</span></h2>
            <p className="ma-body">Forty-four oils, one obsession. Bold oud, sweet warmth, smoky depth and clean elegance. These are the eight the house is known for.</p>
          </div>
          <div className="ma-split">
            <div className="ma-scene ma-rv">
              <Image src={SCENE} alt="A Malik's Aroma oil bottle with a gold domed cap, among oud wood, citrus, figs, amber resin and vanilla" width={1254} height={1254} sizes="(max-width: 900px) 100vw, 40vw" />
              <p className="ma-lab">Every oil · 12ml · £30</p>
            </div>
            <div className="ma-list">
              {FEATURED.map((p, i) => (
                <a key={p.id} href="#stand" className="ma-row ma-rv" onClick={() => setSel(i)}>
                  <span className="ma-d ma-row-num">{pad(i)}</span>
                  <span>
                    <span className="ma-d ma-row-name">{p.name}</span>
                    <span className="ma-row-prof">{p.profile}</span>
                  </span>
                  <span className="ma-lab">{p.family}</span>
                </a>
              ))}
            </div>
          </div>
        </section>

        {/* Film 02: the notes in slow motion. */}
        <section className="ma-film ma-notes" aria-label="The notes">
          <p className="ma-lab ma-film-tag">Film 02 · the notes, slow motion, one word each</p>
          <div className="ma-notes-words ma-rv">
            <span className="ma-d">Oud wood</span>
            <span className="ma-d ma-gold ma-it">Saffron</span>
            <span className="ma-d">Rose</span>
            <span className="ma-d ma-gold ma-it">Amber</span>
          </div>
          <p className="ma-film-note">Ends on a single drop that crowns and closes</p>
        </section>

        <section className="ma-section ma-crown">
          <div className="ma-crown-mark ma-rv">
            <img src={CROWN} alt="The Malik's Aroma gold crown mark" width={752} height={684} />
          </div>
          <div className="ma-crown-copy ma-rv">
            <p className="ma-lab">The mark</p>
            <h2 className="ma-d ma-h2">Worn like<br /><span className="ma-gold ma-it">a crown.</span></h2>
            <p className="ma-body">Every bottle carries the crown, struck in gold above the name. It is a promise kept in a single drop: the scent arrives before you do, and stays long after you leave the room.</p>
            <div className="ma-stats">
              <div><p className="ma-d">London</p><p className="ma-lab">The atelier</p></div>
              <div><p className="ma-d">44</p><p className="ma-lab">Oils in the house</p></div>
              <div><p className="ma-d">6</p><p className="ma-lab">Scent families</p></div>
            </div>
          </div>
        </section>

        {/* Film 03: through the crown and out into the boutique, resting at the stand. */}
        <section className="ma-film ma-store" aria-label="Into the boutique">
          <div className="ma-store-in ma-rv">
            <p className="ma-lab" style={{ color: "rgba(217,181,111,.75)" }}>Film 03 · into the crown, out into the boutique</p>
            <h2 className="ma-d ma-h2">Step inside<br /><span className="ma-gold ma-it">the house.</span></h2>
            <p className="ma-film-note" style={{ maxWidth: 520, lineHeight: 1.6 }}>The camera pushes through the crown on the counter, pulls back past shelves and arches, and comes to rest at the stand</p>
          </div>
        </section>

        <section id="stand" className="ma-section" style={{ paddingTop: 120 }}>
          <div className="ma-head ma-rv">
            <h2 className="ma-d ma-h2">The <span className="ma-gold ma-it">stand.</span></h2>
            <p className="ma-body">Tap a bottle. Every oil opens with its own notes, story and price.</p>
          </div>
          <div className="ma-film ma-stand3d">
            <div>
              <p className="ma-lab" style={{ color: "rgba(217,181,111,.85)" }}>Live 3D · the stand</p>
              <p className="ma-film-note">Drag to spin, tap a bottle to open it. The row below stands in for now.</p>
              <a className="ma-btn ma-btn-ghost" href="/story" style={{ marginTop: 24 }}>Walk the 3D boutique</a>
            </div>
          </div>
          <div className="ma-shelf" role="group" aria-label="Choose an oil">
            {FEATURED.map((p, i) => (
              <button key={p.id} type="button" className="ma-thumb" aria-pressed={sel === i} onClick={() => setSel(i)}>
                <Image src={BOTTLE} alt="" width={600} height={750} sizes="(max-width: 900px) 140px, 12vw" />
                <span className="ma-d">{p.name}</span>
              </button>
            ))}
          </div>
          <article className="ma-panel">
            <div className="ma-panel-img">
              <Image key={picked.id} className="ma-swap" src={BOTTLE} alt={`${picked.name} oil bottle with a gold domed cap`} width={600} height={750} sizes="(max-width: 900px) 100vw, 40vw" />
              <p className="ma-lab">3D bottle coming</p>
            </div>
            <div key={picked.id} className="ma-panel-copy ma-swap">
              <p className="ma-lab">{picked.family} · No. {pad(sel)}</p>
              <h3 className="ma-d" aria-live="polite">{picked.name}</h3>
              <p className="ma-body">{picked.description}</p>
              <div>
                <p className="ma-lab" style={{ color: "rgba(242,232,213,.6)" }}>The notes</p>
                <ul className="ma-chips">{notesOf(picked).map((n) => <li key={n}>{n}</li>)}</ul>
              </div>
              <div className="ma-buy">
                <div><p className="ma-d">£30</p><p className="ma-lab" style={{ marginTop: 4, color: "rgba(242,232,213,.6)" }}>12ml oil · free UK delivery</p></div>
                <button type="button" className="ma-btn ma-btn-gold" onClick={() => add(1, picked.name)}>Add to bag</button>
              </div>
            </div>
          </article>
        </section>

        <section id="families" className="ma-section ma-fams" style={{ ["--tone" as string]: family.tone }}>
          <div className="ma-rv">
            <p className="ma-lab">The six families</p>
            <h2 className="ma-d ma-h2" style={{ marginTop: 22 }}>Find your <span className="ma-it" style={{ color: family.tone }}>{family.name}.</span></h2>
          </div>
          <div className="ma-tabs" role="group" aria-label="Scent families">
            {FAMILIES.map((f) => (
              <button key={f.name} type="button" className="ma-chip" aria-pressed={f.name === fam} onClick={() => setFam(f.name)}
                style={{ ["--tone" as string]: f.tone }}>
                {f.name} · {PRODUCTS.filter((p) => p.family === f.name).length}
              </button>
            ))}
          </div>
          <p className="ma-body" style={{ margin: "0 0 44px", maxWidth: 620 }}>{family.line}</p>
          <div className="ma-grid" key={fam}>
            {famItems.map((p) => (
              <div className="ma-card ma-swap" key={p.id}>
                <i aria-hidden />
                <span className="ma-d">{p.name}</span>
                <p>{p.profile}</p>
                <span className="ma-lab ma-price">£30 · 12ml</span>
              </div>
            ))}
          </div>
        </section>

        <section id="finder" className="ma-section">
          <div className="ma-finder ma-rv">
            <div className="ma-finder-top">
              <p className="ma-lab">Find your scent</p>
              <p className="ma-lab" style={{ color: "rgba(242,232,213,.6)" }}>{step < 3 ? `Question ${step + 1} of 3` : `Three from ${mood}`}</p>
            </div>
            {step < 3 ? (
              <div key={step} className="ma-swap">
                <h2 className="ma-d" ref={qHead} tabIndex={-1}>{["What mood are you chasing?", "When will you wear it?", "Who is it for?"][step]}</h2>
                <div className="ma-opts">
                  {step === 0 && MOODS.map(([l, s, f]) => (
                    <button key={l} type="button" className="ma-chip ma-opt" onClick={() => { setMood(f); setStep(1); }}><span className="ma-d">{l}</span><small>{s}</small></button>
                  ))}
                  {step === 1 && WHEN.map(([l, s], i) => (
                    <button key={l} type="button" className="ma-chip ma-opt" onClick={() => { setWhen(i); setStep(2); }}><span className="ma-d">{l}</span><small>{s}</small></button>
                  ))}
                  {step === 2 && WHO.map(([l, s], i) => (
                    <button key={l} type="button" className="ma-chip ma-opt" onClick={() => { setWho(i); setStep(3); }}><span className="ma-d">{l}</span><small>{s}</small></button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="ma-swap">
                <h2 className="ma-d" ref={qHead} tabIndex={-1} style={{ marginBottom: 14 }}>Your <span className="ma-gold ma-it">three.</span></h2>
                <p className="ma-body" style={{ marginBottom: 40 }}>{mood} · {WHEN[when][0]} · {WHO[who][0]}</p>
                <div className="ma-results">
                  {results.map((r) => (
                    <div className="ma-result" key={r.id}>
                      <Image src={BOTTLE} alt="" width={600} height={600} sizes="(max-width: 900px) 100vw, 30vw" />
                      <div>
                        <span className="ma-d">{r.name}</span>
                        <p>{r.profile}</p>
                        <span className="ma-lab ma-price" style={{ marginTop: 6 }}>£30 · 12ml</span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="ma-actions">
                  <button type="button" className="ma-btn ma-btn-gold" onClick={() => add(results.length, "Your three")}>Add all three · £{results.length * 30}</button>
                  <button type="button" className="ma-btn ma-btn-ghost" onClick={() => setStep(0)}>Start again</button>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="ma-section ma-why">
          <div className="ma-head ma-rv">
            <h2 className="ma-d ma-h2">Less is<br /><span className="ma-it" style={{ color: "#8a6424" }}>luxury.</span></h2>
            <p className="ma-body">Oil sits close to the skin and keeps unfolding. An alcohol-free feel. One or two drops carry the whole day.</p>
          </div>
          <div className="ma-why-stats ma-rv">
            <div><p className="ma-d">8<span className="ma-dash">–</span>12h<span className="ma-dash">+</span></p><p>On skin, with strong presence in the first hours and a refined, skin-close dry down.</p></div>
            <div><p className="ma-d">1<span className="ma-dash">–</span>2</p><p>Drops is all it takes. Concentrated for longevity, not volume.</p></div>
            <div><p className="ma-d ma-it">Smooth</p><p>An alcohol-free feel. Skin-friendly application without a sharp dry down.</p></div>
          </div>
          <div className="ma-ritual ma-rv">
            <div><p className="ma-lab" style={{ color: "#7a5a22" }}>The ritual</p><h3 className="ma-d">Three points.<br />No rubbing.</h3></div>
            <ol>
              <li><span className="ma-d ma-it">i.</span><span className="ma-d">The wrists</span></li>
              <li><span className="ma-d ma-it">ii.</span><span className="ma-d">Behind the ears</span></li>
              <li><span className="ma-d ma-it">iii.</span><span className="ma-d">Base of the neck</span></li>
            </ol>
          </div>
        </section>

        <section id="house" className="ma-section ma-house">
          <div className="ma-portrait ma-lab ma-rv">Portrait of the founder</div>
          <div className="ma-house-copy ma-rv">
            <p className="ma-lab">The house</p>
            <h2 className="ma-d ma-h2">One name.<br /><span className="ma-gold ma-it">One obsession.</span></h2>
            <p className="ma-body">Malik&apos;s Aroma began with a simple belief: a fragrance should be felt in the room before it is noticed on the skin. From a small London atelier, every oil is blended to be concentrated, long wearing and personal.</p>
            <p className="ma-body" style={{ fontSize: 17, color: "rgba(242,232,213,.62)" }}>No crowded counters. No watered down sprays. Just oud, saffron, rose and amber, sealed under a gold crown.</p>
            <p className="ma-d ma-sign">Malik</p>
          </div>
        </section>

        <section className="ma-offer" aria-label="Offer">
          <div className="ma-offer-l ma-rv">
            <p className="ma-d ma-offer-big">£30</p>
            <div>
              <p className="ma-d" style={{ fontWeight: 700 }}>Every oil. 12ml.</p>
              <p className="ma-d ma-it">Free UK delivery.</p>
            </div>
          </div>
          <a className="ma-btn ma-btn-ink" href="#stand">Shop the house</a>
        </section>

        <section className="ma-section">
          <div className="ma-rv">
            <p className="ma-lab">Letters</p>
            <h2 className="ma-d ma-h2" style={{ fontSize: "clamp(48px, 5.6vw, 96px)", margin: "20px 0 64px" }}>Words from those<br /><span className="ma-gold ma-it">who wear it.</span></h2>
          </div>
          <div className="ma-reviews">
            {REVIEWS.map((r) => (
              <figure className="ma-review ma-rv" key={r.n}>
                <blockquote className="ma-d">&ldquo;{r.t}&rdquo;</blockquote>
                <figcaption className="ma-lab"><span role="img" aria-label="Five stars">★★★★★</span> · {r.n}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      </main>

      <footer className="ma-foot">
        <div className="ma-foot-top">
          <div className="ma-foot-brand">
            <img src={CROWN} alt="Malik's Aroma, London" width={752} height={684} />
            <p>Premium oud oils, refined for presence. Free UK delivery on every order.</p>
          </div>
          <form onSubmit={join}>
            {joined ? (
              <p className="ma-d ma-joined" role="status" tabIndex={-1} ref={joinedRef}>You&apos;re on the list.</p>
            ) : (<>
            <label htmlFor="ma-email" className="ma-d">First to know when a new oil lands.</label>
            {!joined && (
              <div>
                <input id="ma-email" type="email" required placeholder="Your email" autoComplete="email" />
                <button type="submit" className="ma-btn ma-btn-gold">Join</button>
              </div>
            )}
            </>)}
          </form>
          <nav aria-label="Footer">
            <a className="ma-lab" href="#scents">Scents</a>
            <a className="ma-lab" href="#families">Families</a>
            <a className="ma-lab" href="#finder">Find your scent</a>
            <a className="ma-lab" href="/story">3D boutique</a>
            <a className="ma-lab" href="https://www.instagram.com/maliksaroma" target="_blank" rel="noreferrer">Instagram</a>
          </nav>
        </div>
        <div className="ma-foot-base">
          <p>© Malik&apos;s Aroma · London</p>
          <p>Concept by Zebraish</p>
        </div>
      </footer>

      <div role="status" className="ma-toast-wrap">{toast && <div className="ma-toast">{toast}</div>}</div>
    </div>
  );
}
