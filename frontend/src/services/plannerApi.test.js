import { api } from './plannerApi';

test('slow destination lookup ends with a retryable message after 30 seconds', async () => {
  jest.useFakeTimers();
  const previousFetch = global.fetch;
  global.fetch = jest.fn((_, options) => new Promise((_, reject) => {
    options.signal.addEventListener('abort', () => {
      reject(new DOMException('Aborted', 'AbortError'));
    });
  }));
  try {
    const request = api('/destinations/lookup?q=Banten');
    jest.advanceTimersByTime(30000);
    await expect(request).rejects.toThrow('Nama daerahmu tetap tersimpan');
  } finally {
    global.fetch = previousFetch;
    jest.useRealTimers();
  }
});
