# Malik's Aroma: build handoff

This is the whole redesign, handed off for building. The design is finished. Each section below lists its design boards, how it behaves and which assets it uses. Read `design/README.md` first: its rules (real facts only, sound off, no custom cursor, reduced motion, the nav hides on scroll down, phones rethought for the thumb) still apply.

- **Live design canvas:** https://claude.ai/artifact/P4sCE36BYd5rsuFyzbgzLU. Open the "v3 · 3D bottle" page, which is the final direction. Pages v1 and v2 are history.
- **Board files:** `design/v3/*.dc.html`, one file per board, plus `design/v3/canvas.json` for the board titles, positions and the notes beside each row. They are HTML/CSS with a small script, and the exact layouts, sizes, colours and copy are in them. Images in them point at `/_blob/<id>`; `design/v3/asset-map.json` maps each one to its file in this repo.
- **Already built:** the boutique-to-stand section, at `/stand` (`web/src/components/stand/`). Reuse it as is (see section 06).

## The system

| | Light | Dark |
|---|---|---|
| Page | `#f2efe9` (porcelain) | `#0b0b0b` |
| Ink | `#121212` | `#f4f1ea` |
| Muted | `#5e5b55` | `rgba(244,241,234,.66–.7)` |
| Hairline | `rgba(18,18,18,.14)` | `rgba(244,241,234,.18)` |

- **Type:** Instrument Serif for display, Inter Tight (300/400/500) for UI and body, Geist Mono for small labels. All three are self-hosted in `web/src/app/stand/fonts/`, so reuse them and don't use Google Fonts at build time.
- **Gold:** only in the materials (bottle, crown, dust), never in the UI. The single exception is a 6px gold point on panel labels.
- **Finish:** hairlines, text links with →, and film grain (SVG feTurbulence at opacity .08–.14, soft-light on dark and multiply on light).
- **Light and dark:** both modes exist. There's a toggle in the nav, and the default follows the system.
- **Nav:** hides on scroll down and returns on scroll up. Chapter labels (00 Presence, 01 House, 02 Notes, 03 Crown, 04 Boutique, 05 Stand) run along the top in mono.

## Page order (one scroll)

`00 Hero` → `01 House` → `02 Notes` → `03 Crown` → `04 Boutique` → `05 Stand` → `06 Families` → `07 Find your scent` → `08 Why oil` → `09 The house (story)` → `The offer` → `10 Letters` → `Footer`. The bag drawer and checkout are separate, after these.

---

### 00 · Hero: the film, then the bottle
**Boards:** `V3Hero1`–`V3Hero13`, plus the live prototype `V3BottleMoment`. Phone: `V3PhoneHeroPour`, `V3PhoneHeroLand`.

1. **0–10 s, the film.** `design/hero/hero-flow_FINAL_10s.mp4` (gold drop on charred wood), scrubbed by scroll. Extract the frames for scrubbing. "Crafted *for*" arrives word by word (`V3Hero2`–`V3Hero4`).
2. **The dive.** The film's last frame scales from 1× to 3.4×, centred on the dark space above the wood, while it blurs (0→10px) and its brightness goes to 0. The wood is completely gone before the bottle appears.
3. **The pour.** `/design/bottle/fill/00–07.webp` is our render of the real bottle filling, with a gold stream from above. Each frame is 1.5× the bottle's height, with the bottle in the bottom two thirds.
4. **The cap drops.** `fill/08–11`, with ease-in like gravity.
5. **Light blooms.** A radial gold glow plus a thin horizontal flare across the screen at cap height, decaying over about 0.6 s.
6. **A fast double turn.** `/design/bottle/dark/00–23.webp` cycled twice, with a small hop and a little motion blur.
7. **It lands** about 7° tilted, bigger than the house bottle (342×743 at 1440 wide). "Presence." comes in, then the sub copy and the two CTAs (`V3Hero11`).
8. **On scroll:** the bottle straightens to 0°, grows to 396×860 and centres while the page crossfades to porcelain and the frames crossfade from `dark/NN` to `light/NN`. "Forty-four oils, *one obsession.*" comes in around it (`V3Hero12`, `V3Hero13`). It's the same bottle that sits on the house page.

All timings are in `V3BottleMoment.dc.html`, in the function `renderVals`.

### 01 · House of oud
**Boards:** `V3HouseLight`, `V3HouseDark`. Phone: `V3PhoneHouse`.
- Drag the bottle to turn it (24 frames, `light/` or `dark/` by mode), with a reflection under it and the angle shown on a small dial.
- Below it is the spec row: Pure oil · 12ml · 8–12h · London.
- Then "The eight signatures": a list of eight real oils. A row expands to show the description, Add to bag and "See it at the stand →".

### 02 · Notes: your film, scrubbed by scroll
**Boards:** `V3NotesLive` (live: drag, wheel or Play), the stills `V3NoteK1`–`K8` and `V3NoteX1`–`X2`, the way in `V3NoteIn1`–`In2`, the way out `V3NoteOut1`–`Out2`. Phone: `V3PhoneNotes`.
- **Film:** `design/notes/notes-8_FINAL_10s.mp4`, one continuous 10 s shot. `/design/notes/00–59.webp` are every 4th frame (t = i × 4/24 s), which is fine for the design. For the build, extract all frames.
- **Labels:** each note's word rides its ingredient as a floating label. A hairline drops to a gold point on the ingredient. The word tightens in as it enters from the right and fades as it leaves on the left, so it stays as long as the scroll holds it. The ingredient tracks (screen positions over time) and the label maths are in `V3NotesLive.dc.html`.
- **Below each word:** "In N of our 44 oils" and three of those oils. Compute both from `catalogue.ts`.
- **Notes rail:** the 8 notes along the bottom; tapping one jumps there.
- **Way in, from the house:** the oils list falls away, the bottle grows and the oud shows through the glass under "Inside every drop, *eight notes.*"
- **Way out, into the crown:** the film's last near-black frame. Its gold dust gathers into the crown. In light mode the dark then opens outward from the crown to porcelain.

### 03 · Crown
**Boards:** `V3CrownLight`, `V3CrownDark`, `V3CrownPush`. Phone: `V3PhoneCrown`.
- `/design/crown-3d.png` with "It arrives before you, *and stays after you leave.*" and the row London · 44 · 6.
- Then scroll pushes the camera through the crown into the boutique (`V3CrownPush`).

### 04–05 · Boutique to stand: already built
**Code:** `web/src/app/stand/` and `web/src/components/stand/`. Preview: `/stand`.
- **The move:** the camera starts tight on the Malik's sign, pulls straight back high over the store, comes down a slope to eye level across the room, then walks up to the stand. The background goes out of focus (the depth-of-field option in `PostFX`).
- **The stand:** drag to turn it. Tap a bottle and the real Malik's bottle (`/models/malik-bottle.glb`) lifts off, grows beside a panel showing name, family, notes, £30 · 12ml · free UK delivery and Add to bag. All 47 bottles carry real oils.
- **Join it into the scroll:** mount `StandExperience` as the section after the crown, instead of as its own page.
  - Today it reads `window.scrollY` over its own page height: `onScroll` in `StandExperience.tsx` sets `standState.target`. Drive `standState.target` from the section's own progress instead (0 when its top meets the viewport top, 1 at its end, with the same 0.9 hold at the end), and give the section the same height as `.st-scroll` (640vh).
  - Pin the canvas while the section is in view, and stop rendering it when it's out of view.
  - The crown push hands straight into its first frame, tight on the sign. The stand's last frame then hands off to Families.
  - Move its nav, bag count and toast into the site's shared nav and bag.

### 06 · The six families
**Boards:** `V3Families` (live), `V3FamDark`, `V3FamFloral`, `V3FamFresh`. Phone: `V3PhoneFamilies`.
Switching family changes the whole world around the oils:

| Family | Background | Ingredient frame (`/design/notes/`) |
|---|---|---|
| Signature Oud | `#0c0907` | `01` (oud) |
| Sweet & Warm | `#170d05` | `24` (vanilla) |
| Dark & Bold | `#050404` | `53` (smoke and sandalwood) |
| Floral & Elegant | `#12070a` | `32` (rose) |
| Fresh & Bright | `#eef0e6`, a daylight world | none: use the light bottle |
| Soft & Clean | `#f3efea`, a daylight world | none: use the light bottle |

- Each family lists every real oil in it, with its notes and £30.
- Selecting an oil turns the bottle and shows the oil beside it with Add to bag and "At the stand →".

### 07 · Find your scent
**Boards:** `V3Finder` (live), `V3FinderQ2`, `V3FinderResult`. Phone: `V3PhoneFinder`.
- Three questions: mood (6 options mapping to the families), when (by day / after dark / every day), who it's for (me / a gift).
- The result is three real oils from that family, picked the same way as today's `Landing.tsx`: `pool[(when*2 + who + i) % pool.length]`.
- Then "Add all three · £90" and "Start again".

### 08 · Why oil
**Board:** `V3WhyOil`. Phone: `V3PhoneWhyOil`.
- "Less is *luxury.*" set huge over the dropper frame from the hero film (about 1.6 s in).
- Then 8–12h+, 1–2 drops, and Smooth.
- Then the ritual: three points, no rubbing (wrists, behind the ears, base of the neck).

### 09 · The house: the founder story
**Board:** `V3House`. Phone: `V3PhoneStory`.
- A portrait frame on the left. **There's no photo yet**, so leave the frame in place.
- Concept copy from the current site, the signature "Malik", and a small invitation into the 3D boutique.

### The offer
**Board:** `V3Offer`. Phone: `V3PhoneOffer`.
- "£30" set at about 700px, with the light bottle standing in front of it.
- Then "Every oil. 12ml. *Free UK delivery.*", "Shop the house →" and "Enter the 3D boutique →".

### 10 · Letters
**Board:** `V3Reviews` (live). Phone: `V3PhoneOffer` (lower half).
- The five real reviews from maliksaroma.com (already in `Landing.tsx`), one large at a time, with tabs and arrows.

### Footer
**Board:** `V3Footer`. Phone: `V3PhoneFooter`.
- A full-width "Step inside *the boutique.*" invitation over `/design/store-blur.jpg`, opening the walkable 3D store at `/story?explore`.
- Then the crown, the newsletter form, links, Instagram, and "© Malik's Aroma · London" with "Concept by Zebraish".

### Bag and checkout
**Boards:** `V3BagDrawer` (live), `V3Checkout`, `V3Confirmed`. Phone: `V3PhoneBag`, `V3PhoneCheckout`, `V3PhoneConfirmed`.
- **Bag:** a drawer from the right on desktop and a bottom sheet on phones. Each line has quantity steppers and Remove, then a gift note option, Subtotal, "UK delivery: Free", Total, "Checkout · £N" and "Or order on WhatsApp".
- **Checkout:** one page with Contact, Delivery (UK, address by postcode) and Payment, and the order summary beside it.
- **Confirmed:** "Thank *you.*" with the bottle.
- **Still to decide with the client:** the payment provider and the WhatsApp number. Apple Pay and the card fields are placeholders until then. Until checkout is live, the bag can hand off to the current shop.

## Data
Use the 44 real oils in `web/src/components/landing/catalogue.ts` (name, family, profile, description; every oil is £30 for 12ml). Never use the demo names baked into the GLB product slots; the stand code already swaps them.

## Assets in this repo
- `web/public/design/bottle/dark|light/00–23.webp`: our render of the real bottle turning in 15° steps, starting at −25°. Use `dark` on dark pages and `light` on light ones; the glass refracts its page colour.
- `web/public/design/bottle/fill/00–11.webp`: the bottle filling, then capped.
- `web/public/design/bottle/outline-path.txt`: the bottle's silhouette as an SVG path (viewBox 0 0 506 1100).
- `web/public/design/notes/00–59.webp`, `crown-3d.png`, `store-blur.jpg`.
- `web/public/models/malik-bottle.glb`: the real bottle in 3D (used by the stand close-up).

## Still open
- Founder portrait photo.
- Payment provider and WhatsApp link.
- The gold reads dark amber while the bottle fills in the hero. To brighten it, lower the oil's absorption and re-render. The scripts are in `design/render/` and run with Blender's `bpy` module (pip `bpy`, Cycles on CPU):
  - `malik_bottle.py` renders the 24-frame turntables.
  - `hero_fill.py` renders the fill and cap frames.
  - `export_bottle.py` writes `malik-bottle.glb`.
