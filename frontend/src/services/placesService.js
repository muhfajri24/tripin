import { api, listPlaces } from './plannerApi';

// Discovery only displays records returned by the Tripin backend. Browser
// bundles must never contain a Google Places key or invent place metadata.
const categoryFor = (place) => {
  if (place.kind === 'food') return 'Culinary';
  if (place.kind === 'lodging') return 'Lodging';
  if (place.categories?.includes('craft')) return 'Craft';
  if (place.categories?.includes('nature') || place.categories?.includes('beach')) return 'Nature';
  if (place.categories?.includes('culture') || place.categories?.includes('history')) return 'Heritage';
  return 'Wisata';
};

const inferRegion = (lat, lng) => {
  if (lat == null || lng == null) return null;
  if (lng < 105.6 && lat > -6.1) return 'sumatra';
  if (lng >= 105.0 && lng <= 114.6 && lat <= -5.5 && lat >= -9.0) return 'jawa';
  if (lng > 114.4 && lng <= 127.5 && lat <= -7.2) return 'bali-nusra';
  if (lng >= 108.5 && lng <= 119.2 && lat > -4.5 && lat <= 4.5) return 'kalimantan';
  if (lng >= 118.5 && lng <= 125.6 && lat > -6.5 && lat <= 2.2) return 'sulawesi';
  if (lng > 125.6) return 'maluku-papua';
  return null;
};

const money = (amount) => amount == null ? null :
  amount === 0 ? 'Gratis' : `Rp${amount.toLocaleString('id-ID')}`;
const sourceUrl = (evidence) => /^https?:\/\//i.test(evidence?.sourceRef || '') ? evidence.sourceRef : null;

const formatOpenHour = (windows) => {
  if (!Array.isArray(windows) || windows.length === 0) return null;
  const weekday = (new Date().getDay() + 6) % 7;
  const match = windows.find((w) => w.weekday === weekday) || windows[0];
  return match?.opens && match?.closes ? `${match.opens}–${match.closes}` : null;
};

export function mapPlanningPlace(place, cityLabel = null, imageUrl = null) {
  const category = categoryFor(place);
  const price = place.prices?.find((item) => item.amountIdr != null);
  const identity = place.identityEvidence || {};
  const lat = place.coordinates?.lat ?? null;
  const lng = place.coordinates?.lng ?? null;
  return {
    id: place.id, name: place.name,
    city: place.destinationId === 'yogyakarta' ? 'Yogyakarta' : (cityLabel || place.destinationId),
    category, kind: place.kind, lat, lng, address: place.address || null,
    description: place.address || null, tags: [category],
    region: place.destinationId === 'yogyakarta' ? 'jawa' : inferRegion(lat, lng),
    image: imageUrl || null, rating: null, reviews: null, openHour: formatOpenHour(place.openingWindows),
    priceLabel: price ? `${price.evidence?.status === 'estimated' ? 'Perkiraan ' : ''}${money(price.amountIdr)}` : null,
    isLocalBusiness: place.isLocalBusiness === true && place.localBusinessEvidence?.status === 'checked',
    isHiddenGem: false, isVerified: identity.status === 'checked',
    sourceLabel: 'Katalog perencana Tripin',
    sourceUrl: sourceUrl(identity) || sourceUrl(place.locationEvidence),
    checkedOn: identity.checkedAt || null,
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
    isLocalBusiness: false, isHiddenGem: false, isVerified: false,
    sourceLabel: 'Sampel demo Jabodetabek', sourceUrl: place.source_url,
    checkedOn: place.checked_on || null, demo: true,
  };
}

export async function listDiscoveryPlaces(signal) {
  try {
    const result = await api('/discovery/places', undefined, signal);
    const cityNames = result?.cityNames || {};
    const imageUrls = result?.imageUrls || {};
    if (Array.isArray(result?.places) && result.places.length > 0) {
      const mapped = result.places.map((place) =>
        mapPlanningPlace(place, cityNames[place.destinationId] || null, imageUrls[place.id] || null),
      );
      if (Array.isArray(result?.allCities)) {
        mapped.allCities = result.allCities;
      }
      return mapped;
    }
  } catch (err) {
    if (err?.name === 'AbortError' || err?.status === 504) throw err;
  }
  const fallback = await listPlaces(signal);
  return (fallback?.places || []).map((place) => mapPlanningPlace(place));
}

export async function lookupPlanningDestination(cityQuery, signal) {
  const query = String(cityQuery || '').trim();
  if (!query) return { name: 'Yogyakarta', places: [] };
  const result = await api(`/destinations/lookup?q=${encodeURIComponent(query)}`, undefined, signal);
  const cityLabel = result.name || query;
  const imageUrls = result?.imageUrls || {};
  return {
    name: cityLabel,
    places: (result.places || []).map((place) =>
      mapPlanningPlace(place, cityLabel, imageUrls[place.id] || null),
    ),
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
