# Malik's Aroma: the experience brief

Hi Claude. This is the full picture of what we are building, what already exists, and what the visitor should feel from the first frame to the last. It describes the experience and the flow, not the styling. The look is yours to design. Make it something people stop and stare at.

## What this is

A landing site for Malik's Aroma, a London perfume-oil house (concentrated 12ml oud oils, £30 each, free UK delivery, 44 oils in six families). It is also our studio's showcase: we will pitch this exact experience to other luxury perfume brands, so it has to feel like a new standard, not a nicer template.

Current live build (our first pass, use it for content and structure, not as the bar): https://malikaroma.vercel.app
Real brand site with all product data: https://maliksaroma.com

## The core idea: film and page take turns

The site is a hybrid. It alternates between two kinds of moments:

- **Film moments.** Full-screen cinematic footage (AI video and 3D renders) cut into frames and scrubbed by scroll. The visitor's scroll is the playhead: scroll down and the film plays forward, scroll up and it rewinds. The section pins to the screen while its film plays, then releases.
- **Page moments.** Designed, interactive website sections with real content, real layout and micro-interactions, between the films.

The magic is in the seams. A visitor should never feel a hard cut from "video" to "website". Each film should hand off into the page and each page should hand into the next film, so it reads as one continuous piece. Design those hand-offs. They matter more than any single section.

Techniques we expect to use (pick what serves the design): pin and scrub, the last frame of a film holding as the background while the page content rises over it, the page dissolving into the first frame of the next film, an element in the page (a word, the crown, a bottle) scaling up until it becomes the next film, matched colour and light at every seam, text that types or reveals in sync with the footage, and parallax layers sitting over the film.

## The journey, moment by moment

### 1. Hero (film). Final footage is in `hero/hero-flow_FINAL_10s.mp4`.
The visitor lands on darkness: a gold-collared glass dropper above very dark, charred agarwood. A single heavy drop of molten gold swells, falls in slow motion, hits the wood, and then really flows: one glossy stream travelling along the cracks with weight and momentum. The camera settles on a wide, calm frame with the gold river running through the black wood and open dark space in the middle. 10 seconds, 1280x720, 24fps, scrubbed by scroll. First and last frames are in `hero/` as stills.
- **The bottle is NOT in the video. It is a live 3D object.** At the end of the flow, the 3D Malik's bottle arrives in that open space (rising from the gold, forming, or descending: your call). Because it is 3D and not baked into the footage, it can stay with the visitor after the hero releases: the video scrolls away, the bottle remains on the page and travels into the next section. Design around that bottle as a persistent character on the page.
- Headline: "Crafted for Presence." with the line "Concentrated 12ml oud oils from our London atelier. Long lasting, gift-ready, unmistakably yours." and a way into the shop. Decide how the words live with the film: from the first frame, revealed as the gold moves, or landing with the bottle.
- **Hand-off out:** the last frame (gold river on black wood) holds as the hero releases, while the 3D bottle carries the visitor into the first page moment.
- Earlier attempts (`hero/hero-Veo-attempt-*`) are kept only to show what not to do: the gold spreads into a net and the bottle pops in.

### 2. The house of oud (page)
An introduction to the oils: the eight signature oils (Malik Gold, Mufasa, Black Cherry Noir, Tonka Oud, Princess, Shadow Man, Aurora Mist, Sugar Rouge), each with name, family and notes. Copy: "Forty-four oils, one obsession." Each oil should be tappable and lead to its detail at the stand.

### 3. The notes (film). Footage done: `notes/notes-8_FINAL_10s.mp4`
One continuous 10 second shot (1280x720, 24 fps, 240 frames). The camera glides left to right through black, past eight ingredients floating in golden dust, one at a time. It will be cut into frames and scrubbed by scroll, so each note can hold on screen as long as the scroll wants. Order and rough centre time in the clip:
1. **Oud** (charred wood chips, smoke), about 0.4s
2. **Amber** (glowing resin), about 2.1s
3. **Musk** (ivory silk bloom), about 2.9s
4. **Vanilla** (pods and flowers), about 4.6s
5. **Rose** (red rose, falling petals), about 5.4s
6. **Saffron** (red-orange threads), about 6.3s
7. **Jasmine** (white blossoms), about 7.9s
8. **Sandalwood** (golden shavings, wood haze), about 9.6s

These are the eight most common notes across the 44 oils. One word per ingredient, tied to it on screen as it passes. Design how the words arrive and leave, and anything that sits alongside (for example which oils carry that note).
- **Hand-off in:** from the oils page into the first ingredient (oud).
- **Hand-off out:** the film ends on near-black after the sandalwood, which leads into the crown in the next section. Design that transition.
- `notes/notes-8_contact-sheet.jpg` shows the whole film at a glance.

### 4. The crown (page)
A short, beautiful moment about the mark: Malik's gold crown logo. Copy direction: every bottle carries the crown; the scent arrives before you do and stays after you leave the room. Plus: London (the atelier), 44 oils, 6 scent families.
- **Hand-off out (important):** the crown is the doorway. Scrolling pushes into the crown until it fills the screen and we go through it.

### 5. Into the boutique (film). Rendered in 3D by us.
We come out of the crown and find that it is the gold logo on the front of the shop counter. The camera keeps pulling back: counter, shelves, arches, the whole boutique as a slow visual tour. No storefront, no doors. A few lines of text can float through. The camera comes to rest in front of the perfume stand, and the film ends.
- References in folder 3: the store interior and the tiered stand. Folder 6 shows our own 3D boutique, which is what this film will be rendered from: same counter, arches, shelves, niches and stand.

### 6. The stand (live 3D, the end point of the story)
The last frame of the store film matches the live 3D stand exactly, so the film hands straight into something the visitor can touch. They spin or drag the stand and tap any bottle. Every bottle opens its own panel: the bottle large in 3D, slowly rotating, draggable to turn, with name, family, the notes, description, price (£30, 12ml, free UK delivery) and add to bag. On desktop the info sits beside the bottle; on phones it slides up as a sheet. We are building the 3D stand and bottle ourselves; design the frame, the selector, the panel, and how a tapped bottle travels from the stand into the panel.
- Reference in folder 3: the interactive shelf video (tap a bottle, it zooms, info appears).

### 7. After the stand: the website opens up (all page moments)
The story ends at the stand. Everything after is the shop and the brand, designed, interactive and rich:
- **The six families:** Signature Oud (13), Sweet & Warm (9), Dark & Bold (6), Floral & Elegant (6), Fresh & Bright (5), Soft & Clean (5). Switching family changes the world around the oils, not just a filter.
- **Find your scent:** a short quiz (mood, when you wear it, who it is for) that ends in three real oils from the catalogue, addable to the bag.
- **Why oil:** 8 to 12+ hours on skin, 1 to 2 drops, alcohol-free feel, and the ritual: wrists, behind the ears, base of the neck. Do not rub. "Less is luxury."
- **The house:** the founder story with a portrait. Concept copy is fine.
- **The offer:** £30, every oil 12ml, free UK delivery.
- **Reviews:** five real reviews from maliksaroma.com (A.K. London, H.M. Manchester, S.R. Birmingham, Y.A. Leicester, F.D. London).
- **Footer:** crown, newsletter, links, Instagram.

### 8. The 3D boutique (optional)
We also have a walkable real-time 3D version of the store. It stays as an optional experience behind a clear "3D boutique" entry (nav, stand area and footer). Later it becomes a full shoppable 3D store. Design the entry point so it feels like an invitation, not a footnote.

## Global feel
- The page is the product. Every scroll should feel intentional: things arrive, settle and leave with purpose.
- Bold, confident typography that still reads as luxury.
- No gimmicks that feel cheap: no custom circle cursor, no "enter with sound" gate. Sound, if any, is off by default behind a small toggle.
- Navigation: slim, gets out of the way while scrolling down, comes back on scroll up.
- Phones get the same story, rethought for the thumb, not shrunk.
- Respect reduced motion: films become still frames and reveals simply appear.

## What exists, and who does what
- **We produce:** the hero film (done, see `hero/`), the notes film (done, see `notes/`), the 3D bottle, the store film and the live 3D stand and bottle. Leave clearly framed slots for these, with the hand-offs designed around them.
- **You design:** everything else, plus how each film moment enters and exits, what text lives on top of the films, and every page moment.
- **Assets in folder 5:** crown logo (on black), the bottle photo from the real site (every product currently uses this one photo; the bottle reads "MALIK'S FRAGRANCE"), and the full 44-oil catalogue as JSON.
- **Facts:** use only product names, notes, prices, claims and reviews from the real site. The founder story and the crown blurb may be concept copy.

## Files in this folder
- `hero/`: the FINAL hero flow video plus its first and last frames, and two earlier failed attempts for contrast
- `notes/`: the FINAL 8-notes film, its first and last frames, and a contact sheet
- `our-3d-boutique/`: screenshots of our own real-time 3D store, live at https://malikaroma.vercel.app/story. The store film and the 3D stand come from this model
- `brand/`: crown logo on black, the bottle photo from maliksaroma.com (plus a crop), and the 44-oil catalogue as JSON
- `store-interior.jpg`, `prestige-stand.jpg`: the store and stand direction
- The live landing page source is in `web/src/components/landing/`
