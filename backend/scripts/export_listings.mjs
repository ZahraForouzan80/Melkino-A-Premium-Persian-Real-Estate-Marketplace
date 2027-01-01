#!/usr/bin/env node
/*
 * MELKINO — export the property dataset for the AI service.
 *
 * The website keeps its listings in assets/js/data.js (a browser IIFE that
 * publishes window.MelkinoData). The Python AI service cannot read a JS file,
 * so this script loads that exact file in a Node VM, evaluates the same
 * `makeListing()` helpers the site uses, and writes a reduced JSON snapshot to
 * backend/data/listings.json. Nothing is duplicated by hand: the JS file stays
 * the single source of truth, and `python -m pytest backend/tests` re-runs this
 * exporter and fails when the snapshot is stale.
 *
 * Usage:  node backend/scripts/export_listings.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { createContext, runInContext } from 'node:vm';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '..', '..');
const dataFile = path.join(repoRoot, 'assets', 'js', 'data.js');
const outFile = path.join(repoRoot, 'backend', 'data', 'listings.json');

const source = fs.readFileSync(dataFile, 'utf8');
const sandbox = { window: {} };
createContext(sandbox);
runInContext(source, sandbox, { filename: 'assets/js/data.js' });

const data = sandbox.window.MelkinoData;
if (!data || !Array.isArray(data.listings)) {
  throw new Error('assets/js/data.js did not publish window.MelkinoData.listings');
}

const labels = (list) => Object.fromEntries((list || []).map((item) => [item.id, item.label]));
const cityLabels = labels(data.cities);
const typeLabels = labels(data.types);
const dealLabels = labels(data.deals);
const amenityLabels = labels(data.amenities);

const round = (value) => Math.round(value * 100) / 100;

const listings = data.listings.map((listing) => ({
  id: listing.id,
  title: listing.title,
  city: listing.city,
  cityLabel: cityLabels[listing.city] || listing.city,
  neighborhood: listing.neighborhood,
  type: listing.type,
  typeLabel: typeLabels[listing.type] || listing.type,
  deal: listing.deal,
  dealLabel: dealLabels[listing.deal] || listing.deal,
  price: round(listing.price), // billion toman (sale price / deposit for rent)
  rent: listing.rent == null ? null : round(listing.rent), // million toman per month
  area: listing.area,
  bedrooms: listing.bedrooms,
  year: listing.year,
  status: listing.status,
  amenities: listing.amenities || [],
  amenityLabels: (listing.amenities || []).map((id) => amenityLabels[id] || id),
  photos: listing.photos,
  video: listing.video === true,
  days: listing.days,
  score: listing.score,
  badge: listing.badge || '',
  image: `assets/img/${listing.image}`,
  url: `properties/${listing.id}/`,
  listingCode: listing.listingCode,
  dateLabel: listing.dateLabel,
  description: listing.description,
  building: (listing.building || []).map(([label, value]) => ({ label, value })),
}));

const payload = {
  generatedFrom: 'assets/js/data.js',
  sourceHash: crypto.createHash('sha256').update(source).digest('hex'),
  units: {
    price: 'billion_toman (deposit for rent listings)',
    rent: 'million_toman_per_month',
    area: 'square_meter',
    year: 'solar_hijri',
  },
  cities: data.cities,
  types: data.types,
  deals: data.deals,
  amenities: data.amenities,
  listings,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(payload, null, 2) + '\n', 'utf8');
console.log(`wrote ${path.relative(repoRoot, outFile)} — ${listings.length} listings, sha ${payload.sourceHash.slice(0, 12)}`);