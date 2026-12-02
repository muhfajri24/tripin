import React from 'react';
import { createRoot } from 'react-dom/client';
import { act } from 'react';
import App from './App';
import SettingsPage from './pages/SettingsPage';
import { LanguageProvider } from './services/i18n';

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

test('App mounts and renders without blank crash', async () => {
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => {
      root.render(<App />);
    });
    console.log('App root HTML length:', container.innerHTML.length);
    if (container.innerHTML.length < 200) {
      console.log('App root content:', container.innerHTML);
    }
    expect(container.innerHTML.length).toBeGreaterThan(2000);
    expect(container.textContent).not.toContain('Terjadi kendala');
    expect(container.textContent).toContain('Rencanakan perjalanan.');
  } finally {
    act(() => root.unmount());
    container.remove();
  }
});

test('Settings language toggle switches UI immediately between Bahasa Indonesia and English', async () => {
  localStorage.clear();
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => {
      root.render(
        <LanguageProvider>
          <SettingsPage />
        </LanguageProvider>,
      );
    });
    expect(container.textContent).toContain('Pengaturan');
    expect(container.textContent).toContain('Bahasa Aplikasi');
    const enBtn = Array.from(container.querySelectorAll('button')).find(
      (btn) => btn.textContent.trim() === 'English',
    );
    expect(enBtn).toBeTruthy();
    await act(async () => {
      enBtn.click();
    });
    expect(container.textContent).toContain('Application Language');
    expect(container.textContent).toContain('Display Name');
    expect(JSON.parse(localStorage.getItem('tripin_user_settings')).language).toBe('English');
  } finally {
    localStorage.clear();
    act(() => root.unmount());
    container.remove();
  }
});

test('Landing page uses stored English for primary sections and controls', async () => {
  localStorage.setItem('tripin_user_settings', JSON.stringify({ language: 'English' }));
  const container = document.createElement('div');
  document.body.appendChild(container);
  const root = createRoot(container);
  try {
    await act(async () => root.render(<App />));
    expect(container.textContent).toContain('See How It Works');
    expect(container.textContent).toContain('From an Idea to a Practical Route');
    expect(container.querySelector('[aria-label="TRIPIN Home"]')).not.toBeNull();
  } finally {
    await act(async () => root.unmount());
    container.remove();
    localStorage.clear();
  }
});
