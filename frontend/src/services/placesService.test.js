import { api } from './plannerApi';
import {
  listDiscoveryPlaces,
  lookupPlanningDestination,
  mapDemoPlace,
  mapPlanningPlace,
  searchPlacesAcrossIndonesia,
} from './placesService';

jest.mock('./plannerApi', () => ({ api: jest.fn(), listPlaces: jest.fn() }));

test('demo search uses the backend and keeps missing metadata unknown', async () => {
  api.mockResolvedValueOnce({ places: [{
    id: 'demo-1', name: 'Contoh Tempat', metro_area: 'Bekasi', kind: 'food',
    address: 'Bekasi', source_url: 'https://example.org/place',
    coordinates: { lat: -6.2, lng: 107 }, ticket_price_idr: null,
  }] });
  const [place] = await searchPlacesAcrossIndonesia();
  expect(api).toHaveBeenCalledWith('/demo/places?limit=100');
  expect(place).toMatchObject({ sourceLabel: 'Sampel demo Jabodetabek',
    priceLabel: null, openHour: null, rating: null, reviews: null,
    isVerified: false, isLocalBusiness: false, isHiddenGem: false });
});

test('planning catalog identity does not imply verified hours or free entry', () => {
  const place = mapPlanningPlace({ id: 'osm-1', name: 'Tempat', kind: 'attraction',
    destinationId: 'yogyakarta', coordinates: { lat: -7.8, lng: 110.3 }, prices: [] });
  expect(place).toMatchObject({ priceLabel: null, openHour: null, isVerified: false });
  const withHours = mapPlanningPlace({
    id: 'yog-1', name: 'Museum', kind: 'attraction', destinationId: 'yogyakarta',
    openingWindows: [{ weekday: 0, opens: '08:00', closes: '15:30' }], prices: [],
  });
  expect(withHours.openHour).toBe('08:00–15:30');
  expect(mapDemoPlace({ id: 'free', name: 'Taman', kind: 'attraction', metro_area: 'Jakarta',
    ticket_price_idr: 0 }).priceLabel).toBe('Gratis');
});

test('planning catalog exposes only sourced local-business and price claims', () => {
  const raw = { id: 'food-1', name: 'Warung', kind: 'food',
    destinationId: 'yogyakarta', isLocalBusiness: true,
    localBusinessEvidence: { status: 'unverified' },
    identityEvidence: { status: 'checked', sourceRef: 'https://example.org/place', checkedAt: '2026-11-28T10:00:00+07:00' },
    prices: [{ amountIdr: 25000, evidence: { status: 'estimated' } }],
  };
  const place = mapPlanningPlace(raw);
  expect(place).toMatchObject({ isLocalBusiness: false, isVerified: true,
    sourceUrl: 'https://example.org/place', checkedOn: '2026-11-28T10:00:00+07:00',
    priceLabel: 'Perkiraan Rp25.000' });
  expect(mapPlanningPlace({ ...raw, localBusinessEvidence: { status: 'checked' } }).isLocalBusiness).toBe(true);
  expect(mapPlanningPlace({ ...raw, isLocalBusiness: false,
    localBusinessEvidence: { status: 'checked' } }).isLocalBusiness).toBe(false);
  expect(mapPlanningPlace({ ...raw, isLocalBusiness: null,
    localBusinessEvidence: { status: 'unverified' } }).isLocalBusiness).toBe(false);
});

test('provider failure propagates instead of silently returning mock places', async () => {
  api.mockRejectedValueOnce(new Error('Katalog tidak tersedia'));
  await expect(searchPlacesAcrossIndonesia()).rejects.toThrow('Katalog tidak tersedia');
});

test('demo catalog follows hasMore without presenting the first page as complete', async () => {
  api.mockResolvedValueOnce({ places: [{ id: 'a', name: 'A', kind: 'food', metro_area: 'Bogor' }], hasMore: true });
  api.mockResolvedValueOnce({ places: [{ id: 'b', name: 'B', kind: 'food', metro_area: 'Bogor' }], hasMore: false });
  const places = await searchPlacesAcrossIndonesia();
  expect(places.map((place) => place.id)).toEqual(['a', 'b']);
  expect(api).toHaveBeenNthCalledWith(2, '/demo/places?limit=100&offset=100');
});

test('lookupPlanningDestination maps city name, craft category, imageUrls, and Indonesian region', async () => {
  api.mockResolvedValueOnce({
    destinationId: 'osm--858330_11611670',
    name: 'Lombok',
    imageUrls: {
      'ovt-1': 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Thread_before_dyeing_Tenun_Ikat_Lombok.JPG/960px-Thread_before_dyeing_Tenun_Ikat_Lombok.JPG',
    },
    places: [
      {
        id: 'ovt-1',
        name: 'Desa Tenun Sukarara',
        kind: 'attraction',
        destinationId: 'osm--858330_11611670',
        categories: ['craft'],
        coordinates: { lat: -8.65, lng: 116.29 },
        prices: [],
      },
    ],
  });
  const res = await lookupPlanningDestination('Lombok');
  expect(api).toHaveBeenCalledWith('/destinations/lookup?q=Lombok', undefined, undefined);
  expect(res.name).toBe('Lombok');
  expect(res.places[0]).toMatchObject({
    city: 'Lombok',
    category: 'Craft',
    region: 'bali-nusra',
    image: 'https://upload.wikimedia.org/wikipedia/commons/thumb/0/05/Thread_before_dyeing_Tenun_Ikat_Lombok.JPG/960px-Thread_before_dyeing_Tenun_Ikat_Lombok.JPG',
  });
});

test('listDiscoveryPlaces maps multi-city Indonesian catalog with cityNames, imageUrls, and regions', async () => {
  api.mockResolvedValueOnce({
    cityNames: {
      'osm--92476_10036326': 'Padang',
      'osm--44000_13072000': 'Raja Ampat',
    },
    imageUrls: {
      'p-1': 'https://upload.wikimedia.org/wikipedia/commons/example-padang.jpg',
    },
    places: [
      {
        id: 'p-1',
        name: 'Pantai Air Manis',
        kind: 'attraction',
        destinationId: 'osm--92476_10036326',
        categories: ['beach'],
        coordinates: { lat: -0.996, lng: 100.36 },
        prices: [],
      },
      {
        id: 'p-2',
        name: 'Piaynemo',
        kind: 'attraction',
        destinationId: 'osm--44000_13072000',
        categories: ['nature'],
        coordinates: { lat: -0.56, lng: 130.27 },
        prices: [],
      },
    ],
  });
  const items = await listDiscoveryPlaces();
  expect(api).toHaveBeenCalledWith('/discovery/places', undefined, undefined);
  expect(items[0]).toMatchObject({
    city: 'Padang',
    region: 'sumatra',
    image: 'https://upload.wikimedia.org/wikipedia/commons/example-padang.jpg',
  });
  expect(items[1]).toMatchObject({ city: 'Raja Ampat', region: 'maluku-papua', image: null });
});
