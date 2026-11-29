import { api } from './plannerApi';

// Discovery only displays records returned by the Tripin backend. Browser
// bundles must never contain a Google Places key or invent place metadata.
const categoryFor = (place) => {
  if (place.kind === 'food') return 'Culinary';
  if (place.kind === 'lodging') return 'Lodging';
  if (place.categories?.includes('nature')) return 'Nature';
  if (place.categories?.includes('culture') || place.categories?.includes('history')) return 'Heritage';
  return 'Wisata';
};

const money = (amount) => amount == null ? null :
  amount === 0 ? 'Gratis' : `Rp${amount.toLocaleString('id-ID')}`;

export function mapPlanningPlace(place) {
  const category = categoryFor(place);
  return {
    id: place.id, name: place.name, city: place.destinationId === 'yogyakarta' ? 'Yogyakarta' : place.destinationId,
    category, kind: place.kind, lat: place.coordinates?.lat ?? null,
    lng: place.coordinates?.lng ?? null, address: place.address || null,
    description: place.address || null, tags: [category], region: place.destinationId === 'yogyakarta' ? 'jawa' : null,
    image: null, rating: null, reviews: null, openHour: null,
    priceLabel: money(place.prices?.find((p) => p.amountIdr != null)?.amountIdr),
    isUMKM: false, isHiddenGem: false, isVerified: false,
    sourceLabel: 'Katalog perencana Tripin', sourceUrl: null,
  };
}

export function mapDemoPlace(place) {
  const category = categoryFor(place);
  return {
    id: place.id, name: place.name, city: place.metro_area,
    area: place.administrative_area, category, kind: place.kind,
    lat: place.coordinates?.lat ?? null, lng: place.coordinates?.lng ?? null,
    address: place.address, description: place.address,
    tags: [category], region: 'jawa', image: null, rating: null, reviews: null,
    openHour: null, priceLabel: money(place.ticket_price_idr),
    isUMKM: false, isHiddenGem: false, isVerified: false,
    sourceLabel: 'Sampel demo Jabodetabek', sourceUrl: place.source_url,
    checkedOn: place.checked_on || null, demo: true,
  };
}

export async function searchPlacesAcrossIndonesia({ query = '' } = {}) {
  const places = [];
  for (let offset = 0; offset <= 10000; offset += 100) {
    const params = new URLSearchParams({ limit: '100' });
    if (query.trim()) params.set('q', query.trim());
    if (offset) params.set('offset', String(offset));
    const result = await api(`/demo/places?${params}`);
    places.push(...(result.places || []).map(mapDemoPlace));
    if (!result.hasMore) return places;
  }
  throw new Error('Katalog demo terlalu besar untuk dimuat sekaligus.');
}
