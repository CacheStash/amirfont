/**
 * Editorial Blog Catalog for Subqi Studio (/blog & /blog/:slug)
 * Every article is grounded in real published Subqi Studio typefaces and links
 * directly to filtered /freebies?fonts=... trial views and /font/:slug detail pages.
 */

export interface BlogSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  fontSlug?: string;
  callout?: string;
}

export interface BlogFaq {
  q: string;
  a: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  seoTitle: string;
  excerpt: string;
  category: 'Font Guides' | 'Tutorials' | 'Type Tech' | 'Free Trials';
  publishedAt: string;
  updatedAt: string;
  readTime: string;
  tags: string[];
  featuredFonts: string[];
  freebiesLabel: string;
  freebiesUrl: string;
  sections: BlogSection[];
  faqs: BlogFaq[];
}

export const BLOG_CATEGORIES = [
  'All',
  'Font Guides',
  'Tutorials',
  'Type Tech',
  'Free Trials',
] as const;

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: 'best-horror-fonts-for-posters-and-thriller-titles',
    title: 'Best Horror & Dark Display Fonts for Posters, Thriller Titles, and Merch',
    seoTitle: 'Best Horror & Dark Display Fonts (With Free* Trials) | Subqi Studio',
    excerpt:
      'Compare dripping horror scripts, distressed two-ink typewriter layers, dark blackletter, and Victorian chromatic display fonts — and test free* personal trials before buying.',
    category: 'Font Guides',
    publishedAt: '2026-12-18',
    updatedAt: '2026-12-31',
    readTime: '6 min read',
    tags: ['horror', 'halloween', 'thriller', 'dark', 'grunge', 'poster', 'display'],
    featuredFonts: ['wicked-destiny', 'paper-wound', 'twilight-rune', 'rotten-banquet'],
    freebiesLabel: 'Try All 4 Horror Fonts Free*',
    freebiesUrl: '/freebies?fonts=wicked-destiny,paper-wound,twilight-rune,rotten-banquet',
    sections: [
      {
        heading: 'Why Most Horror Typography Fails at Poster Scale',
        paragraphs: [
          'A generic jagged font can look dramatic in a thumbnail and fall apart the moment you print it on an A2 poster or title card. Real tension comes from contrast between sharp silhouettes, deliberate texture, and believable spacing between glyphs.',
          'Rather than stacking heavy drop shadows on a flat typeface, choosing a font engineered with dripping contours, rough ink edges, or coordinated grain layers gives your artwork depth straight out of the keyboard.',
        ],
        bullets: [
          'Match texture density to viewing distance: cleaner drips for film titles, heavier grain for apparel and zine covers.',
          'Pair one loud horror headline face with a calm monospace or grotesque caption so the title has room to breathe.',
          'Always test your exact headline words in a live trial before locking a final layout.',
        ],
      },
      {
        heading: '1. Wicked Destiny — Dripping Thriller & Halloween Display',
        paragraphs: [
          'Wicked Destiny is built specifically for horror, thriller, and Halloween headlines. It ships in two coordinated cuts: Drippy Clean for crisp cinematic title cards, and Drippy Rough for gritty posters, album covers, and distressed merchandise.',
        ],
        fontSlug: 'wicked-destiny',
      },
      {
        heading: '2. Paper Wound — Layered Two-Ink Distressed Typewriter',
        paragraphs: [
          'When your concept leans toward psychological horror, true crime, analog dossiers, or dark western aesthetics, screaming drips feel too loud. Paper Wound brings eight coordinated regular, rough, gradient, stipple, and wall grain cuts designed to stack cleanly in two inks.',
        ],
        fontSlug: 'paper-wound',
      },
      {
        heading: '3. Twilight Rune — Textured Gothic & Dark Blackletter',
        paragraphs: [
          'Folk horror, metal merch, dark fantasy books, and occult posters thrive on medieval tension. Twilight Rune combines a bold Fraktur-inspired structure with eight regular, rough, paper, and dual gradient grain layers for rich two-tone print output.',
        ],
        fontSlug: 'twilight-rune',
      },
      {
        heading: '4. Rotten Banquet — Haunted Victorian Chromatic Display',
        paragraphs: [
          'For gothic cabaret, dark spirits packaging, haunted attraction signage, or ornate vintage horror posters, Rotten Banquet delivers fourteen layered cuts spanning base, bevel, inline, shadow, outline, rough edge, rough grain, and ornament.',
        ],
        fontSlug: 'rotten-banquet',
      },
    ],
    faqs: [
      {
        q: 'Can I test these horror fonts before purchasing a commercial license?',
        a: 'Yes. Every typeface on Subqi Studio includes a free* personal-use trial version with a limited glyph set so you can verify headline rhythm, spacing, and visual mood in your actual layout.',
      },
      {
        q: 'Which horror font works best for two-color screen printing?',
        a: 'Paper Wound and Twilight Rune are both engineered with coordinated grain and rough layers designed to separate cleanly onto two spot-ink screens. Rotten Banquet excels when you want three or more chromatic layers.',
      },
    ],
  },
  {
    slug: 'best-vintage-and-retro-display-fonts',
    title: 'Best Vintage & Heritage Display Fonts for Packaging, Signage, and Labels',
    seoTitle: 'Best Vintage & Retro Display Fonts for Packaging & Labels | Subqi Studio',
    excerpt:
      'From Victorian chromatic stacks and hand-painted small caps to heritage serif-script duos and rustic wood-type textures — pick the right retro voice for your brand.',
    category: 'Font Guides',
    publishedAt: '2026-12-20',
    updatedAt: '2026-12-31',
    readTime: '6 min read',
    tags: ['vintage', 'retro', 'heritage', 'packaging', 'sign painter', 'label', 'serif'],
    featuredFonts: ['rotten-banquet', 'battams', 'paper-wound', 'phyton', 'raitons', 'loguetown'],
    freebiesLabel: 'Try All 6 Vintage Fonts Free*',
    freebiesUrl: '/freebies?fonts=rotten-banquet,battams,paper-wound,phyton,raitons,loguetown',
    sections: [
      {
        heading: 'Pick the Era Before You Pick the Font',
        paragraphs: [
          'Vintage is not a single style. A 19th-century apothecary label, a mid-century storefront sign, and a 1970s garage workshop jacket each demand completely different letterform proportions, contrast, and edge treatments.',
        ],
        callout:
          'Tip: Test your brand name with uppercase tracking first, then compare against mixed-case script. The strongest packaging systems usually pair one structured uppercase anchor with one flowing accent.',
      },
      {
        heading: '1. Rotten Banquet — Victorian Chromatic Poster & Label System',
        paragraphs: [
          'With fourteen coordinated cuts including bevel, inline, shadow, outline, pixelate, rough grain, and ornament styles, Rotten Banquet lets you recreate layered heritage posters, craft beverage labels, and theatrical headlines without manually offsetting outlines.',
        ],
        fontSlug: 'rotten-banquet',
      },
      {
        heading: '2. Battams — Vintage Sign-Painter Small Caps Duo',
        paragraphs: [
          'Inspired by hand-painted storefront fascia lettering and classic industrial badges, Battams gives you a compact Regular and Small Caps pairing that locks neatly into horizontal lockups, coffee tins, and barber shop signage.',
        ],
        fontSlug: 'battams',
      },
      {
        heading: '3. Paper Wound — Rustic Typewriter & Wood-Type Grain',
        paragraphs: [
          'If your vintage brief asks for tactile wear — whiskey labels, letterpress zines, cowboy posters, or distressed print collateral — Paper Wound delivers authentic grain and ink-bleed layers directly inside the font files.',
        ],
        fontSlug: 'paper-wound',
      },
      {
        heading: '4. Phyton — Modern Vintage Serif & Script Duo',
        paragraphs: [
          'Phyton blends refined editorial serifs with a fluid handwritten companion. It shines on luxury wine labels, boutique cosmetics, magazine spreads, and contemporary heritage identities.',
        ],
        fontSlug: 'phyton',
      },
      {
        heading: '5. Raitons & Loguetown — Custom Culture & Badge Scripts',
        paragraphs: [
          'For motorcycle apparel, classic diner menus, coffee roasters, and embroidered patches, Raitons offers sweeping sign-painter curves with uppercase alternates while Loguetown brings tight, punchy horizontal weight.',
        ],
        fontSlug: 'raitons',
      },
    ],
    faqs: [
      {
        q: 'Which vintage font is easiest for a quick logo lockup?',
        a: 'Battams and Loguetown sit comfortably on a horizontal baseline with strong silhouette weight, making them fast starting points for badges, wordmarks, and packaging stamps.',
      },
      {
        q: 'Do the trial versions include all vintage alternates and ornaments?',
        a: 'Trial files* are personal-use only with a limited glyph set for previewing the core look. Full alternates, ligatures, ornaments, and commercial rights are included in the licensed package.',
      },
    ],
  },
  {
    slug: 'how-to-use-layered-and-chromatic-fonts',
    title: 'How to Use Layered & Chromatic Fonts for Two-Tone and Multi-Color Print',
    seoTitle: 'How to Use Layered & Chromatic Fonts (Step-by-Step Guide) | Subqi Studio',
    excerpt:
      'Learn how to stack base, shadow, inline, grain, and rough font layers with pixel-perfect alignment — using real layered families from Subqi Studio.',
    category: 'Tutorials',
    publishedAt: '2026-12-22',
    updatedAt: '2026-12-31',
    readTime: '7 min read',
    tags: ['layered', 'chromatic', 'tutorial', 'two-tone', 'print', 'typography', 'grain'],
    featuredFonts: ['rotten-banquet', 'paper-wound', 'twilight-rune'],
    freebiesLabel: 'Try All 3 Layered Families Free*',
    freebiesUrl: '/freebies?fonts=rotten-banquet,paper-wound,twilight-rune',
    sections: [
      {
        heading: 'What Makes a True Layered Font Family?',
        paragraphs: [
          'Every cut in a properly engineered layered font family shares identical advance widths, sidebearings, and baseline metrics. That means when you duplicate a text box and swap the font style, every glyph stays locked to the exact same coordinate down to the last unit.',
        ],
        bullets: [
          'Never convert text to outlines until your wording and kerning are final.',
          'Keep identical font size, leading, and tracking across every stacked text layer.',
          'Change only the font style (Base, Grain, Shadow, Inline, Ornament) and fill color per layer.',
        ],
      },
      {
        heading: 'Step-by-Step Stacking Workflow',
        paragraphs: [
          '1. Set your primary headline in the Base or Regular layer at final size and tracking. Lock down spelling and kerning first.',
          '2. Duplicate the text frame directly in place (zero X/Y offset). Assign your Shadow or Outline cut and move it below the base layer.',
          '3. Duplicate again above the base layer and switch to a texture or accent style such as Grain, Rough Edge, Stipple, or Inline.',
          '4. Apply high-contrast color separation — for example warm cream paper ink on a deep charcoal shadow, or vermilion highlights over matte black base lettering.',
        ],
      },
      {
        heading: 'Example A: 14-Cut Multi-Color Victorian Stack (Rotten Banquet)',
        paragraphs: [
          'Rotten Banquet separates base, bevel, inline, shadow, outline, pixelate, rough edge, rough grain, and ornament cuts so you can build rich theatrical lettering in seconds instead of manually drawing bevels.',
        ],
        fontSlug: 'rotten-banquet',
      },
      {
        heading: 'Example B: Two-Ink Distressed Print (Paper Wound)',
        paragraphs: [
          'Paper Wound focuses on tactile print wear. Pair Regular as a solid dark ink base with Stipple Grain, Wall Grain, or Rough Gradient Grain directly on top in a lighter spot color to simulate real ink starvation and vintage paper texture.',
        ],
        fontSlug: 'paper-wound',
      },
      {
        heading: 'Example C: Two-Tone Textured Blackletter (Twilight Rune)',
        paragraphs: [
          'Twilight Rune applies the exact same zero-offset stacking philosophy to medieval blackletter. Combine its clean base silhouette with Dual Gradient Grain or Rough Paper for metal merch, craft beer cans, and poster titles.',
        ],
        fontSlug: 'twilight-rune',
      },
    ],
    faqs: [
      {
        q: 'Do layered fonts align properly when I edit the text later?',
        a: 'Yes — as long as all layers share identical font size, tracking, and line height. Simply update the wording inside each stacked layer and alignment stays exact.',
      },
      {
        q: 'Can I test layered fonts in the browser before downloading?',
        a: 'Yes. Open any font detail page on Subqi Studio to test live text, or grab a free* personal-use trial from the Freebies page.',
      },
    ],
  },
  {
    slug: 'why-variable-fonts-matter-for-modern-branding',
    title: 'Why Variable Fonts Are Worth Using (With Real Weight & Slant Examples)',
    seoTitle: 'Why Variable Fonts Matter for Modern Branding & Web | Subqi Studio',
    excerpt:
      'One font file, infinite weight and slant positions, faster web performance, and sharper responsive typography — see how variable axes work in practice.',
    category: 'Type Tech',
    publishedAt: '2026-12-24',
    updatedAt: '2026-12-31',
    readTime: '5 min read',
    tags: ['variable', 'opentype', 'blackletter', 'sans', 'responsive', 'web performance'],
    featuredFonts: ['royal-grande', 'kovanov'],
    freebiesLabel: 'Try Royal Grande & Kovanov Free*',
    freebiesUrl: '/freebies?fonts=royal-grande,kovanov',
    sections: [
      {
        heading: 'One Continuous Design Space Instead of Rigid Steps',
        paragraphs: [
          'Traditional static font families force you to jump between preset stops like Regular, Medium, and Bold. A variable font stores a continuous design space inside one file, letting you dial exact intermediate weight and slant values so headlines optically match every screen size and paper stock.',
        ],
        bullets: [
          'Optical control: add just +15 weight on dark backgrounds to compensate for light halation.',
          'Responsive precision: smoothly tighten or loosen weight across mobile, tablet, and widescreen breakpoints.',
          'Motion-ready typography: animate weight or slant smoothly on hover, scroll, or title sequences.',
        ],
      },
      {
        heading: 'Featured Variable Font: Royal Grande (Weight + Slant Axes)',
        paragraphs: [
          'Royal Grande proves variable fonts are not just for neutral grotesques. It brings continuous weight and slant interpolation to a thirteen-style modern blackletter system — blending Gothic structure with sharp, contemporary geometry.',
        ],
        fontSlug: 'royal-grande',
      },
      {
        heading: 'When a Multi-Style Static Family Still Shines: Kovanov',
        paragraphs: [
          'If your team relies on fixed brand guidelines across print vendors, a finely tuned multi-style static family like Kovanov (fourteen styles from hairline Thin to heavy Black with expressive swash alternates) guarantees predictable output everywhere.',
        ],
        fontSlug: 'kovanov',
      },
    ],
    faqs: [
      {
        q: 'Do variable fonts slow down websites?',
        a: 'Usually the opposite. Loading a single variable font file replaces multiple separate weight files, reducing HTTP requests and keeping total payload smaller when you use three or more weights.',
      },
      {
        q: 'Can I preview Royal Grande’s variable axes on Subqi Studio?',
        a: 'Yes. Open the Royal Grande font detail page to experiment interactively with live text, or download the free* trial pack to test it locally.',
      },
    ],
  },
  {
    slug: 'best-font-duos-and-combinations-for-branding',
    title: 'Best Font Combinations & Type Duos for Brand Systems and Editorial Layouts',
    seoTitle: 'Best Font Duos & Combinations for Branding | Subqi Studio',
    excerpt:
      'Skip guesswork font pairing. Explore coordinated Serif, Sans, Script, and Handwritten combinations drawn together so contrast and proportions already harmonize.',
    category: 'Font Guides',
    publishedAt: '2026-12-26',
    updatedAt: '2026-12-31',
    readTime: '5 min read',
    tags: ['combination', 'duo', 'pairing', 'branding', 'serif', 'script', 'editorial'],
    featuredFonts: ['bilgosia', 'phyton', 'battallion', 'cadass'],
    freebiesLabel: 'Try All 4 Font Duos Free*',
    freebiesUrl: '/freebies?fonts=bilgosia,phyton,battallion,cadass',
    sections: [
      {
        heading: 'Why Pre-Matched Type Systems Beat Random Pairing',
        paragraphs: [
          'Pairing two unrelated fonts often fails because of mismatched x-heights, incompatible ink contrast, or conflicting stroke terminals. When a type combination is drawn in the same studio session, every sub-style shares skeleton DNA while playing a distinct role in your hierarchy.',
        ],
      },
      {
        heading: '1. Bilgosia — 7-Style Serif, Sans & Script System',
        paragraphs: [
          'Bilgosia unites matching Serif, Sans, and Script cuts inside one cohesive family. Use the Serif for flagship headlines, Sans for product details and navigation, and Script for expressive packaging callouts.',
        ],
        fontSlug: 'bilgosia',
      },
      {
        heading: '2. Phyton — Luxury Editorial Serif & Script Duo',
        paragraphs: [
          'Phyton pairs sharp, modern-vintage editorial serifs with a fluid handwritten companion — a classic recipe for boutique hotels, cosmetics packaging, and wedding stationery.',
        ],
        fontSlug: 'phyton',
      },
      {
        heading: '3. Battallion & Cadass — High-Energy Display Duos',
        paragraphs: [
          'For streetwear, music posters, and bold food branding, Battallion pairs structured script with raw hand-lettered cuts while Cadass matches a spiky brush script against a sturdy slab serif anchor.',
        ],
        fontSlug: 'battallion',
      },
    ],
    faqs: [
      {
        q: 'How many fonts should a brand identity system use?',
        a: 'Two to three coordinated voices are plenty for most brands: one display anchor for recognition, one readable companion for supporting copy, and an optional accent script for moments of personality.',
      },
    ],
  },
  {
    slug: 'best-brush-and-handwritten-fonts-for-streetwear',
    title: 'Raw Brush & Handwritten Display Fonts for Streetwear, Music Artwork, and Merch',
    seoTitle: 'Best Brush & Handwritten Fonts for Streetwear & Merch | Subqi Studio',
    excerpt:
      'Energetic dry-brush texture, fast urban strokes, and organic ink edges built for hoodies, skate decks, album covers, and social campaigns.',
    category: 'Font Guides',
    publishedAt: '2026-12-28',
    updatedAt: '2026-12-31',
    readTime: '5 min read',
    tags: ['brush', 'handwritten', 'streetwear', 'merch', 'texture', 'raw', 'display'],
    featuredFonts: ['ematodas', 'guzttass', 'avant-grande', 'resshoir', 'cadass'],
    freebiesLabel: 'Try All 5 Brush Fonts Free*',
    freebiesUrl: '/freebies?fonts=ematodas,guzttass,avant-grande,resshoir,cadass',
    sections: [
      {
        heading: 'Keeping Hand-Inked Energy Sharp in Print',
        paragraphs: [
          'Real brush lettering carries velocity, dry bristles, and slight baseline bounce. The fonts below preserve that raw tactile punch while staying legible on chest prints, tote bags, album thumbnails, and social graphics.',
        ],
      },
      {
        heading: '1. Ematodas — Fast Raw Brush Script',
        paragraphs: [
          'Upright, urgent, and textured with organic ink edges, Ematodas drops straight onto streetwear back prints, concert flyers, and edgy beverage packaging.',
        ],
        fontSlug: 'ematodas',
      },
      {
        heading: '2. Guzttass — Playful Dry-Brush Display',
        paragraphs: [
          'Guzttass balances rough dry-brush grain with approachable movement, making it ideal for skate graphics, snack packaging, and bold youth campaigns.',
        ],
        fontSlug: 'guzttass',
      },
      {
        heading: '3. Avant Grande, Resshoir & Cadass',
        paragraphs: [
          'Avant Grande delivers energetic hand-inked strokes for posters and apparel, Resshoir captures smooth marker speed for wordmarks, and Cadass brings spiky brush attitude paired with a companion slab serif.',
        ],
        fontSlug: 'avant-grande',
      },
    ],
    faqs: [
      {
        q: 'Do textured brush fonts work with vinyl cutting or embroidery?',
        a: 'Very fine dry-brush speckles can slow down vinyl weeding or disappear in small embroidery. For those methods, test at final physical size or pick cleaner strokes like Resshoir or Cadass.',
      },
    ],
  },
  {
    slug: 'best-free-trial-display-fonts-to-test',
    title: 'Best Free* Trial Display Fonts to Test in Your Next Client Pitch',
    seoTitle: 'Best Free* Trial Display Fonts (Personal Use Downloads) | Subqi Studio',
    excerpt:
      'Every Subqi Studio typeface ships with a free* personal-use trial (limited glyph set). Browse curated packs by mood — Horror, Vintage, Layered, Variable, and Brush.',
    category: 'Free Trials',
    publishedAt: '2026-12-30',
    updatedAt: '2026-12-31',
    readTime: '4 min read',
    tags: ['free trial', 'freebies', 'personal use', 'display', 'mockup', 'pitch'],
    featuredFonts: ['wicked-destiny', 'rotten-banquet', 'royal-grande', 'paper-wound', 'bilgosia', 'kovanov'],
    freebiesLabel: 'Browse All Free* Trial Fonts',
    freebiesUrl: '/freebies',
    sections: [
      {
        heading: 'What Is Included in a Subqi Studio Free* Trial?',
        paragraphs: [
          'Every font in our catalog comes with a free* trial version designed specifically for personal exploration, layout prototyping, and client mockup pitches before you commit to a commercial license.',
        ],
        bullets: [
          'License scope: Personal use only (non-commercial).',
          'Character set: Limited glyph set — full character set, alternates, swashes, and ornaments live in the full licensed release.',
          'Upgrade path: Whenever a client approves the direction, open the font detail page to select the exact commercial license you need.',
        ],
        callout:
          'Reminder: Free* means free for personal testing with a limited glyph set. Never use trial files in published commercial work.',
      },
      {
        heading: 'Jump Straight to Curated Free* Trial Collections',
        paragraphs: [
          'Instead of digging through every catalog page, use our dedicated Freebies page with a lightweight single-line pangram tester and instant email-gated trial download.',
        ],
        bullets: [
          'Horror & Dark Display: Wicked Destiny, Paper Wound, Twilight Rune, Rotten Banquet.',
          'Vintage & Heritage: Rotten Banquet, Battams, Paper Wound, Phyton, Raitons, Loguetown.',
          'Layered & Chromatic: Rotten Banquet, Paper Wound, Twilight Rune.',
          'Variable & Modern Families: Royal Grande, Kovanov, Bilgosia.',
        ],
      },
    ],
    faqs: [
      {
        q: 'Do I have to pay anything to download a trial font?',
        a: 'No. Trial downloads are $0 for personal use only with a limited glyph set. Enter your email in the subscribe gate to unlock the ZIP immediately and keep it accessible in your dashboard.',
      },
      {
        q: 'What if I love a font and want the full commercial version?',
        a: 'Every card on the Freebies page includes a direct link to the full font detail page where you can inspect all glyphs, alternates, and commercial licensing options.',
      },
    ],
  },
];

export function getBlogPostBySlug(slug?: string): BlogPost | undefined {
  if (!slug) return undefined;
  return BLOG_POSTS.find((p) => p.slug === slug);
}
