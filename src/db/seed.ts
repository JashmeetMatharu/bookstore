import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  authors,
  bookAuthors,
  books,
  coupons,
  genres,
  roles,
  reviews,
  users,
} from './schema.ts';

const GENRE_SEED = [
  { name: 'Fiction', slug: 'fiction', description: 'Literary worlds, quiet revolutions, and unforgettable human portraits.', accentHex: '#1B263B' },
  { name: 'Romance', slug: 'romance', description: 'Heartfelt encounters, second chances, and luminous love stories.', accentHex: '#778D7A' },
  { name: 'Mystery', slug: 'mystery', description: 'Fogbound islands, locked rooms, and elegantly layered clues.', accentHex: '#415A77' },
  { name: 'Thriller', slug: 'thriller', description: 'Pulse-quickening suspense, unreliable narrators, and razor-sharp twists.', accentHex: '#0D1B2A' },
  { name: 'Crime', slug: 'crime', description: 'Noir investigations, forensic intrigue, and courtroom drama.', accentHex: '#1B263B' },
  { name: 'Fantasy', slug: 'fantasy', description: 'Mythic kingdoms, subtle magic systems, and enchanted libraries.', accentHex: '#415A77' },
  { name: 'Horror', slug: 'horror', description: 'Gothic atmosphere, eerie folklore, and psychological dread.', accentHex: '#0D1B2A' },
  { name: 'Science Fiction', slug: 'science-fiction', description: 'Distant orbits, speculative futures, and humane technology.', accentHex: '#1B263B' },
  { name: 'Self-Help', slug: 'self-help', description: 'Calm productivity, mindful habits, and enduring personal craft.', accentHex: '#778D7A' },
  { name: 'Biography', slug: 'biography', description: 'Intimate memoirs and richly researched portraits of remarkable lives.', accentHex: '#415A77' },
  { name: 'History', slug: 'history', description: 'Archival storytelling that illuminates turning points across centuries.', accentHex: '#1B263B' },
  { name: 'Classics', slug: 'classics', description: 'Timeless clothbound editions cherished across generations.', accentHex: '#0D1B2A' },
  { name: 'Poetry', slug: 'poetry', description: 'Lyrical collections celebrating stillness, grief, and wonder.', accentHex: '#778D7A' },
  { name: 'Adventure', slug: 'adventure', description: 'High-altitude journeys, uncharted seas, and expeditions of spirit.', accentHex: '#415A77' },
  { name: 'Young Adult', slug: 'young-adult', description: 'Coming-of-age journeys brimming with courage and discovery.', accentHex: '#778D7A' },
  { name: 'Philosophy', slug: 'philosophy', description: 'Clear inquiries into meaning, ethics, attention, and the good life.', accentHex: '#1B263B' },
];

const AUTHOR_SEED = [
  { name: 'Eleanor Vance-Hart', bio: 'Novelist and former archival cartographer whose essays on coastal landscapes have won two European book prizes.', nationality: 'United Kingdom', featured: true },
  { name: 'Julian Mercer', bio: 'Botanical historian and fiction writer exploring memory, conservation, and quiet island communities.', nationality: 'Canada', featured: true },
  { name: 'Clara Okafor', bio: 'Award-winning mystery author celebrated for atmospheric seaside procedurals and razor-sharp dialogue.', nationality: 'Ireland', featured: true },
  { name: 'Kenji Takahashi', bio: 'Astrophysicist turned speculative novelist blending orbital mechanics with deeply humane storytelling.', nationality: 'Japan', featured: true },
  { name: 'Dr. Hannah Lindholm', bio: 'Philosopher and essayist writing accessible meditations on attention, craft, and modern solitude.', nationality: 'Sweden', featured: true },
  { name: 'Mateo Alvarez', bio: 'Bestselling romantic novelist known for sunlit Mediterranean settings and warm, hopeful endings.', nationality: 'Spain', featured: false },
  { name: 'Nadia Haddad', bio: 'Investigative journalist crafting tense psychological thrillers set in literary and architectural circles.', nationality: 'Lebanon', featured: false },
  { name: 'Arthur Pendelton', bio: 'Classicist and historian specializing in maritime trade routes and forgotten libraries of the ancient world.', nationality: 'United Kingdom', featured: false },
  { name: 'Priya Menon', bio: 'Poet and essayist whose lyrical verses examine monsoon cities, family heirlooms, and belonging.', nationality: 'India', featured: false },
  { name: 'Soren Lind', bio: 'Nordic crime writer praised for morally complex detectives and spare, evocative prose.', nationality: 'Norway', featured: false },
  { name: 'Amara Boateng', bio: 'Fantasy worldbuilder weaving folklore, astronomy, and found-family adventures for readers of all ages.', nationality: 'Ghana', featured: false },
  { name: 'Beatrice Moreau', bio: 'Biographer of 19th-century women scientists, painters, and independent bookbinders.', nationality: 'France', featured: false },
];

interface BookSeed {
  title: string;
  slug: string;
  isbn: string;
  genreSlug: string;
  authorNames: string[];
  description: string;
  publishedYear: number;
  pages: number;
  format: string;
  priceCents: number;
  discountPercent: number;
  stockQuantity: number;
  coverImage: string | null;
  coverPalette: string;
  coverMotif: string;
  ratingAvg: string;
  ratingCount: number;
  salesCount: number;
  isFeatured?: boolean;
  isBestseller?: boolean;
  isNewArrival?: boolean;
  isTrending?: boolean;
  isStaffPick?: boolean;
}

const BOOK_SEED: BookSeed[] = [
  {
    title: 'The Cartographer of Quiet Seas',
    slug: 'the-cartographer-of-quiet-seas',
    isbn: '978-1-904210-01-4',
    genreSlug: 'adventure',
    authorNames: ['Eleanor Vance-Hart'],
    description:
      'When an heirloom compass washes ashore in the Orkney Islands, retired hydrographer Mara sets sail to trace an unmapped archipelago sketched by her vanished grandfather in 1928. Equal parts maritime expedition and tender family mystery, this clothbound edition includes illustrated latitude notes.',
    publishedYear: 2025,
    pages: 384,
    format: 'Clothbound Hardcover',
    priceCents: 2800,
    discountPercent: 15,
    stockQuantity: 24,
    coverImage: '/src/assets/images/cover_silent_atlas_1798559025946.jpg',
    coverPalette: 'dusty',
    coverMotif: 'compass',
    ratingAvg: '4.85',
    ratingCount: 142,
    salesCount: 410,
    isFeatured: true,
    isBestseller: true,
    isStaffPick: true,
  },
  {
    title: 'Herbarium of Forgotten Letters',
    slug: 'herbarium-of-forgotten-letters',
    isbn: '978-1-904210-02-1',
    genreSlug: 'fiction',
    authorNames: ['Julian Mercer'],
    description:
      'Inside a sunlit Victorian glasshouse overlooking Montreal, a young restorer uncovers dozens of pressed ferns tucked alongside unsent letters spanning sixty years. Warm, lyrical, and deeply comforting, it celebrates the quiet ways ordinary lives stay intertwined.',
    publishedYear: 2026,
    pages: 336,
    format: 'Hardcover',
    priceCents: 2400,
    discountPercent: 0,
    stockQuantity: 31,
    coverImage: '/src/assets/images/cover_midnight_botanical_1798559026166.jpg',
    coverPalette: 'sage',
    coverMotif: 'fern',
    ratingAvg: '4.90',
    ratingCount: 198,
    salesCount: 520,
    isFeatured: true,
    isBestseller: true,
    isNewArrival: true,
    isTrending: true,
  },
  {
    title: 'Salt Mist at Beacon Point',
    slug: 'salt-mist-at-beacon-point',
    isbn: '978-1-904210-03-8',
    genreSlug: 'mystery',
    authorNames: ['Clara Okafor'],
    description:
      'A winter gale seals off an Irish lighthouse keeper’s cottage just as an unsigned manuscript predicting a disappearance turns up on the harbor master’s desk. Atmospheric, impeccably plotted, and impossible to put down before midnight.',
    publishedYear: 2025,
    pages: 362,
    format: 'Hardcover',
    priceCents: 2200,
    discountPercent: 10,
    stockQuantity: 18,
    coverImage: '/src/assets/images/cover_coastal_mystery_1798559027215.jpg',
    coverPalette: 'slate',
    coverMotif: 'lighthouse',
    ratingAvg: '4.78',
    ratingCount: 167,
    salesCount: 485,
    isFeatured: true,
    isTrending: true,
    isStaffPick: true,
  },
  {
    title: 'Orbits of Brass and Glass',
    slug: 'orbits-of-brass-and-glass',
    isbn: '978-1-904210-04-5',
    genreSlug: 'science-fiction',
    authorNames: ['Kenji Takahashi'],
    description:
      'Two centuries after humanity built quiet garden observatories around Saturn’s outer rings, a lone clockmaker receives an acoustic transmission from an abandoned probe. A luminous, beginner-friendly science fiction novel steeped in awe rather than apocalypse.',
    publishedYear: 2026,
    pages: 412,
    format: 'Collector Edition',
    priceCents: 2900,
    discountPercent: 12,
    stockQuantity: 15,
    coverImage: '/src/assets/images/cover_starlight_chronicle_1798559027709.jpg',
    coverPalette: 'navy',
    coverMotif: 'orbit',
    ratingAvg: '4.88',
    ratingCount: 129,
    salesCount: 392,
    isFeatured: true,
    isNewArrival: true,
    isTrending: true,
  },
  {
    title: 'Architecture of Still Hours',
    slug: 'architecture-of-still-hours',
    isbn: '978-1-904210-05-2',
    genreSlug: 'philosophy',
    authorNames: ['Dr. Hannah Lindholm'],
    description:
      'Drawing from Stoic notebooks, Nordic woodcraft, and modern cognitive science, this calm philosophical guide explores how deliberate rooms, slow mornings, and attentive reading restore agency in a noisy century.',
    publishedYear: 2026,
    pages: 268,
    format: 'Hardcover',
    priceCents: 2100,
    discountPercent: 0,
    stockQuantity: 28,
    coverImage: '/src/assets/images/cover_quiet_philosophy_1798559028547.jpg',
    coverPalette: 'sand',
    coverMotif: 'arch',
    ratingAvg: '4.82',
    ratingCount: 114,
    salesCount: 340,
    isFeatured: true,
    isBestseller: true,
    isStaffPick: true,
  },
  {
    title: 'Letters Under the Olive Tree',
    slug: 'letters-under-the-olive-tree',
    isbn: '978-1-904210-06-9',
    genreSlug: 'romance',
    authorNames: ['Mateo Alvarez'],
    description:
      'When two rival book restorers inherit halves of a crumbling Andalusian bookshop, their strict summer truce unravels over shared espresso, late-night shelving, and a heartwarming happy ending that leaves readers smiling.',
    publishedYear: 2025,
    pages: 318,
    format: 'Trade Paperback',
    priceCents: 1800,
    discountPercent: 10,
    stockQuantity: 36,
    coverImage: null,
    coverPalette: 'sage',
    coverMotif: 'leaf',
    ratingAvg: '4.76',
    ratingCount: 205,
    salesCount: 468,
    isBestseller: true,
    isTrending: true,
  },
  {
    title: 'The Glass Corridor',
    slug: 'the-glass-corridor',
    isbn: '978-1-904210-07-6',
    genreSlug: 'thriller',
    authorNames: ['Nadia Haddad'],
    description:
      'An architectural critic invited to review a secluded alpine residence realizes every floor plan has been altered since her childhood visit — and every guest holds a different memory of the missing host. A taut psychological thriller.',
    publishedYear: 2026,
    pages: 354,
    format: 'Hardcover',
    priceCents: 2300,
    discountPercent: 0,
    stockQuantity: 12,
    coverImage: null,
    coverPalette: 'navy',
    coverMotif: 'arch',
    ratingAvg: '4.69',
    ratingCount: 89,
    salesCount: 274,
    isNewArrival: true,
    isTrending: true,
  },
  {
    title: 'Fjord in Winter',
    slug: 'fjord-in-winter',
    isbn: '978-1-904210-08-3',
    genreSlug: 'crime',
    authorNames: ['Soren Lind'],
    description:
      'When a rare antique watch surfaces twenty years after a museum heist in Bergen, Detective Astrid Solberg reopens a silent case file that implicates the city’s most celebrated philanthropist.',
    publishedYear: 2024,
    pages: 404,
    format: 'Paperback',
    priceCents: 1900,
    discountPercent: 0,
    stockQuantity: 4,
    coverImage: null,
    coverPalette: 'slate',
    coverMotif: 'wave',
    ratingAvg: '4.62',
    ratingCount: 74,
    salesCount: 231,
  },
  {
    title: 'The Star-Loom Apprentice',
    slug: 'the-star-loom-apprentice',
    isbn: '978-1-904210-09-0',
    genreSlug: 'fantasy',
    authorNames: ['Amara Boateng'],
    description:
      'In a cliffside city where weavers mend the night sky using threads spun from moonlight, sixteen-year-old Kofi discovers a frayed constellation leading to a forgotten kingdom. An ideal, welcoming gateway into epic fantasy.',
    publishedYear: 2025,
    pages: 396,
    format: 'Hardcover',
    priceCents: 2100,
    discountPercent: 15,
    stockQuantity: 29,
    coverImage: null,
    coverPalette: 'dusty',
    coverMotif: 'star',
    ratingAvg: '4.84',
    ratingCount: 156,
    salesCount: 440,
    isBestseller: true,
    isStaffPick: true,
  },
  {
    title: 'Belladonna at Dusk',
    slug: 'belladonna-at-dusk',
    isbn: '978-1-904210-10-6',
    genreSlug: 'horror',
    authorNames: ['Eleanor Vance-Hart'],
    description:
      'Inheriting a mist-wrapped botanical abbey in Yorkshire comes with one clause: the conservatory doors must never open past vespers. A restrained, richly gothic tale of folklore and slow-creeping dread.',
    publishedYear: 2025,
    pages: 308,
    format: 'Hardcover',
    priceCents: 2200,
    discountPercent: 0,
    stockQuantity: 11,
    coverImage: null,
    coverPalette: 'navy',
    coverMotif: 'moon',
    ratingAvg: '4.58',
    ratingCount: 64,
    salesCount: 190,
  },
  {
    title: 'The Gentle Ledger',
    slug: 'the-gentle-ledger',
    isbn: '978-1-904210-11-3',
    genreSlug: 'self-help',
    authorNames: ['Dr. Hannah Lindholm'],
    description:
      'A comforting, practical handbook for stressed minds seeking sustainable focus without hustle culture. Features short reflective prompts and realistic routines built around quiet consistency.',
    publishedYear: 2026,
    pages: 240,
    format: 'Paperback',
    priceCents: 1700,
    discountPercent: 0,
    stockQuantity: 42,
    coverImage: null,
    coverPalette: 'sand',
    coverMotif: 'leaf',
    ratingAvg: '4.79',
    ratingCount: 132,
    salesCount: 380,
    isNewArrival: true,
    isStaffPick: true,
  },
  {
    title: 'Ink & Silver: Lives of Early Women Binders',
    slug: 'ink-and-silver',
    isbn: '978-1-904210-12-0',
    genreSlug: 'biography',
    authorNames: ['Beatrice Moreau'],
    description:
      'An absorbing collective biography illuminating the trailblazing nineteenth-century craftswomen who marbled papers, gilded spines, and operated independent bookbinderies from Lyon to Edinburgh.',
    publishedYear: 2024,
    pages: 348,
    format: 'Illustrated Hardcover',
    priceCents: 2700,
    discountPercent: 10,
    stockQuantity: 14,
    coverImage: null,
    coverPalette: 'slate',
    coverMotif: 'quill',
    ratingAvg: '4.74',
    ratingCount: 58,
    salesCount: 176,
  },
  {
    title: 'Libraries of the Amber Road',
    slug: 'libraries-of-the-amber-road',
    isbn: '978-1-904210-13-7',
    genreSlug: 'history',
    authorNames: ['Arthur Pendelton'],
    description:
      'Follow merchants, translators, and scholars across two thousand years of Baltic-to-Mediterranean trade, revealing how manuscripts moved alongside amber, spices, and astrolabes.',
    publishedYear: 2025,
    pages: 468,
    format: 'Hardcover',
    priceCents: 3100,
    discountPercent: 0,
    stockQuantity: 9,
    coverImage: null,
    coverPalette: 'sand',
    coverMotif: 'compass',
    ratingAvg: '4.81',
    ratingCount: 77,
    salesCount: 218,
    isFeatured: true,
  },
  {
    title: 'Selected Clothbound Classics: Walden & Reveries',
    slug: 'walden-and-reveries',
    isbn: '978-1-904210-14-4',
    genreSlug: 'classics',
    authorNames: ['Arthur Pendelton'],
    description:
      'A commemorative clothbound edition pairing foundational nature essays with clean editorial annotations, archival ribbon marker, and deckle-inspired endpapers.',
    publishedYear: 2023,
    pages: 420,
    format: 'Clothbound Hardcover',
    priceCents: 2600,
    discountPercent: 20,
    stockQuantity: 22,
    coverImage: null,
    coverPalette: 'navy',
    coverMotif: 'leaf',
    ratingAvg: '4.92',
    ratingCount: 240,
    salesCount: 510,
    isBestseller: true,
  },
  {
    title: 'Rain on Limestone',
    slug: 'rain-on-limestone',
    isbn: '978-1-904210-15-1',
    genreSlug: 'poetry',
    authorNames: ['Priya Menon'],
    description:
      'Forty-eight intimate poems tracing monsoon afternoons, grandmothers’ kitchens, train stations at dawn, and the quiet comfort of rereading beloved passages.',
    publishedYear: 2026,
    pages: 144,
    format: 'Sewn Paperback',
    priceCents: 1600,
    discountPercent: 0,
    stockQuantity: 3,
    coverImage: null,
    coverPalette: 'sage',
    coverMotif: 'wave',
    ratingAvg: '4.87',
    ratingCount: 95,
    salesCount: 260,
    isNewArrival: true,
    isStaffPick: true,
  },
  {
    title: 'Paper Planes Over Lisbon',
    slug: 'paper-planes-over-lisbon',
    isbn: '978-1-904210-16-8',
    genreSlug: 'young-adult',
    authorNames: ['Mateo Alvarez', 'Amara Boateng'],
    description:
      'Four summer interns at a hillside tramway archive race to reunite anonymous postcards slipped between vintage timetables before the library closes forever. Bright, funny, and full of warmth.',
    publishedYear: 2025,
    pages: 312,
    format: 'Paperback',
    priceCents: 1500,
    discountPercent: 0,
    stockQuantity: 35,
    coverImage: null,
    coverPalette: 'dusty',
    coverMotif: 'star',
    ratingAvg: '4.72',
    ratingCount: 111,
    salesCount: 295,
    isTrending: true,
  },
  {
    title: 'A Second Map of the Orchard',
    slug: 'a-second-map-of-the-orchard',
    isbn: '978-1-904210-17-5',
    genreSlug: 'fiction',
    authorNames: ['Julian Mercer', 'Priya Menon'],
    description:
      'Set across four seasons in an heirloom apple orchard, this tender novel gathers neighbors around cider presses, book swaps, and the slow healing of unspoken grievances.',
    publishedYear: 2026,
    pages: 292,
    format: 'Paperback',
    priceCents: 1850,
    discountPercent: 5,
    stockQuantity: 20,
    coverImage: null,
    coverPalette: 'sand',
    coverMotif: 'fern',
    ratingAvg: '4.77',
    ratingCount: 68,
    salesCount: 194,
    isNewArrival: true,
  },
  {
    title: 'The Clockwork Almanac',
    slug: 'the-clockwork-almanac',
    isbn: '978-1-904210-18-2',
    genreSlug: 'fantasy',
    authorNames: ['Kenji Takahashi', 'Amara Boateng'],
    description:
      'Every leap year, an antique astronomical almanac opens one hidden chapter detailing an unvisited city in the clouds. A cozy, imaginative fantasy perfect for newcomers to the genre.',
    publishedYear: 2026,
    pages: 342,
    format: 'Hardcover',
    priceCents: 2050,
    discountPercent: 10,
    stockQuantity: 5,
    coverImage: null,
    coverPalette: 'slate',
    coverMotif: 'orbit',
    ratingAvg: '4.83',
    ratingCount: 83,
    salesCount: 245,
    isTrending: true,
  },
];

const COUPON_SEED = [
  { code: 'HAVEN15', description: 'Welcome discount for first-time readers', discountPercent: 15, minOrderCents: 2000, maxUses: 500 },
  { code: 'AUTUMN10', description: 'Seasonal savings on any order', discountPercent: 10, minOrderCents: 0, maxUses: 1000 },
  { code: 'SCHOLAR20', description: 'Curated bundle offer on orders over $45', discountPercent: 20, minOrderCents: 4500, maxUses: 250 },
];

export async function runSeedIfNeeded() {
  // Always ensure base roles exist
  await db
    .insert(roles)
    .values([
      { name: 'admin', description: 'Full bookstore administration and analytics access' },
      { name: 'customer', description: 'Standard reader account with personal library' },
    ])
    .onConflictDoNothing();

  // Check if books already seeded
  const existingBooks = await db.select({ count: sql<number>`count(*)::int` }).from(books);
  if ((existingBooks[0]?.count ?? 0) > 0) {
    return;
  }

  console.log('Seeding The Literary Haven catalogue into PostgreSQL...');

  // Genres
  for (const g of GENRE_SEED) {
    await db.insert(genres).values(g).onConflictDoNothing();
  }
  const allGenres = await db.select().from(genres);
  const genreBySlug = new Map(allGenres.map((g) => [g.slug, g.id]));

  // Authors
  for (const a of AUTHOR_SEED) {
    await db.insert(authors).values(a).onConflictDoNothing();
  }
  const allAuthors = await db.select().from(authors);
  const authorByName = new Map(allAuthors.map((a) => [a.name, a.id]));

  // Coupons
  for (const c of COUPON_SEED) {
    await db.insert(coupons).values(c).onConflictDoNothing();
  }

  // Books + book_authors
  for (const b of BOOK_SEED) {
    const genreId = genreBySlug.get(b.genreSlug);
    if (!genreId) continue;

    const inserted = await db
      .insert(books)
      .values({
        title: b.title,
        slug: b.slug,
        isbn: b.isbn,
        genreId,
        description: b.description,
        publishedYear: b.publishedYear,
        pages: b.pages,
        format: b.format,
        priceCents: b.priceCents,
        discountPercent: b.discountPercent,
        stockQuantity: b.stockQuantity,
        coverImage: b.coverImage,
        coverPalette: b.coverPalette,
        coverMotif: b.coverMotif,
        ratingAvg: b.ratingAvg,
        ratingCount: b.ratingCount,
        salesCount: b.salesCount,
        isFeatured: Boolean(b.isFeatured),
        isBestseller: Boolean(b.isBestseller),
        isNewArrival: Boolean(b.isNewArrival),
        isTrending: Boolean(b.isTrending),
        isStaffPick: Boolean(b.isStaffPick),
      })
      .onConflictDoNothing()
      .returning();

    let bookId = inserted[0]?.id;
    if (!bookId) {
      const existing = await db.select().from(books).where(eq(books.slug, b.slug)).limit(1);
      bookId = existing[0]?.id;
    }
    if (!bookId) continue;

    for (const name of b.authorNames) {
      const authorId = authorByName.get(name);
      if (authorId) {
        await db.insert(bookAuthors).values({ bookId, authorId }).onConflictDoNothing();
      }
    }
  }

  // Seed one showcase reader user strictly for initial editorial reviews (not a login backdoor)
  const customerRole = await db.select().from(roles).where(eq(roles.name, 'customer')).limit(1);
  if (customerRole[0]) {
    const readerRows = await db
      .insert(users)
      .values({
        uid: 'seed-curator-review-profile',
        email: 'editorial-notes@literaryhaven.local',
        username: 'haven_reader',
        fullName: 'Claire Bennett',
        bio: 'Curator of seasonal reading tables and evening book clubs.',
        roleId: customerRole[0].id,
      })
      .onConflictDoNothing()
      .returning();

    const readerId = readerRows[0]?.id;
    if (readerId) {
      const seededBooks = await db.select().from(books).limit(5);
      const sampleComments = [
        {
          title: 'Evocative and beautifully bound',
          comment: 'The tactile pacing felt like standing on a misty harbor pier at sunrise. Easily my favorite reading discovery this year.',
          rating: 5,
        },
        {
          title: 'Warm, restorative prose',
          comment: 'Finished this in two rainy evenings with tea. Gentle, memorable characters and a lovely sense of place.',
          rating: 5,
        },
        {
          title: 'Cleverly plotted till the final chapter',
          comment: 'The coastal atmosphere carries every clue seamlessly without rushing the reveal. Highly recommended for mystery lovers.',
          rating: 5,
        },
      ];
      for (let i = 0; i < Math.min(3, seededBooks.length); i++) {
        await db
          .insert(reviews)
          .values({
            userId: readerId,
            bookId: seededBooks[i].id,
            rating: sampleComments[i].rating,
            title: sampleComments[i].title,
            comment: sampleComments[i].comment,
            isApproved: true,
          })
          .onConflictDoNothing();
      }
    }
  }

  console.log('Seed completed cleanly.');
}
