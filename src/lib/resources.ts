/**
 * Chapter "Learn" cards: one everyday Karachi example and up to 3 FREE, LEGAL resources per chapter.
 *
 * Every link here was opened and checked (HTTP 200, right page) on 8 Dec 2026 by the BoardBrain class reviews.
 * Rules: people choose these links, the AI never invents them; no textbook mirrors or pirated PDFs.
 * Chapters are matched by keywords in the chapter name, so a new chapter simply shows no card until one is added here.
 */

export type ResourceKind = "simulation" | "video" | "reading" | "tool";

export interface Resource {
  title: string;
  url: string;
  kind: ResourceKind;
  /** "Urdu" when the page itself is in Urdu. */
  lang?: string;
}

interface Entry {
  level: "matric" | "inter" | "both";
  subject: string;
  match: RegExp;
  example?: string;
  links: Resource[];
}

const phet = (slug: string, title: string): Resource => ({ title: `PhET: ${title}`, url: `https://phet.colorado.edu/en/simulations/${slug}`, kind: "simulation" });

const ENTRIES: Entry[] = [
  // ---------- Physics ----------
  {
    level: "matric",
    subject: "Physics",
    match: /^(kinematics?|motion|one.dimensional motion)$/i,
    example: "A bus leaving a stop on Shahrah-e-Faisal speeds up: that is acceleration. Its speedometer shows speed only; velocity also needs the direction.",
    links: [{ title: "Khan Academy: One-dimensional motion", url: "https://www.khanacademy.org/science/physics/one-dimensional-motion", kind: "video" }],
  },
  {
    level: "inter",
    subject: "Physics",
    match: /two dimension|projectile/i,
    example: "A fielder's throw from the boundary flies furthest when thrown at about 45°: the horizontal and vertical motions work independently.",
    links: [phet("projectile-motion", "Projectile Motion")],
  },
  {
    level: "both",
    subject: "Physics",
    match: /dynamic|force|newton/i,
    example: "When a bus brakes suddenly, passengers lurch forward: their bodies keep moving because of inertia (Newton's first law).",
    links: [
      { title: "PhET: Forces and Motion Basics (Urdu)", url: "https://phet.colorado.edu/sims/html/forces-and-motion-basics/latest/forces-and-motion-basics_ur.html", kind: "simulation", lang: "Urdu" },
    ],
  },
  {
    level: "matric",
    subject: "Physics",
    match: /turning|moment|equilibrium/i,
    example: "A door handle is fixed far from the hinge, so a small push gives a big turning effect (moment = force × perpendicular distance).",
    links: [phet("balancing-act", "Balancing Act")],
  },
  {
    level: "matric",
    subject: "Physics",
    match: /pressure/i,
    example: "Water at the bottom of a rooftop tank pushes harder than at the top, because liquid pressure increases with depth (P = ρgh).",
    links: [phet("under-pressure", "Under Pressure")],
  },
  {
    level: "both",
    subject: "Physics",
    match: /work|energy|power/i,
    example: "Carrying a bucket of water up the stairs stores gravitational potential energy; if it falls, that energy becomes kinetic energy.",
    links: [phet("energy-skate-park-basics", "Energy Skate Park Basics")],
  },
  {
    level: "matric",
    subject: "Physics",
    match: /propert(y|ies) of matter|density|deformation/i,
    example: "A steel nail sinks in a bucket of water but a steel ship floats: what matters is the average density of the whole object.",
    links: [phet("density", "Density")],
  },
  {
    level: "both",
    subject: "Physics",
    match: /oscillat|harmonic|shm|wave|sound/i,
    example: "A swing's time period depends on the length of its ropes, not on who sits on it: mass is not in T = 2π√(L/g).",
    links: [phet("pendulum-lab", "Pendulum Lab"), phet("wave-on-a-string", "Wave on a String")],
  },
  {
    level: "both",
    subject: "Physics",
    match: /optic|mirror|lens|reflect|refract|light/i,
    example: "Car side mirrors are convex: they show a wider area, but objects look smaller and further away than they really are.",
    links: [phet("geometric-optics", "Geometric Optics"), { title: "Physics Classroom: Reflection and mirrors", url: "https://www.physicsclassroom.com/tutorial/reflection-and-mirrors", kind: "reading" }],
  },
  {
    level: "matric",
    subject: "Physics",
    match: /electrostat|static/i,
    example: "A plastic comb rubbed in dry hair picks up small bits of paper: rubbing moved electrons, so the comb is charged.",
    links: [phet("coulombs-law", "Coulomb's Law")],
  },
  {
    level: "inter",
    subject: "Physics",
    match: /electrostat|capacit/i,
    example: "A camera flash charges a capacitor for a second, then dumps all that stored energy into the bulb in a flash.",
    links: [phet("capacitor-lab-basics", "Capacitor Lab Basics")],
  },
  {
    level: "both",
    subject: "Physics",
    match: /current electricity|circuit|resist/i,
    example: "Home lights are wired in parallel, so when one bulb fuses the others stay on, and each gets the full 220 V.",
    links: [phet("circuit-construction-kit-dc", "Circuit Construction Kit: DC")],
  },
  {
    level: "both",
    subject: "Physics",
    match: /induction|electromagnet|faraday|transformer/i,
    example: "A bicycle dynamo spins a magnet inside a coil; the changing magnetic field induces the current that lights the lamp.",
    links: [phet("faradays-law", "Faraday's Law")],
  },
  {
    level: "inter",
    subject: "Physics",
    match: /alternating|a\.?c\.? circuit/i,
    links: [phet("circuit-construction-kit-ac", "Circuit Construction Kit: AC")],
  },
  {
    level: "both",
    subject: "Physics",
    match: /nuclear|radioactiv|atomic & nuclear/i,
    example: "Karachi's K-2 and K-3 nuclear power units produce electricity from the energy released when uranium nuclei split (fission).",
    links: [
      phet("build-a-nucleus", "Build a Nucleus"),
      { title: "Karachi Nuclear Power Plant (Wikipedia)", url: "https://en.wikipedia.org/wiki/Karachi_Nuclear_Power_Plant", kind: "reading" },
    ],
  },

  // ---------- Chemistry ----------
  {
    level: "both",
    subject: "Chemistry",
    match: /atom/i,
    links: [{ title: "PhET: Build an Atom (Urdu)", url: "https://phet.colorado.edu/sims/html/build-an-atom/latest/build-an-atom_ur.html", kind: "simulation", lang: "Urdu" }],
  },
  {
    level: "matric",
    subject: "Chemistry",
    match: /state|matter/i,
    example: "Ice in a glass of water melts but the temperature stays at 0 °C until it has all melted: the heat goes into breaking the solid apart.",
    links: [phet("states-of-matter-basics", "States of Matter: Basics")],
  },
  {
    level: "both",
    subject: "Chemistry",
    match: /solution|molar|colloid/i,
    example: "Two spoons of sugar in one glass of nimbu pani is more concentrated than one spoon: same volume, more solute.",
    links: [phet("molarity", "Molarity")],
  },
  {
    level: "both",
    subject: "Chemistry",
    match: /acid|base|salt/i,
    example: "Lemon juice is acidic and soap water is basic; an antacid tablet neutralises extra stomach acid.",
    links: [phet("ph-scale", "pH Scale")],
  },
  {
    level: "both",
    subject: "Chemistry",
    match: /environment/i,
    example: "Smoke from traffic and factories traps heat and pollutes the air, one reason Karachi's heatwaves feel worse in crowded areas.",
    links: [phet("greenhouse-effect", "Greenhouse Effect")],
  },
  {
    level: "inter",
    subject: "Chemistry",
    match: /gas/i,
    example: "Tyre pressure rises on a hot Karachi afternoon: at fixed volume, gas pressure goes up with temperature.",
    links: [phet("gas-properties", "Gas Properties")],
  },
  {
    level: "inter",
    subject: "Chemistry",
    match: /bond|shape|hybrid/i,
    links: [phet("molecule-shapes", "Molecule Shapes")],
  },
  {
    level: "inter",
    subject: "Chemistry",
    match: /organic|hydrocarbon|alcohol|aldehyde|carboxylic|amine/i,
    links: [{ title: "LibreTexts Chemistry (free textbook library)", url: "https://chem.libretexts.org/", kind: "reading" }],
  },

  // ---------- Biology ----------
  {
    level: "both",
    subject: "Biology",
    match: /cell/i,
    links: [{ title: "Khan Academy: Structure of a cell", url: "https://www.khanacademy.org/science/biology/structure-of-a-cell", kind: "video" }],
  },
  {
    level: "both",
    subject: "Biology",
    match: /inherit|dna|chromosome|genetic/i,
    links: [{ title: "Khan Academy: DNA as the genetic material", url: "https://www.khanacademy.org/science/biology/dna-as-the-genetic-material", kind: "video" }],
  },

  // ---------- Mathematics ----------
  {
    level: "inter",
    subject: "Mathematics",
    match: /matri/i,
    links: [{ title: "3Blue1Brown: Matrix multiplication as composition", url: "https://www.3blue1brown.com/lessons/matrix-multiplication", kind: "video" }],
  },
  {
    level: "inter",
    subject: "Mathematics",
    match: /differentiat|integrat|calculus|limit|derivative/i,
    links: [
      { title: "3Blue1Brown: Essence of calculus", url: "https://www.youtube.com/playlist?list=PLZHQObOWTQDMsr9K-rj53DwVRMYO3t5Yr", kind: "video" },
      { title: "Khan Academy: Integral calculus", url: "https://www.khanacademy.org/math/integral-calculus", kind: "video" },
    ],
  },
  {
    level: "both",
    subject: "Mathematics",
    match: /graph|coordinate|loci|locus|conic|circle|parabola|line/i,
    links: [
      { title: "Desmos graphing calculator", url: "https://www.desmos.com/calculator", kind: "tool" },
      { title: "GeoGebra calculator", url: "https://www.geogebra.org/calculator", kind: "tool" },
    ],
  },

  // ---------- Computer Science ----------
  {
    level: "matric",
    subject: "Computer Science",
    match: /html|web|css/i,
    links: [{ title: "MDN: Structuring content with HTML", url: "https://developer.mozilla.org/en-US/docs/Learn_web_development/Core/Structuring_content", kind: "reading" }],
  },
  {
    level: "inter",
    subject: "Computer Science",
    match: /\bc\b|c language|programming|loop|control|function|array|string|pointer|file/i,
    links: [{ title: "Learn-C.org: free interactive C tutorial", url: "https://www.learn-c.org/", kind: "tool" }],
  },
];

/** Free Urdu video lessons for Matric (any chapter). */
export const MATRIC_URDU_VIDEOS: Resource[] = [
  { title: "Sabaq.pk: free Urdu video lessons", url: "https://sabaq.pk", kind: "video", lang: "Urdu" },
  { title: "Khan Academy Urdu (YouTube)", url: "https://www.youtube.com/user/KhanAcademyUrdu", kind: "video", lang: "Urdu" },
];

export interface LearnCardData {
  example?: string;
  links: Resource[];
}

/** The learn card for one chapter, or null when none has been written yet. */
export function learnFor(level: "matric" | "inter", subject: string, chapter: string): LearnCardData | null {
  if (!chapter) return null;
  const hits = ENTRIES.filter((e) => (e.level === level || e.level === "both") && e.subject.toLowerCase() === subject.toLowerCase() && e.match.test(chapter));
  if (!hits.length) return null;
  const links: Resource[] = [];
  hits.forEach((h) => h.links.forEach((l) => !links.some((x) => x.url === l.url) && links.push(l)));
  return { example: hits.find((h) => h.example)?.example, links: links.slice(0, 3) };
}
