import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { MemoryRouter } from 'react-router-dom';
import DashboardPage, { buildDemoItineraries } from './pages/DashboardPage';
import LocalDiscoveryPage from './pages/LocalDiscoveryPage';
import { api, listPlaces } from './services/plannerApi';
import { searchPlacesAcrossIndonesia } from './services/placesService';

jest.mock('react-leaflet', () => ({
  MapContainer: ({ children }) => <div data-testid="map">{children}</div>,
  TileLayer: () => null,
  Marker: ({ children }) => <div>{children}</div>,
  Popup: ({ children }) => <div>{children}</div>,
  Polyline: () => null,
  useMap: () => ({ fitBounds: jest.fn(), setView: jest.fn() }),
}));

jest.mock('leaflet', () => ({
  Icon: { Default: { prototype: {}, mergeOptions: jest.fn() } },
  icon: jest.fn(() => ({})),
  divIcon: jest.fn(() => ({})),
  latLngBounds: jest.fn(() => ({ extend: jest.fn() })),
}));

jest.mock('./services/plannerApi', () => ({
  ...jest.requireActual('./services/plannerApi'),
  api: jest.fn(),
  listPlaces: jest.fn(),
}));

jest.mock('./services/placesService', () => ({
  ...jest.requireActual('./services/placesService'),
  searchPlacesAcrossIndonesia: jest.fn(),
}));

const VALID_TASTE_CATEGORIES = new Set([
  'nature',
  'culture',
  'food',
  'staycation',
  'craft',
  'beach',
  'attraction',
]);

let container;
let root;

beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(),
    removeListener: jest.fn(),
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  });
  if (!global.IntersectionObserver) {
    global.IntersectionObserver = class IntersectionObserver {
      observe() {}
      unobserve() {}
      disconnect() {}
    };
  }
  const sonobudoyo = {
    id: 'yog-sonobudoyo',
    name: 'Museum Sonobudoyo Unit I',
    destinationId: 'yogyakarta',
    kind: 'attraction',
    categories: ['culture', 'attraction'],
    coordinates: { lat: -7.80275, lng: 110.3638 },
    address: 'Jl. Pangurakan No. 6, Ngupasan, Gondomanan, Yogyakarta',
    prices: [{ amountIdr: 10000, basis: 'person', evidence: { status: 'checked' } }],
    identityEvidence: {
      status: 'checked',
      sourceRef: 'https://sonobudoyo.jogjaprov.go.id',
      checkedAt: '2026-11-30T10:00:00+07:00',
    },
    locationEvidence: { status: 'checked' },
    isLocalBusiness: null,
    localBusinessEvidence: { status: 'unverified' },
  };
  api.mockResolvedValue({
    places: [sonobudoyo],
    cityNames: { yogyakarta: 'Yogyakarta' },
    imageUrls: {
      'yog-sonobudoyo':
        'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c4/Museum_Sonobudoyo_2025.jpg/960px-Museum_Sonobudoyo_2025.jpg',
    },
  });
  listPlaces.mockResolvedValue({
    places: [sonobudoyo],
  });
  searchPlacesAcrossIndonesia.mockResolvedValue([]);
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  localStorage.clear();
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.clearAllMocks();
});

test('buildDemoItineraries aligns destinationId, address, and TASTE_OPTIONS categories', () => {
  const demos = buildDemoItineraries();
  expect(demos).toHaveLength(2);

  const [padang, rajaAmpat] = demos;
  expect(padang.id).toBe('demo-padang-3d');
  expect(padang.request.destinationId).toBe('osm--92476_10036326');
  expect(padang.request.destinationName).toBe('Padang');
  expect(padang.request.timezone).toBe('Asia/Jakarta');
  expect(padang.request.transportMode).toBe('driving');
  expect(padang.request.objective).toBe('balanced');
  expect(padang.request.budget.originalBasis).toBe('group');
  expect(padang.places.every((p) => p.destinationId === 'osm--92476_10036326' && Boolean(p.address))).toBe(true);

  expect(rajaAmpat.id).toBe('demo-rajaampat-3d');
  expect(rajaAmpat.request.destinationId).toBe('osm--71256_13030345');
  expect(rajaAmpat.request.destinationName).toBe('Raja Ampat');
  expect(rajaAmpat.request.timezone).toBe('Asia/Jakarta');
  expect(rajaAmpat.request.transportMode).toBe('driving');
  expect(rajaAmpat.request.objective).toBe('balanced');
  expect(rajaAmpat.request.budget.originalBasis).toBe('group');
  expect(rajaAmpat.places.every((p) => p.destinationId === 'osm--71256_13030345' && Boolean(p.address))).toBe(true);

  const allInterests = demos.flatMap((d) => d.request.interests);
  const allPlaceCategories = demos.flatMap((d) => d.places.flatMap((p) => p.categories));
  expect(allInterests.every((cat) => VALID_TASTE_CATEGORIES.has(cat))).toBe(true);
  expect(allPlaceCategories.every((cat) => VALID_TASTE_CATEGORIES.has(cat))).toBe(true);
  expect(allInterests).toContain('staycation');
  expect(allPlaceCategories).toContain('staycation');

  for (const demo of demos) {
    for (const place of demo.places) {
      expect(place.identityEvidence.status).not.toBe('verified');
      expect(place.locationEvidence.status).not.toBe('verified');
      expect(place.durationEvidence.status).not.toBe('verified');
      expect(place.openingEvidence.status).not.toBe('verified');
      expect(place.prices[0].evidence.status).not.toBe('verified');
    }
  }
});

test('DashboardPage smoke renders demo itinerary mode cleanly', async () => {
  await act(async () => {
    root.render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        initialEntries={['/dashboard?demo=1']}
      >
        <DashboardPage />
      </MemoryRouter>
    );
  });
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 150));
  });
  expect(container.textContent).toContain('Jelajah Kuliner & Budaya Padang (3 Hari)');
});

test('LocalDiscoveryPage smoke renders planning catalog cleanly', async () => {
  await act(async () => {
    root.render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        initialEntries={['/discovery']}
      >
        <LocalDiscoveryPage />
      </MemoryRouter>
    );
  });
  expect(api).toHaveBeenCalledWith('/discovery/places', undefined, undefined);
  expect(container.textContent).toContain('Museum Sonobudoyo Unit I');
});
