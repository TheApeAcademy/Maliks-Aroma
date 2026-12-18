// Product data taken from maliksaroma.com (44 oils). Every oil is 12ml for £30.
export type Family = "Signature Oud" | "Sweet & Warm" | "Dark & Bold" | "Floral & Elegant" | "Fresh & Bright" | "Soft & Clean";
export type Product = { id: string; name: string; family: Family; profile: string; description: string };

export const PRODUCTS: Product[] = [
 {
  "id": "aurora-mist",
  "name": "Aurora Mist",
  "family": "Fresh & Bright",
  "profile": "Fresh oud, citrus, amber, leather, musk",
  "description": "A bright aromatic opening with citrus, soft herbs and warm oud, settling into leather, musk and smoky vetiver."
 },
 {
  "id": "malik-gold",
  "name": "Malik Gold",
  "family": "Sweet & Warm",
  "profile": "Citrus, Mediterranean fruits, vanilla, amber, white musk",
  "description": "Radiant citrus and soft fruits wrapped in creamy vanilla, golden amber and clean musk."
 },
 {
  "id": "princess",
  "name": "Princess",
  "family": "Floral & Elegant",
  "profile": "Red berries, dry woods, lily, vanilla, amber, musk",
  "description": "A soft fruity floral scent with smooth vanilla and a warm woody musk finish."
 },
 {
  "id": "mufasa",
  "name": "Mufasa",
  "family": "Signature Oud",
  "profile": "Raspberry, oud, saffron, ambergris, sandalwood",
  "description": "A bold oud blend with sweet raspberry, saffron warmth and a smooth woody base."
 },
 {
  "id": "sakura",
  "name": "Sakura",
  "family": "Fresh & Bright",
  "profile": "Bergamot, passion fruit, peach, jasmine, caramel, white musk",
  "description": "Fruity, bright and smooth with soft florals, caramel warmth and a clean musky finish."
 },
 {
  "id": "black-cherry-noir",
  "name": "Black Cherry Noir",
  "family": "Dark & Bold",
  "profile": "Dark cherry, saffron, apricot, leather, smoked woods",
  "description": "A rich cherry scent with smoky woods, soft leather and a dark luxurious dry down."
 },
 {
  "id": "tonka-oud",
  "name": "Tonka Oud",
  "family": "Signature Oud",
  "profile": "Bergamot, saffron, rose, oud, amber, tonka, white musk",
  "description": "Smooth oud and rose with amber warmth, tonka sweetness and a refined musky base."
 },
 {
  "id": "adventure",
  "name": "Adventure",
  "family": "Signature Oud",
  "profile": "Oud wood, raspberry, saffron, incense, rose, leather, amberwood",
  "description": "A deep adventurous oud with smoky incense, soft rose, leather and sweet resinous warmth."
 },
 {
  "id": "shadow-man",
  "name": "Shadow Man",
  "family": "Dark & Bold",
  "profile": "Black orchid accord, spice, dark florals, chocolate, patchouli, incense",
  "description": "Dark, smooth and mysterious with rich florals, spice, amber and smoky sweetness."
 },
 {
  "id": "lamia",
  "name": "Lamia",
  "family": "Floral & Elegant",
  "profile": "Peach, apple blossom, pineapple blossom, rose, musk, patchouli",
  "description": "A soft fruity floral scent with a musky, lightly woody finish."
 },
 {
  "id": "layali",
  "name": "Layali",
  "family": "Signature Oud",
  "profile": "Saffron, nutmeg, oud, rose, amber, musk, sandalwood",
  "description": "Warm saffron and rose wrapped around oud, amber and creamy sandalwood."
 },
 {
  "id": "soft-powder",
  "name": "Soft Powder",
  "family": "Soft & Clean",
  "profile": "Aldehydes, iris, violet, heliotrope, white musk, vanilla",
  "description": "Clean, powdery and soft with creamy florals, white musk and gentle sweetness."
 },
 {
  "id": "vanilla-musk",
  "name": "Vanilla Musk",
  "family": "Soft & Clean",
  "profile": "Jasmine, rose, ylang ylang, violet, white musk, amber, vanilla",
  "description": "Smooth white florals with soft musk, amber and a warm vanilla finish."
 },
 {
  "id": "vanilla-tempest",
  "name": "Vanilla Tempest",
  "family": "Sweet & Warm",
  "profile": "Mandarin, peach, vanilla, musk, amber, caramel",
  "description": "Fruity sweetness with creamy vanilla, amber and a soft caramel musk dry down."
 },
 {
  "id": "nadeen",
  "name": "Nadeen",
  "family": "Sweet & Warm",
  "profile": "Blackcurrant, pear, iris, jasmine, praline, vanilla, tonka",
  "description": "A sweet elegant fragrance with juicy fruit, soft florals and a creamy praline vanilla base."
 },
 {
  "id": "star-fall",
  "name": "Star Fall",
  "family": "Sweet & Warm",
  "profile": "Litchi, raspberry, violet leaf, white rose, peony, jasmine, vanilla, musk",
  "description": "A soft fruity floral blend with rose, peony, vanilla and clean musk."
 },
 {
  "id": "timber-oud",
  "name": "Timber Oud",
  "family": "Signature Oud",
  "profile": "Cardamom, pink pepper, oud, sandalwood, patchouli, vetiver, amber",
  "description": "A woody oud with spice, sandalwood, earthy vetiver and warm amber sweetness."
 },
 {
  "id": "victorium",
  "name": "Victorium",
  "family": "Fresh & Bright",
  "profile": "Bergamot, blackcurrant, apple, lemon, pineapple, birch, oakmoss, musk",
  "description": "Fresh, fruity and woody with a confident clean finish."
 },
 {
  "id": "black-panther",
  "name": "Black Panther",
  "family": "Dark & Bold",
  "profile": "Pear, pink pepper, coffee, jasmine, almond, vanilla, patchouli",
  "description": "Dark coffee sweetness with florals, almond, vanilla and smooth woods."
 },
 {
  "id": "fortune-musk",
  "name": "Fortune Musk",
  "family": "Soft & Clean",
  "profile": "Aldehydic spice, rose, musk, amber, oud woods",
  "description": "Clean musk and soft rose with warm amber and a subtle oud woody base."
 },
 {
  "id": "noble-woman",
  "name": "Noble Woman",
  "family": "Floral & Elegant",
  "profile": "Almond, coffee, bergamot, tuberose, jasmine, rose, tonka, cacao, vanilla",
  "description": "A rich feminine blend with creamy florals, coffee, vanilla, cacao and soft woods."
 },
 {
  "id": "dolce-limone",
  "name": "Dolce Limone",
  "family": "Sweet & Warm",
  "profile": "Raspberry, orange, bergamot, strawberry, caramel, vanilla, musk",
  "description": "Playful sweetness with red fruits, citrus, caramel, vanilla and soft musk."
 },
 {
  "id": "white-musk",
  "name": "White Musk",
  "family": "Soft & Clean",
  "profile": "Lily, ylang ylang, jasmine, rose, violet, white musk, amber, vetiver, vanilla",
  "description": "Clean white musk with soft florals, warm amber and a smooth powdery finish."
 },
 {
  "id": "choulli-oud",
  "name": "Choulli Oud",
  "family": "Signature Oud",
  "profile": "Lemon, bergamot, rhum, neroli, sage, patchouli, benzoin, musk, vanilla, dry wood",
  "description": "Bright citrus and herbal warmth over patchouli, dry woods, vanilla and musk."
 },
 {
  "id": "arabian-rose",
  "name": "Arabian Rose",
  "family": "Floral & Elegant",
  "profile": "Saffron, Damask rose, patchouli, oud, amber",
  "description": "A rich rose oud with saffron warmth, patchouli depth and amber smoothness."
 },
 {
  "id": "sanctum-oud",
  "name": "Sanctum Oud",
  "family": "Signature Oud",
  "profile": "Saffron, apricot, citrus, Taif rose, patchouli, jasmine, caramel, oud, sandalwood, amber",
  "description": "A luxurious rose oud with fruit, caramel warmth, soft florals and a deep amber base."
 },
 {
  "id": "ruby-oud",
  "name": "Ruby Oud",
  "family": "Signature Oud",
  "profile": "Raspberry, pear, saffron, Bulgarian rose, orange blossom, oud, patchouli, amber, musk",
  "description": "Fruity rose oud with saffron, amber and a smooth musky finish."
 },
 {
  "id": "jazmine",
  "name": "Jazmine",
  "family": "Floral & Elegant",
  "profile": "Jasmine, sandalwood, soft musk, subtle amber",
  "description": "A smooth jasmine focused scent with creamy sandalwood and soft musky warmth."
 },
 {
  "id": "the-elect",
  "name": "The Elect",
  "family": "Dark & Bold",
  "profile": "Chestnut, sugar, lavender, sage, vanilla, smoke",
  "description": "Warm, sweet and smoky with lavender, sage and a vanilla dry down."
 },
 {
  "id": "white-oud",
  "name": "White Oud",
  "family": "Signature Oud",
  "profile": "Vanilla, white pepper, soft spices, creamy woods, subtle oud",
  "description": "A smooth creamy oud with soft spice, vanilla and polished woods."
 },
 {
  "id": "velorien",
  "name": "Velorien",
  "family": "Floral & Elegant",
  "profile": "Smooth floral, amber, musk, soft woods",
  "description": "Elegant and polished with soft florals, warm amber and a clean musky finish."
 },
 {
  "id": "pink-musk",
  "name": "Pink Musk",
  "family": "Soft & Clean",
  "profile": "Pink florals, clean musk, soft sweetness",
  "description": "A gentle clean musk with soft pink florals and a delicate sweet finish."
 },
 {
  "id": "dominion",
  "name": "Dominion",
  "family": "Fresh & Bright",
  "profile": "Fresh citrus, aromatic spice, clean woods, amber",
  "description": "Fresh, bold and clean with a masculine aromatic edge and warm woody base."
 },
 {
  "id": "fortitude",
  "name": "Fortitude",
  "family": "Fresh & Bright",
  "profile": "Fresh fruit, aquatic notes, amber woods, musk",
  "description": "Bright, fresh and confident with a smooth amber musky finish."
 },
 {
  "id": "black-tobacco",
  "name": "Black Tobacco",
  "family": "Dark & Bold",
  "profile": "Dark tobacco, spice, dry woods, amber",
  "description": "A deep tobacco scent with spice, woods and warm amber depth."
 },
 {
  "id": "golden-leaf-vanilla",
  "name": "Golden Leaf Vanilla",
  "family": "Sweet & Warm",
  "profile": "Tobacco leaf, vanilla, spice, amber, woods",
  "description": "Smooth tobacco and creamy vanilla with warm spice and soft woods."
 },
 {
  "id": "golden-boy",
  "name": "Golden Boy",
  "family": "Sweet & Warm",
  "profile": "Sweet fruit, amber, musk, soft woods",
  "description": "Warm, sweet and smooth with a golden amber musk finish."
 },
 {
  "id": "legacy-oud",
  "name": "Legacy Oud",
  "family": "Signature Oud",
  "profile": "Amber, oud, resin, woods, musk",
  "description": "A refined amber oud with resinous warmth and a smooth woody base."
 },
 {
  "id": "banana-oud",
  "name": "Banana Oud",
  "family": "Sweet & Warm",
  "profile": "Banana sweetness, oud, vanilla, amber",
  "description": "A playful sweet oud with creamy banana, vanilla and warm amber depth."
 },
 {
  "id": "lavender-oud",
  "name": "Lavender Oud",
  "family": "Signature Oud",
  "profile": "Lavender, oud, soft spice, amber, woods",
  "description": "Calm lavender blended with oud, soft spices and warm woods."
 },
 {
  "id": "sugar-rouge",
  "name": "Sugar Rouge",
  "family": "Sweet & Warm",
  "profile": "Saffron, sugar, amber, woods, musk",
  "description": "Sweet amber warmth with saffron, airy woods and a smooth musky finish."
 },
 {
  "id": "ghost-oud",
  "name": "Ghost Oud",
  "family": "Signature Oud",
  "profile": "Oud, smoke, dry woods, amber, musk",
  "description": "A smoky oud with dry woods, amber warmth and a ghostly smooth finish."
 },
 {
  "id": "african-oud",
  "name": "African Oud",
  "family": "Signature Oud",
  "profile": "Rich oud, earthy woods, amber, resin",
  "description": "Deep, earthy and resinous with a warm traditional oud character."
 },
 {
  "id": "nightshade-mirage",
  "name": "Nightshade Mirage",
  "family": "Dark & Bold",
  "profile": "Dark fruit, spice, woods, amber, musk",
  "description": "Mysterious, dark and smooth with fruit, spice and warm woody amber."
 }
];

export const FEATURED = ["malik-gold", "mufasa", "black-cherry-noir", "tonka-oud", "princess", "shadow-man", "aurora-mist", "sugar-rouge"]
  .map((id) => PRODUCTS.find((p) => p.id === id)!);

export const notesOf = (p: Product) => p.profile.split(", ").map((n) => n.charAt(0).toUpperCase() + n.slice(1));
