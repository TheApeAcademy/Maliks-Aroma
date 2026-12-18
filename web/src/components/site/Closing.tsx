"use client";

import { useEffect, useRef, useState } from "react";
import { TURN } from "./bottle";
import { useTheme } from "./theme";

/** 08 Why oil: "Less is luxury." over the dropper frame from the hero film. */
export function WhyOil() {
  return (
    <section id="why" className="wo" data-chapter="why" data-tone="dark" aria-labelledby="wo-title">
      <img className="wo-frame" src="/film/why-oil.webp" alt="" aria-hidden="true" loading="lazy" />
      <p className="v-mono wo-kick">Why oil</p>
      <h2 id="wo-title" className="wo-h">Less is <em>luxury.</em></h2>
      <p className="wo-lede">Oil sits close to the skin and keeps unfolding. An alcohol-free feel. One or two drops carry the whole day.</p>
      <dl className="wo-facts">
        <div><dt>8–12h+</dt><dd>On skin, with strong presence in the first hours and a refined, skin-close dry down.</dd></div>
        <div><dt>1–2</dt><dd>Drops is all it takes. Concentrated for longevity, not volume.</dd></div>
        <div><dt><em>Smooth</em></dt><dd>An alcohol-free feel. Skin-friendly application without a sharp dry down.</dd></div>
      </dl>
      <div className="wo-ritual">
        <div>
          <p className="v-mono wo-kick">The ritual</p>
          <p className="wo-three">Three points.<br /><em>No rubbing.</em></p>
        </div>
        <ol>
          <li><span className="v-mono">i.</span>The wrists</li>
          <li><span className="v-mono">ii.</span>Behind the ears</li>
          <li><span className="v-mono">iii.</span>Base of the neck</li>
        </ol>
      </div>
    </section>
  );
}

/** 09 The house: the founder story. No portrait yet, so the frame stays in place. */
export function Story() {
  const mode = useTheme();
  return (
    <section id="story" className="sy" data-chapter="story" data-tone={mode} aria-labelledby="sy-title">
      <figure className="sy-portrait">
        <div className="sy-frame" role="img" aria-label="Portrait of Malik, to come">
          <span className="v-mono">Portrait of Malik</span>
        </div>
        <figcaption className="v-mono"><span>Malik · Founder</span><span>London</span></figcaption>
      </figure>
      <div className="sy-text">
        <p className="v-mono sy-kick">The house</p>
        <h2 id="sy-title" className="sy-h">One name.<br /><em>One obsession.</em></h2>
        <p className="sy-p">Malik&apos;s Aroma began with a simple belief: a fragrance should be felt in the room before it is noticed on the skin. From a small London atelier, every oil is blended to be concentrated, long wearing and personal.</p>
        <p className="sy-p2">No crowded counters. No watered down sprays. Just oud, saffron, rose and amber, sealed under a gold crown.</p>
        <p className="sy-sig" aria-label="Signed, Malik">Malik</p>
        <a className="sy-visit" href="/story?explore">
          <img src="/design/boutique-entrance.jpg" alt="" loading="lazy" />
          <span>
            <span className="sy-visit-h">Visit the boutique, from anywhere.</span>
            <span className="v-link">Enter the 3D boutique <span aria-hidden="true">→</span></span>
          </span>
        </a>
      </div>
    </section>
  );
}

/** The offer: £30 set huge, the light bottle standing in front of it. */
export function Offer() {
  return (
    <section id="offer" className="of" data-tone="light" aria-labelledby="of-title">
      <div className="of-top v-mono"><span>The offer</span><span>44 oils · one price</span></div>
      <p className="of-price" aria-hidden="true">£30</p>
      <img className="of-bottle" src={TURN.dark[1]} alt="" aria-hidden="true" loading="lazy" />
      <i className="of-shadow" aria-hidden="true" />
      <h2 id="of-title" className="of-h">
        <span className="v-sr">£30. </span>Every oil. 12ml.<br /><em>Free UK delivery.</em>
      </h2>
      <div className="of-cta">
        <a href="#families" className="of-shop">Shop the house <span aria-hidden="true">→</span></a>
        <a href="/story?explore" className="v-link">Enter the 3D boutique <span aria-hidden="true">→</span></a>
      </div>
    </section>
  );
}

const LETTERS = [
  ["Strong, smooth and lasts for hours. The packaging makes it feel like a proper gift.", "A.K.", "London"],
  ["Ordered through WhatsApp and got help choosing the right scent. Really clean service.", "H.M.", "Manchester"],
  ["Black Cherry Noir is unreal. Sweet, smoky and different.", "S.R.", "Birmingham"],
  ["Malik Gold is fresh, warm and easy to wear every day.", "Y.A.", "Leicester"],
  ["Bought one as a gift and ended up ordering another for myself.", "F.D.", "London"],
];

/** 10 Letters: the five real reviews from maliksaroma.com, one large at a time. */
export function Letters() {
  const [i, setI] = useState(0);
  const touch = useRef<number | null>(null);
  const r = LETTERS[i];
  const go = (d: number) => setI((v) => (v + d + LETTERS.length) % LETTERS.length);
  return (
    <section id="letters" className="lt" data-chapter="letters" data-tone="dark" aria-labelledby="lt-title" aria-roledescription="carousel">
      <div className="lt-top v-mono"><span>10 · Letters</span><span>From maliksaroma.com</span></div>
      <h2 id="lt-title" className="lt-h">Words from those<br /><em>who wear it.</em></h2>
      <figure
        className="lt-quote"
        aria-live="polite"
        onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
        onTouchEnd={(e) => {
          if (touch.current == null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}
      >
        <span className="lt-mark" aria-hidden="true">“</span>
        <blockquote key={i}>{r[0]}</blockquote>
        <figcaption className="v-mono">
          <span role="img" aria-label="5 out of 5 stars">★★★★★</span> {r[1]} · {r[2]}
        </figcaption>
      </figure>
      <div className="lt-nav">
        <div className="lt-tabs" role="tablist" aria-label="Letters">
          {LETTERS.map((x, k) => (
            <button key={x[1] + k} type="button" role="tab" aria-selected={k === i} onClick={() => setI(k)}>
              <span className="v-mono">0{k + 1}</span>
              {x[1]} · {x[2]}
            </button>
          ))}
        </div>
        <span className="lt-count v-mono" aria-hidden="true">{i + 1} / 5 · Swipe for the next letter</span>
        <div className="lt-arrows">
          <button type="button" onClick={() => go(-1)} aria-label="Previous letter">←</button>
          <button type="button" onClick={() => go(1)} aria-label="Next letter">→</button>
        </div>
      </div>
    </section>
  );
}

/** Footer: the 3D boutique invitation, then the crown, newsletter, links. The form sends nothing yet, and says so. */
export function Footer() {
  const [done, setDone] = useState(false);
  const thanks = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (done) thanks.current?.focus();
  }, [done]);
  return (
    <footer className="ft" data-tone="dark">
      <a className="ft-invite" href="/story?explore">
        <img src="/design/boutique-real.jpg" alt="" loading="lazy" />
        <span className="v-mono ft-open">The 3D boutique · open day and night</span>
        <span className="ft-step">Step inside <em>the boutique.</em></span>
        <span className="ft-walk">Walk the store <span aria-hidden="true">→</span></span>
      </a>
      <div className="ft-grid">
        <div className="ft-brand">
          <img src="/brand/mark-alpha.png" alt="Malik's Aroma, London" width={56} height={51} />
          <p>Premium oud oils, refined for presence. Free UK delivery on every order.</p>
        </div>
        <form className="ft-news" onSubmit={(e) => { e.preventDefault(); setDone(true); }}>
          <label htmlFor="ft-email" className="ft-news-h">First to know when a new oil lands.</label>
          {done ? (
            <p ref={thanks} tabIndex={-1} role="status" className="ft-thanks">Sign-ups open soon. Your email was not saved, so please check back.</p>
          ) : (
            <div className="ft-field">
              <input id="ft-email" type="email" required placeholder="Your email" autoComplete="email" />
              <button type="submit">Join <span aria-hidden="true">→</span></button>
            </div>
          )}
        </form>
        <nav className="ft-links" aria-label="Footer">
          <a href="#house">Oils</a>
          <a href="#stand">The stand</a>
          <a href="#families">Families</a>
          <a href="#find">Find your scent</a>
          <a href="/story?explore">3D boutique</a>
          <a href="https://www.instagram.com/maliksaroma" target="_blank" rel="noreferrer">Instagram <span aria-hidden="true">↗</span></a>
        </nav>
      </div>
      <div className="ft-base v-mono"><span>© Malik&apos;s Aroma · London</span><span>Concept by Zebraish</span></div>
    </footer>
  );
}
