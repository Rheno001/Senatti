import { eq } from 'drizzle-orm';
import db, { pool } from '../src/config/database.js';
import { products, productVariants } from '../database/schema/index.js';

const DEMO_PRODUCTS = [
  {
    slug: 'conviction',
    name: 'Conviction',
    collectionName: 'Collection 001 — Becoming',
    lookNumber: 1,
    colourName: 'Black',
    colourHex: '#191a19',
    priceMinor: 18500000, // ₦185,000
    currency: 'NGN',
    story:
      'The decision to begin, traced in black. Small squares gather beneath a single uninterrupted line on the front of the kaftan.',
    details:
      'Long sleeves with buttoned cuffs, a round neckline and a straight body. A narrow line of embroidery meets a field of small squares. A discreet metal signature sits at the chest pocket.',
    isMadeToOrder: true,
    editionLimit: 50,
    variants: [
      { sku: 'SNT-CNV-BLK-S', size: 'S', stockQty: 10 },
      { sku: 'SNT-CNV-BLK-M', size: 'M', stockQty: 15 },
      { sku: 'SNT-CNV-BLK-L', size: 'L', stockQty: 15 },
      { sku: 'SNT-CNV-BLK-XL', size: 'XL', stockQty: 10 },
      { sku: 'SNT-CNV-BLK-BSP', size: 'Bespoke', stockQty: 20 },
    ],
  },
  {
    slug: 'growth',
    name: 'Growth',
    collectionName: 'Collection 001 — Becoming',
    lookNumber: 2,
    colourName: 'Deep Olive',
    colourHex: '#4b543b',
    priceMinor: 18500000, // ₦185,000
    currency: 'NGN',
    story:
      'Growth unfolds in deep olive. The open, elbow-length sleeve gives the silhouette room, while antique gold accents draw the eye back to the centre.',
    details:
      'An easy, straight silhouette with elbow-length sleeves and a buttoned placket. A row of small buttons follows the centre placket.',
    isMadeToOrder: true,
    editionLimit: 50,
    variants: [
      { sku: 'SNT-GRW-OLV-S', size: 'S', stockQty: 10 },
      { sku: 'SNT-GRW-OLV-M', size: 'M', stockQty: 15 },
      { sku: 'SNT-GRW-OLV-L', size: 'L', stockQty: 15 },
      { sku: 'SNT-GRW-OLV-XL', size: 'XL', stockQty: 10 },
      { sku: 'SNT-GRW-OLV-BSP', size: 'Bespoke', stockQty: 20 },
    ],
  },
  {
    slug: 'clarity',
    name: 'Clarity',
    collectionName: 'Collection 001 — Becoming',
    lookNumber: 3,
    colourName: 'Stone Grey',
    colourHex: '#8b8a86',
    priceMinor: 18500000, // ₦185,000
    currency: 'NGN',
    story:
      'A quieter finish to the collection. Stone grey gives the silhouette an unbroken line, with geometric embroidery held close to the pocket and cuffs.',
    details:
      'Long sleeves, an extended covered placket and a straight, softly falling body. A small band of geometric embroidery sits along the chest pocket and cuffs.',
    isMadeToOrder: true,
    editionLimit: 50,
    variants: [
      { sku: 'SNT-CLR-GRY-S', size: 'S', stockQty: 10 },
      { sku: 'SNT-CLR-GRY-M', size: 'M', stockQty: 15 },
      { sku: 'SNT-CLR-GRY-L', size: 'L', stockQty: 15 },
      { sku: 'SNT-CLR-GRY-XL', size: 'XL', stockQty: 10 },
      { sku: 'SNT-CLR-GRY-BSP', size: 'Bespoke', stockQty: 20 },
    ],
  },
];

async function seed() {
  for (const item of DEMO_PRODUCTS) {
    const { variants, ...productData } = item;
    const existing = await db
      .select({ id: products.id })
      .from(products)
      .where(eq(products.slug, productData.slug))
      .limit(1);

    let productId;
    if (existing.length > 0) {
      productId = existing[0].id;
      await db
        .update(products)
        .set({ ...productData, isActive: true })
        .where(eq(products.id, productId));
    } else {
      const [inserted] = await db
        .insert(products)
        .values({ ...productData, isActive: true })
        .returning({ id: products.id });
      productId = inserted.id;
    }

    for (const v of variants) {
      const existingVar = await db
        .select({ id: productVariants.id })
        .from(productVariants)
        .where(eq(productVariants.sku, v.sku))
        .limit(1);

      if (existingVar.length === 0) {
        await db.insert(productVariants).values({
          productId,
          sku: v.sku,
          size: v.size,
          stockQty: v.stockQty,
          reservedQty: 0,
          isActive: true,
        });
      }
    }

    console.log(`Seeded product: ${productData.name} (${variants.length} variants)`);
  }

  await pool.end();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
