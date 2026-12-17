/**
 * Everything brand-specific in the story lives here, so the same experience can be re-skinned for
 * another perfume house: name, mark, colours, chapter copy, scent moods and the credit line.
 * Copy is demo text until the client supplies their own.
 */
export const brand = {
  name: "Malik's Aroma",
  wordmark: "MALIK'S AROMA",
  /** Gold mark on black (blended with "screen", so the black disappears). */
  mark: "/brand/mark.webp",
  colors: { ink: "#f4ede4", gold: "#e8c787", night: "#0b0909" },
  tagline: "Perfume oils",
  chapters: [
    { id: "house", number: "01", label: "The house", title: "The house,", italic: "of oud.", body: "Every bottle in this room was poured by hand." },
    { id: "stand", number: "02", label: "The stand", title: "Grown,", italic: "not made.", body: "A prestige stand carved like a tree, its branches holding the rarest oils." },
    { id: "walls", number: "03", label: "The walls", title: "Every drop,", italic: "a memory.", body: "Two hundred oils, arranged like a library of moments." },
    { id: "scent", number: "04", label: "Find your scent", title: "Choose", italic: "yours.", body: "Three moods. One of them is you." },
    { id: "collection", number: "05", label: "The collection", title: "The collection,", italic: "turned by hand.", body: "Every oil in the house, one turn away." },
  ],
  notes: ["Oud", "Saffron", "Amber", "Leather", "Rose", "Musk", "Vanilla", "Sandalwood"],
  moods: [
    { id: "after-dark", name: "After Dark", line: "Smoke, amber, a door left open.", tint: [0.98, 0.64, 0.44], exposure: 0.62 },
    { id: "floral", name: "Floral", line: "Rose at dawn, petals on stone.", tint: [1.08, 0.9, 0.96], exposure: 1.02 },
    { id: "fresh", name: "Fresh", line: "Morning air, citrus, clean linen.", tint: [0.9, 1.0, 1.12], exposure: 1.1 },
  ],
  ending: { line: "Step inside.", explore: "Explore the boutique" },
  /** Shown on the Zebraish showcase build; set to null for the client's own site. */
  credit: "Experience by Zebraish" as string | null,
};

export type Brand = typeof brand;
