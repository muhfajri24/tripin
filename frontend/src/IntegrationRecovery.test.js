import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import { Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Create from './pages/CreateItineraryPage';
import Result from './pages/ItineraryResultPage';
import { saveTrip } from './services/itineraryStorage';

jest.mock('./components/TripView', () => () => <p>Canonical trip view</p>);
const fs = require('fs');
const path = require('path');
const fixture = () => JSON.parse(fs.readFileSync(path.resolve(process.cwd(), '../contracts/fixtures/valid/itinerary-snapshot.json'), 'utf8'));
let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  localStorage.clear();
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); jest.restoreAllMocks(); });
async function render(element, entry = '/create', route = '/create') {
  await act(async () => root.render(<MemoryRouter future={{v7_startTransition:true,v7_relativeSplatPath:true}} initialEntries={[entry]}><Routes><Route path={route} element={element} /></Routes></MemoryRouter>));
}
const button = (name) => [...container.querySelectorAll('button')].find((b) => b.textContent.includes(name));
const response = (data) => ({ok:true,json:async()=>data});
const cityCatalog = (area, hotel = null) => {
  const id = area === 'Surabaya' ? 'osm--724628_11273777' : 'osm--840950_11518890';
  const center = area === 'Surabaya' ? {lat:-7.24628,lng:112.73777} : {lat:-8.4095,lng:115.1889};
  const museum = {...fixture().places[0], id:'museum-1', kind:'attraction', destinationId:id, coordinates:center};
  return {destinationId:id,name:area,center,places:[museum,...(hotel ? [hotel] : [])]};
};
async function chooseCity(area) {
  const input = container.querySelector('#first-destination');
  await act(async () => Simulate.change(input, {target:{value:area}}));
  await act(async () => Simulate.click(button('Lanjut')));
}
async function completeRemainingSteps() {
  await act(async () => Simulate.click(button('2 Hari')));
  await act(async () => Simulate.click(button('Lanjut')));
  await act(async () => Simulate.click(button('Budaya & Sejarah')));
  await act(async () => Simulate.click(button('Lanjut')));
  await act(async () => Simulate.click(button('Pasangan')));
  await act(async () => Simulate.click(button('Lanjut')));
  await act(async () => Simulate.change(container.querySelector('#wizard-budget'), {target:{value:'2000.000'}}));
  await act(async () => Simulate.click(button('Lanjut')));
  await act(async () => Simulate.click(button('Explore More')));
  await act(async () => Simulate.click(button('Lanjut ke review')));
}

test('destination lookup failure keeps typed city and can be retried', async () => {
  let failed = false;
  global.fetch = jest.fn(async (url) => {
    if (url.includes('/destinations/lookup')) {
      if (!failed) { failed = true; throw new TypeError('offline'); }
      return response(cityCatalog('Bali'));
    }
    return response({places:fixture().places});
  });
  await render(<Create />);
  expect(container.textContent).toContain('Mau liburan ke kota mana?');
  await chooseCity('Bali');
  expect(container.querySelector('#first-destination').value).toBe('Bali');
  expect(container.querySelector('[role=alert]').textContent).toContain('Backend belum dapat dihubungi');
  await act(async () => Simulate.click(button('Cari daerah')));
  await act(async () => Simulate.click(button('Lanjut')));
  expect(container.textContent).toContain('Kapan & berapa hari di Bali?');
});

test('destination passed from landing surfaces error when lookup fails', async () => {
  global.fetch = jest.fn(async (url) => url.includes('/requests/parse')
    ? response({draft:{destinationName:'Bali', interests:[]}, missingFields:['days','interests'], ambiguities:[], parserSource:'deterministic-id-v3'})
    : url.includes('/destinations/lookup')
    ? {ok:false,json:async()=>({error:{message:'Daerah belum tersedia'}})}
    : response({places:fixture().places}));
  await render(<Create />, {pathname:'/create',state:{destination:'Bali'}});
  await act(async () => { await Promise.resolve(); });
  expect(container.querySelector('#first-destination').value).toBe('Bali');
  expect(container.textContent).toContain('Daerah belum tersedia');
  expect(container.textContent).not.toContain('Tempat seperti apa');
});

test('all 7 parameters reach Additional screen without bloated clarify form or free-text prompt', async () => {
  global.fetch = jest.fn(async (url) => url.includes('/destinations/lookup')
    ? response(cityCatalog('Bali'))
    : url.includes('/itineraries/plan')
    ? response({itinerary:fixture(), conflicts:[]})
    : response({places:fixture().places}));
  await render(<Create />);
  await chooseCity('Bali');
  await completeRemainingSteps();
  expect(container.textContent).toContain('Rancang perjalanan di Bali');
  expect(container.textContent).toContain('Rp\u00a02.000.000');
  expect(container.textContent).toContain('Explore More');
  expect(container.textContent).not.toContain('Menginap di hotel mana?');
  expect(button('Susun dengan data yang ada').disabled).toBe(false);
  expect(global.fetch.mock.calls.some(([url])=>url.includes('/requests/parse'))).toBe(false);
  await act(async () => Simulate.click(button('Susun dengan data yang ada')));
  const planCall = global.fetch.mock.calls.find(([url]) => url.includes('/itineraries/plan'));
  const request = JSON.parse(planCall[1].body).request;
  expect(request.days).toBe(2);
  expect(request.lodging).toBeNull();
  expect(request.objective).toBe('explore');
  expect(request.budget.totalIdr).toBe(2000000);
});

test('padang 5 hari staycation kuliner alam brief preserves 5 days and skips interests step', async () => {
  global.fetch = jest.fn(async (url) => url.includes('/requests/parse')
    ? response({draft:{destinationName:'Padang', days:5, interests:['staycation','food','nature'],
      periodPreferences:[]}, missingFields:['startDate','adults','budgetAmountIdr','objective'],
      ambiguities:[], parserSource:'deterministic-id-v3'})
    : url.includes('/destinations/lookup') ? response(cityCatalog('Padang'))
    : url.includes('/itineraries/plan') ? response({itinerary:fixture(), conflicts:[]})
    : response({places:fixture().places}));
  await render(<Create />, {pathname:'/create', state:{promptText:'saya mau ke padang 5 hari, staycation, kuliner, alam'}});
  await act(async () => { await Promise.resolve(); });
  // Step 1 shows prefilled 5 hari instead of resetting to 1
  expect(container.textContent).toContain('Kapan & berapa hari di Padang?');
  expect(container.textContent).toContain('5 hari');
  await act(async () => Simulate.click(button('Lanjut')));
  // Skips Step 2 (Jenis Perjalanan) because staycation/kuliner/alam already provided!
  expect(container.textContent).toContain('Liburan ini bersama siapa?');
  await act(async () => Simulate.click(button('Pasangan')));
  await act(async () => Simulate.click(button('Lanjut')));
  await act(async () => Simulate.change(container.querySelector('#wizard-budget'), {target:{value:'8000.000'}}));
  expect(container.textContent).toContain('Rp\u00a08.000.000');
  await act(async () => Simulate.click(button('Lanjut')));
  await act(async () => Simulate.click(button('Time Efficient')));
  await act(async () => Simulate.click(button('Lanjut ke review')));
  await act(async () => Simulate.click(button('Susun dengan data yang ada')));
  const request = JSON.parse(global.fetch.mock.calls.find(([url])=>url.includes('/itineraries/plan'))[1].body).request;
  expect(request.destinationName).toBe('Padang');
  expect(request.days).toBe(5);
  expect(request.interests).toEqual(['staycation','food','nature']);
  expect(request.budget.totalIdr).toBe(8000000);
  expect(request.objective).toBe('travel_time');
});

test('dashboard brief with explicit dates skips straight to missing budget and priority', async () => {
  global.fetch = jest.fn(async (url) => url.includes('/requests/parse')
    ? response({draft:{destinationName:'Bali', startDate:'2026-12-12', endDate:'2026-12-13', days:2, interests:['culture'],
      companionId:'couple', adults:2, periodPreferences:[]}, missingFields:['budgetAmountIdr','objective'],
      ambiguities:[], parserSource:'deterministic-id-v3'})
    : url.includes('/destinations/lookup') ? response(cityCatalog('Bali'))
    : url.includes('/itineraries/plan') ? response({itinerary:fixture(), conflicts:[]})
    : response({places:fixture().places}));
  await render(<Create />, {pathname:'/create', state:{promptText:'Ke Bali 12-13 Desember 2026 berdua, wisata budaya'}});
  await act(async () => { await Promise.resolve(); });
  expect(container.querySelector('#wizard-budget')).not.toBeNull();
  expect(container.textContent).not.toContain('Liburan ini bersama siapa?');
  await act(async () => Simulate.change(container.querySelector('#wizard-budget'), {target:{value:'800000'}}));
  await act(async () => Simulate.click(button('Lanjut')));
  await act(async () => Simulate.click(button('Budget Friendly')));
  await act(async () => Simulate.click(button('Lanjut ke review')));
  await act(async () => Simulate.click(button('Susun dengan data yang ada')));
  const request = JSON.parse(global.fetch.mock.calls.find(([url])=>url.includes('/itineraries/plan'))[1].body).request;
  expect(request.destinationName).toBe('Bali');
  expect(request.interests).toEqual(['culture']);
  expect(request.travelers.adults).toBe(2);
  expect(request.budget.totalIdr).toBe(800000);
  expect(request.objective).toBe('budget');
});

test('Banyuwangi brief with dates routes cleanly through category, companion, budget and priority', async () => {
  global.fetch = jest.fn(async (url) => url.includes('/requests/parse')
    ? response({draft:{destinationName:'Banyuwangi', startDate:'2026-12-12', endDate:'2026-12-14', days:3, interests:[], periodPreferences:[]},
      missingFields:['interests','companionId','budgetAmountIdr','objective'], ambiguities:[], parserSource:'deterministic-id-v3'})
    : url.includes('/destinations/lookup') ? response(cityCatalog('Banyuwangi'))
    : response({places:fixture().places}));
  await render(<Create />, {pathname:'/create', state:{promptText:'Saya mau ke Banyuwangi 12-14 desember 2026'}});
  await act(async () => { await Promise.resolve(); });
  expect(container.textContent).toContain('Tempat seperti apa yang mau kamu kunjungi di Banyuwangi?');
  await act(async () => Simulate.click(button('Budaya & Sejarah')));
  await act(async () => Simulate.click(button('Lanjut')));
  expect(container.textContent).toContain('Liburan ini bersama siapa?');
  await act(async () => Simulate.click(button('Pasangan')));
  await act(async () => Simulate.click(button('Lanjut')));
  expect(container.querySelector('#wizard-budget')).not.toBeNull();
});

test.each(['Purwakarta', 'Surabaya'])('dashboard sentence with comma resolves %s before missing questions', async (city) => {
  const brief = `saya mau ke ${city.toLowerCase()}, 2 hari`;
  global.fetch = jest.fn(async (url) => url.includes('/requests/parse')
    ? response({draft:{destinationName:brief, days:2, interests:[], periodPreferences:[]},
      missingFields:['startDate','interests','companionId','budgetAmountIdr','objective'], ambiguities:[], parserSource:'deterministic-id-v3'})
    : url.includes('/destinations/lookup') ? response(cityCatalog(city))
    : response({places:fixture().places}));
  await render(<Create />, {pathname:'/create', state:{promptText:brief}});
  await act(async () => { await Promise.resolve(); });
  const lookupUrl = global.fetch.mock.calls.find(([url])=>url.includes('/destinations/lookup'))?.[0];
  expect(lookupUrl.toLowerCase()).toContain(`q=${city.toLowerCase()}`);
  expect(container.textContent).toContain(`Kapan & berapa hari di ${city}?`);
});

test('result uses latest stored revision over stale navigation state', async () => {
  const old = fixture();
  saveTrip({...old,revision:7});
  await render(<Result />, {pathname:`/itinerary/${old.id}`,state:{trip:old}}, '/itinerary/:id');
  expect(container.querySelector('header').textContent).toContain('revisi 7');
});
test('invalid result ID never falls back to a saved trip', async () => {
  const trip = fixture();
  saveTrip(trip);
  await render(<Result />, {pathname:'/itinerary/missing',state:{trip}}, '/itinerary/:id');
  expect(container.textContent).toContain('Trip tidak ditemukan');
  expect(container.textContent).not.toContain('Canonical trip view');
});
