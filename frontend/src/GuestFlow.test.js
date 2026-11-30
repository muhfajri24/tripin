import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react";
import { Simulate } from "react-dom/test-utils";
import { MemoryRouter } from "react-router-dom";
import Create from "./pages/CreateItineraryPage";
import MyTrips from "./pages/MyItinerariesPage";

jest.mock("./components/MapView", () => () => null);
let container, root;
beforeEach(() => {
  global.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
  localStorage.clear();
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  jest.restoreAllMocks();
});
test("My Trips does not display fictional user history", async () => {
  await act(async () =>
    root.render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <MyTrips />
      </MemoryRouter>,
    ),
  );
  expect(container.textContent).toContain("Belum ada perjalanan");
  expect(container.textContent).not.toContain("Ari Santoso");
});
test("destination, date range, category, companions, exact dot budget and priority reach additional screen", async () => {
  const places = [{id:"p1",name:"Pantai Air Manis",kind:"attraction",
    destinationId:"osm--92476_10036326",coordinates:{lat:-0.996,lng:100.36}}];
  global.fetch = jest.fn().mockImplementation(async (url) => ({ok:true,json:async()=>
    url.includes("/destinations/lookup")
      ? {destinationId:"osm--92476_10036326",name:"Padang",center:{lat:-0.92476,lng:100.36326},places}
      : {places}}));
  await act(async () =>
    root.render(
      <MemoryRouter
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <Create />
      </MemoryRouter>,
    ),
  );
  await act(async () => Simulate.change(container.querySelector('#first-destination'), {target:{value:'Padang'}}));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent === 'Lanjut')));
  expect(container.textContent).toContain('Kapan & berapa hari di Padang?');
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent.includes('5 Hari'))));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent === 'Lanjut')));
  expect(container.textContent).toContain('Tempat seperti apa yang mau kamu kunjungi di Padang?');
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent.includes('Staycation & Relaksasi'))));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent.includes('Kuliner'))));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent === 'Lanjut')));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent.includes('Pasangan'))));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent === 'Lanjut')));
  await act(async () => Simulate.change(container.querySelector('#wizard-budget'), {target:{value:'8000.000'}}));
  expect(container.textContent).toContain("Rp\u00a08.000.000 untuk rombongan");
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent === 'Lanjut')));
  expect(container.textContent).toContain("Budget Friendly");
  expect(container.textContent).toContain("Time Efficient");
  expect(container.textContent).toContain("Explore More");
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent.includes('Explore More'))));
  await act(async () => Simulate.click([...container.querySelectorAll('button')].find((x)=>x.textContent.includes('Lanjut ke review'))));
  expect(container.textContent).not.toContain("Menginap di hotel mana?");
  expect(container.textContent).not.toContain("Lengkapi perkiraan harga lainnya");
  expect(container.textContent).toContain("Susun dengan data yang ada");
  expect(
    [...container.querySelectorAll("button")].find((x) =>
      x.textContent.includes("Susun dengan data yang ada"),
    ).disabled,
  ).toBe(false);
});
