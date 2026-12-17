# Malik's Aroma 3D boutique: plan

## Decisions (locked with Banks)

| Topic | Decision |
|---|---|
| Store | Copy `reference/store-interior.jpg` exactly. Only signage and products change: Malik's Aroma branding, perfumes instead of chocolates |
| Prestige stand | Copy `reference/prestige-stand.jpg` exactly, face-like knots and pale wood included. For the most expensive perfumes only |
| Brand | Malik's Aroma, real brand and real products, plus extra bottles to fill the room |
| Scope | Full build, no pitch cut. Everything interactive |
| Machine | Banks's HP on Ubuntu (Blender 5.3.1, Intel HD 520 graphics). Heavy lighting bakes run in the cloud session |

## Pipeline

| Stage | What | Status |
|---|---|---|
| 0. Setup | HP tools installed, repo created and cloned | Done |
| 1. Reference breakdown | Both images measured into `blender/config/*.json` | Done |
| 2. Blockout | Python builds the full store and stand; walkable in the browser | **Done, waiting for Banks's approval** |
| 3. Exact copying | Trunk detail via camera projection of the photo, store materials (travertine, burgundy marble, fluting, bronze, lacquer, glass), bottles modelled from Malik's real products | Next |
| 4. Lighting and bake | Coves, downlights, backlit arch and niches, LED strips, pendants; Cycles bakes lightmaps | |
| 5. Export and optimise | Compressed GLBs and KTX2 textures, progressive loading | Pipeline already in place |
| 6. Interaction | Spin the prestige stand, pick up any bottle, animated product info, display cases open, guided tour along the floor rivers | |
| 7. QA and delivery | Browser tests, independent review, private link, 60 second video for the client | Tests in place |

## How the measurements were taken

The store render was reversed out of its perspective: horizon at 560 px, ~80 degree lens, camera 1.8 m high.
That gives a room of 5.3 m x 7.2 m with a 3.95 m ceiling, and every arch, niche, counter and floor river position follows from it.
The stand photo is scaled from the stump (1100 px = 1.15 m).

Anything the images cannot show is marked `inferred` in the configs: the entrance side of the store, the front halves
of the side alcoves, the back of the stand. Those are educated choices, open to change.

## Open items for Banks

1. **Approve the blockout** (layout, proportions, stand placement in the middle of the shop).
2. **Malik's products.** The site could not be reached from the cloud session. Either approve site access from the
   Claude app on a computer, or send screenshots of product pages: names, notes, prices, bottle photos.
3. **Logo.** The sign uses placeholder lettering until the real logo file is supplied.
