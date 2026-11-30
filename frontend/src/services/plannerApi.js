const BASE = (process.env.REACT_APP_API_URL || "/api/v1").replace(/\/$/, "");
export async function api(path, body, signal) {
  const controller = new AbortController();
  const abort = () => controller.abort();
  if (signal) {
    if (signal.aborted) abort();
    else signal.addEventListener("abort", abort);
  }
  const timeoutMs = path.startsWith("/destinations/lookup?") ? 30000 :
    path.startsWith("/destinations/") || path === "/itineraries/plan" ||
    path === "/itineraries/replan" ? 65000 : 20000;
  let timedOut = false;
  const timeout = setTimeout(() => { timedOut = true; abort(); }, timeoutMs);
  try {
    const res = await fetch(`${BASE}${path}`, {
      method: body === undefined ? "GET" : "POST",
      headers: body === undefined ? {} : { "Content-Type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
    const data = await res.json();
    if (!res.ok) {
      const message = [
        data.error?.message || "Permintaan gagal",
        ...Object.values(data.error?.fields || {}),
      ].join("; ");
      const err = new Error(message);
      err.status = res.status;
      err.code = data.error?.code;
      err.fields = data.error?.fields;
      err.retryable = data.error?.retryable ?? (res.status >= 500);
      throw err;
    }
    return data;
  } catch (e) {
    if (e.name === "AbortError" && timedOut && path.startsWith("/destinations/lookup?")) {
      const err = new Error("Pencarian daerah terlalu lama. Nama daerahmu tetap tersimpan; coba lagi beberapa saat.");
      err.status = 504;
      err.retryable = true;
      throw err;
    }
    if (e.name === "AbortError") {
      const err = new Error("Permintaan dibatalkan atau melebihi batas waktu. Coba lagi.");
      err.status = 504;
      err.retryable = true;
      throw err;
    }
    if (e instanceof TypeError || e instanceof SyntaxError) {
      const err = new Error("Backend belum dapat dihubungi. Jalankan FastAPI dan periksa konfigurasi API.");
      err.status = 503;
      err.retryable = true;
      throw err;
    }
    throw e;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abort);
  }
}
export const listPlaces = (signal) => api("/places", undefined, signal);
