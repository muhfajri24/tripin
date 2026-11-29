import { api } from './plannerApi';
import { mapDemoPlace, mapPlanningPlace, searchPlacesAcrossIndonesia } from './placesService';

jest.mock('./plannerApi', () => ({ api: jest.fn() }));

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
    isVerified: false, isUMKM: false, isHiddenGem: false });
});

test('planning catalog identity does not imply verified hours or free entry', () => {
  const place = mapPlanningPlace({ id: 'osm-1', name: 'Tempat', kind: 'attraction',
    destinationId: 'yogyakarta', coordinates: { lat: -7.8, lng: 110.3 }, prices: [] });
  expect(place).toMatchObject({ priceLabel: null, openHour: null, isVerified: false });
  expect(mapDemoPlace({ id: 'free', name: 'Taman', kind: 'attraction', metro_area: 'Jakarta',
    ticket_price_idr: 0 }).priceLabel).toBe('Gratis');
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
