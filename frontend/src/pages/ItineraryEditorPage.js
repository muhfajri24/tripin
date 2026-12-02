import React, { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Lock,
  RefreshCw,
  Save,
  Plus,
} from "lucide-react";
import { api } from "../services/plannerApi";
import { resolveTrip, saveTrip } from "../services/itineraryStorage";
import { Notice, rupiah, time } from "../components/GuestUI";
import PreferenceForm, {
  initialForm,
  toRequest,
} from "../components/PreferenceForm";
import TripView from "../components/TripView";

const ACTION_BADGES = {
  retained: { label: "Dipertahankan", bg: "bg-emerald-50", text: "text-emerald-700", border: "border-emerald-200" },
  moved: { label: "Jadwal Bergeser", bg: "bg-sky/50", text: "text-teal", border: "border-teal/30" },
  replaced: { label: "Diganti Alternatif", bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
  removed: { label: "Dihapus dari Rute", bg: "bg-rose-50", text: "text-rose-700", border: "border-rose-200" },
};

export default function ItineraryEditorPage() {
  const { id } = useParams();
  const location = useLocation();
  const [loaded] = useState(() => {
    const resolved = resolveTrip(id, location.state?.trip);
    return {
      ...resolved,
      error: resolved.error || location.state?.storageError || "",
    };
  });
  const [trip, setTrip] = useState(loaded.trip);
  const [form, setForm] = useState(() =>
    loaded.trip ? initialForm(loaded.trip.request) : initialForm(),
  );
  const [places, setPlaces] = useState([]);
  const [error, setError] = useState(loaded.error);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [before, setBefore] = useState(null);
  const [selected, setSelected] = useState(
    () => loaded.trip?.days.flatMap((d) => d.stops.map((s) => s.placeId)) || [],
  );
  const [locks, setLocks] = useState({});
  const [add, setAdd] = useState("");
  const [closeId, setCloseId] = useState("");
  const [closeDate, setCloseDate] = useState(
    loaded.trip?.request.startDate || "",
  );
  const [effective, setEffective] = useState(
    loaded.trip
      ? loaded.trip.replanState?.progress
          ?.find((p) => p.date === loaded.trip.request.startDate)
          ?.notBefore.slice(0, 16) ||
          `${loaded.trip.request.startDate}T${loaded.trip.request.dayWindows[0].start}`
      : "",
  );
  const [current, setCurrent] = useState("start");
  const [saved, setSaved] = useState("");
  useEffect(() => {
    if (!loaded.trip) return undefined;
    const c = new AbortController();
    api(`/places?destinationId=${encodeURIComponent(loaded.trip.request.destinationId)}`, undefined, c.signal)
      .then((d) => setPlaces(d.places))
      .catch((e) => {
        if (!c.signal.aborted) {
          setPlaces(loaded.trip.places);
          setError(`${e.message} Kandidat editor memakai snapshot trip tersimpan.`);
        }
      });
    return () => c.abort();
  }, [loaded.trip]);
  if (!trip)
    return (
      <div className="card">
        <h1 className="page-title">Trip tidak ditemukan</h1>
        <Notice error>{error}</Notice>
        <Link to="/my-itineraries">My Trips</Link>
      </div>
    );
  const stops = trip.days.flatMap((d) => d.stops);
  const byId = Object.fromEntries(places.map((p) => [p.id, p]));
  const name = (pid) =>
    byId[pid]?.name || trip.places.find((p) => p.id === pid)?.name || pid;
  async function recalculate(disruption) {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      const response = await api("/itineraries/replan", {
        itinerary: trip,
        expectedRevision: trip.revision,
        effectiveAt: `${effective}:00+07:00`,
        currentLocation:
          current === "start"
            ? trip.request.arrivalAnchor
            : byId[current]?.coordinates || trip.request.arrivalAnchor,
        disruption,
      });
      setBefore(trip);
      setResult(response);
      if (response.revised) {
        setTrip(response.revised);
        setForm(initialForm(response.revised.request));
        setSelected(
          response.revised.days.flatMap((d) => d.stops.map((s) => s.placeId)),
        );
        const progress = response.revised.replanState?.progress?.find(
          (p) => p.date === effective.slice(0, 10),
        );
        if (progress) setEffective(progress.notBefore.slice(0, 16));
        setLocks({});
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  function move(index, offset) {
    const copy = [...selected];
    const target = index + offset;
    if (target < 0 || target >= copy.length) return;
    [copy[index], copy[target]] = [copy[target], copy[index]];
    setSelected(copy);
  }
  function save() {
    try {
      saveTrip(trip);
      setSaved("Revisi tersimpan pada browser ini.");
      setError("");
    } catch (e) {
      setError(e.message);
    }
  }
  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4 pb-2 border-b border-gray-100">
        <div>
          <p className="text-xs font-bold text-teal tracking-wider uppercase">
            Revisi {trip.revision} · validasi backend
          </p>
          <h1 className="text-2xl sm:text-3xl font-black text-charcoal tracking-tight">
            Edit & Reschedule Perjalanan
          </h1>
        </div>
        <div className="w-full sm:w-auto flex flex-wrap items-center gap-2">
          <Link
            className="min-h-[44px] inline-flex items-center justify-center px-4 py-2 rounded-xl text-sm font-bold bg-white border border-gray-200 text-charcoal hover:bg-gray-50 transition-colors shadow-xs"
            to={`/itinerary/${id}`}
            state={{ trip }}
          >
            Lihat hasil
          </Link>
          <button
            type="button"
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold bg-[#F4A261] text-[#0B3B45] hover:bg-[#e89552] transition-colors shadow-sm flex items-center gap-1.5"
            onClick={save}
          >
            <Save size={16} />
            <span>Simpan revisi saat ini</span>
          </button>
        </div>
      </header>

      <Notice>
        Perubahan kontrol belum mengubah hasil sampai Anda menghitung ulang.
        Locked atau completed stops tidak dihapus otomatis. Revisi baru disimpan
        hanya saat tombol Simpan ditekan.
      </Notice>
      {error && <Notice error>{error}</Notice>}
      {saved && <Notice>{saved}</Notice>}

      {/* ── 1. KONDISI PERJALANAN / DISRUPTION SIMULATION ── */}
      <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
        <div className="flex items-center gap-2">
          <RefreshCw size={18} className="text-teal" />
          <h2 className="text-lg font-bold text-charcoal">Kondisi perjalanan</h2>
        </div>

        <div className="grid sm:grid-cols-3 gap-4">
          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-charcoal block">
              Waktu efektif perubahan
            </span>
            <input
              type="datetime-local"
              value={effective}
              onChange={(e) => setEffective(e.target.value)}
              required
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold text-charcoal outline-none focus:border-teal"
            />
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-charcoal block">
              Lokasi saat ini
            </span>
            <select
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold text-charcoal outline-none focus:border-teal"
            >
              <option value="start">Anchor kedatangan</option>
              {places
                .filter((p) => p.coordinates)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </select>
          </label>

          <div className="flex items-end">
            <button
              type="button"
              className="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-[#0B4F5C] text-white hover:bg-[#083e48] transition-colors shadow-xs disabled:opacity-50"
              disabled={busy || !effective}
              onClick={() => recalculate({ type: "delay", minutes: 120 })}
            >
              Simulasi terlambat 2 jam
            </button>
          </div>
        </div>

        <div className="pt-3 border-t border-gray-100 grid sm:grid-cols-3 gap-4 items-end">
          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-charcoal block">
              Tempat ditutup
            </span>
            <select
              value={closeId}
              onChange={(e) => setCloseId(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold text-charcoal outline-none focus:border-teal"
            >
              <option value="">Pilih stop</option>
              {stops.map((s) => (
                <option value={s.placeId} key={s.id}>
                  {name(s.placeId)}
                </option>
              ))}
            </select>
          </label>

          <label className="space-y-1 block">
            <span className="text-xs font-semibold text-charcoal block">
              Tanggal penutupan
            </span>
            <input
              type="date"
              value={closeDate}
              onChange={(e) => setCloseDate(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold text-charcoal outline-none focus:border-teal"
            />
          </label>

          <button
            type="button"
            className="w-full py-2.5 px-4 rounded-xl text-sm font-bold bg-white border border-gray-200 text-charcoal hover:bg-gray-50 transition-colors shadow-xs disabled:opacity-50"
            disabled={busy || !closeId || !closeDate}
            onClick={() =>
              recalculate({
                type: "closure",
                placeId: closeId,
                date: closeDate,
              })
            }
          >
            Terapkan penutupan
          </button>
        </div>
      </section>

      {/* ── 2. AKTIVITAS DAN LOCKS ── */}
      <form
        className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          recalculate({
            type: "edit",
            selectedPlaceIds: selected,
            request: toRequest(form),
            locks,
          });
        }}
      >
        <div>
          <h2 className="text-lg font-bold text-charcoal">Aktivitas dan locks</h2>
          <p className="text-xs text-charcoal-lighter mt-0.5">
            Urutan diedit dalam hari asal; kandidat baru ditambahkan ke hari pertama.
            Backend menolak urutan yang tidak muat. Tanggal/durasi trip harus tetap; buat trip baru untuk mengubahnya.
          </p>
        </div>

        <div className="space-y-2.5">
          {selected.map((pid, i) => {
            const stop = stops.find((s) => s.placeId === pid);
            const lock = locks[pid] ||
              stop?.lock || { type: "none", arrivalAt: null };
            return (
              <div
                className="border border-gray-200 rounded-xl p-3.5 space-y-2.5 bg-gray-50/50 hover:bg-gray-50 transition-colors"
                key={pid}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-teal text-white flex items-center justify-center text-xs font-bold flex-shrink-0">
                      {i + 1}
                    </span>
                    <strong className="text-sm font-bold text-charcoal">
                      {name(pid)}
                    </strong>
                    {stop && (
                      <span className="text-xs text-charcoal-lighter bg-white px-2 py-0.5 rounded-md border border-gray-200">
                        Hari {stop.dayIndex + 1} · {time(stop.arrivalAt)} WIB
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      aria-label={`Naik ${name(pid)}`}
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      className="min-w-[38px] min-h-[38px] p-2 rounded-lg border border-gray-200 bg-white text-charcoal hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                      title="Geser ke atas"
                    >
                      <ArrowUp size={14} />
                    </button>
                    <button
                      type="button"
                      aria-label={`Turun ${name(pid)}`}
                      onClick={() => move(i, 1)}
                      disabled={i === selected.length - 1}
                      className="min-w-[38px] min-h-[38px] p-2 rounded-lg border border-gray-200 bg-white text-charcoal hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors flex items-center justify-center"
                      title="Geser ke bawah"
                    >
                      <ArrowDown size={14} />
                    </button>
                    <button
                      type="button"
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors text-xs font-semibold ml-1 flex items-center gap-1"
                      onClick={() => setSelected(selected.filter((x) => x !== pid))}
                      title="Hapus tempat dari draft"
                    >
                      <Trash2 size={13} />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>

                {stop && (
                  <div className="grid sm:grid-cols-2 gap-3 pt-1 border-t border-gray-200/60">
                    <label className="space-y-1 block">
                      <span className="text-xs font-semibold text-charcoal block flex items-center gap-1">
                        <Lock size={12} className="text-teal" />
                        Kunci jadwal (Lock)
                      </span>
                      <select
                        value={lock.type}
                        onChange={(e) =>
                          setLocks({
                            ...locks,
                            [pid]: {
                              type: e.target.value,
                              arrivalAt:
                                e.target.value === "place_time"
                                  ? stop.arrivalAt
                                  : null,
                            },
                          })
                        }
                        className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-charcoal outline-none focus:border-teal"
                      >
                        <option value="none">Fleksibel (Dapat digeser)</option>
                        <option value="place_day">Kunci tempat dan hari</option>
                        <option value="place_time">Kunci tempat dan waktu tetap</option>
                      </select>
                    </label>

                    <label className="space-y-1 block">
                      <span className="text-xs font-semibold text-charcoal block">
                        Ganti dengan tempat lain
                      </span>
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value) {
                            setSelected(
                              selected.map((x) =>
                                x === pid ? e.target.value : x,
                              ),
                            );
                          }
                        }}
                        className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-medium text-charcoal outline-none focus:border-teal"
                      >
                        <option value="">Pilih pengganti...</option>
                        {places
                          .filter(
                            (p) =>
                              p.kind !== "lodging" &&
                              p.coordinates &&
                              !selected.includes(p.id),
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </label>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Tambah Tempat ke Draft */}
        <div className="flex flex-wrap gap-2 pt-2 items-center">
          <select
            aria-label="Tambah tempat"
            value={add}
            onChange={(e) => setAdd(e.target.value)}
            className="flex-1 min-w-[200px] bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-semibold text-charcoal outline-none focus:border-teal"
          >
            <option value="">Tambah kandidat ke draft...</option>
            {places
              .filter(
                (p) =>
                  p.kind !== "lodging" &&
                  p.coordinates &&
                  !selected.includes(p.id),
              )
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <button
            type="button"
            className="px-4 py-2 rounded-xl text-sm font-bold bg-white border border-gray-200 text-charcoal hover:bg-gray-50 transition-colors shadow-xs disabled:opacity-40 flex items-center gap-1.5"
            disabled={!add}
            onClick={() => {
              setSelected([...selected, add]);
              setAdd("");
            }}
          >
            <Plus size={15} />
            <span>Tambah ke draft</span>
          </button>
        </div>

        <details className="pt-2 border-t border-gray-100">
          <summary className="font-bold text-sm text-charcoal cursor-pointer hover:text-teal transition-colors">
            Edit preferensi dan budget
          </summary>
          <div className="mt-4">
            <PreferenceForm value={form} onChange={setForm} places={places} />
          </div>
        </details>

        <button
          type="submit"
          className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-sm font-bold bg-[#0B4F5C] text-white hover:bg-[#083e48] transition-colors shadow-sm disabled:opacity-50"
          disabled={busy}
        >
          {busy ? "Menghitung ulang…" : "Validasi & terapkan draft"}
        </button>
      </form>

      {/* ── 3. PERBANDINGAN SEBELUM / SESUDAH (EXPLAINABLE DIFF) ── */}
      {result && before && (
        <section className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-5">
          <div>
            <h2 className="text-lg font-bold text-charcoal">
              Perbandingan sebelum & sesudah
            </h2>
            <p className="text-xs text-charcoal-lighter mt-0.5">
              Rincian perubahan rute dan jadwal hasil verifikasi backend canonical.
            </p>
          </div>

          <Notice error={result.status !== "repaired"}>
            {result.status === "repaired"
              ? "Revisi tersedia; periksa asumsi dan data unknown."
              : "Perlu koreksi atau keputusan pengguna; itinerary tidak diganti."}
          </Notice>

          {/* Side by side metric comparison */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/60 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-charcoal-lighter block">
                Sebelum · Revisi {before.revision}
              </span>
              <div className="text-sm font-semibold text-charcoal space-y-1">
                <p>Waktu perjalanan: <span className="font-bold">{before.totals.travelMin} menit</span></p>
                <p>Biaya diketahui: <span className="font-bold">{rupiah(before.totals.knownCostIdr)}</span></p>
                <p>Data belum diverifikasi: <span className="font-bold">{before.totals.unknownCostItems} unknown</span></p>
              </div>
            </div>

            <div className="p-4 rounded-xl border border-teal/20 bg-sky/30 space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-teal block">
                Sesudah · {result.revised ? `Revisi ${result.revised.revision}` : "Draft Ditolak"}
              </span>
              {result.revised ? (
                <div className="text-sm font-semibold text-charcoal space-y-1">
                  <p>Waktu perjalanan: <span className="font-bold text-teal">{result.revised.totals.travelMin} menit</span></p>
                  <p>Biaya diketahui: <span className="font-bold text-teal">{rupiah(result.revised.totals.knownCostIdr)}</span></p>
                  <p>Data belum diverifikasi: <span className="font-bold">{result.revised.totals.unknownCostItems} unknown</span></p>
                </div>
              ) : (
                <p className="text-sm text-charcoal-lighter">Tidak ada revisi yang diterapkan.</p>
              )}
            </div>
          </div>

          {/* Delta pills */}
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            <span className="px-3 py-1 rounded-full bg-gray-100 font-semibold text-charcoal">
              Selisih waktu perjalanan: {result.beforeAfter.travelDeltaMin > 0 ? `+${result.beforeAfter.travelDeltaMin}` : result.beforeAfter.travelDeltaMin} menit
            </span>
            <span className="px-3 py-1 rounded-full bg-gray-100 font-semibold text-charcoal">
              Selisih biaya lengkap: {rupiah(result.beforeAfter.costDeltaIdr)}
            </span>
            {result.beforeAfter.removedOptionalStops > 0 && (
              <span className="px-3 py-1 rounded-full bg-amber-100 text-amber-800 font-semibold">
                {result.beforeAfter.removedOptionalStops} stop opsional dihapus
              </span>
            )}
          </div>

          {/* Action counts breakdown */}
          <div className="flex flex-wrap gap-2 text-xs">
            {['retained', 'moved', 'removed', 'replaced'].map((action) => {
              const count = result.changes.filter((change) => change.action === action).length;
              const meta = ACTION_BADGES[action] || { label: action, bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200" };
              return (
                <span
                  key={action}
                  className={`px-2.5 py-1 rounded-lg border font-semibold ${meta.bg} ${meta.text} ${meta.border}`}
                >
                  {meta.label}: {count}
                </span>
              );
            })}
          </div>

          <p className="text-xs text-charcoal-lighter">
            Angka dihitung dari perubahan backend, bukan penghematan terukur.
          </p>

          {result.disruptedOriginalViolations?.map((v, i) => (
            <Notice error key={i}>
              {v.message}
            </Notice>
          ))}

          {/* Detailed Changes List */}
          {result.changes?.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-gray-100">
              <span className="text-xs font-bold text-charcoal block">Rincian Perubahan per Tempat:</span>
              <ul className="space-y-2">
                {result.changes.map((c) => {
                  const meta = ACTION_BADGES[c.action] || { label: c.action, bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200" };
                  const stopPlaceId = stops.find((s) => s.id === c.stopId)?.placeId || c.stopId.replace("stop-", "");
                  return (
                    <li
                      key={c.stopId}
                      className="p-3 rounded-xl border border-gray-100 bg-gray-50/50 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded-md border font-bold text-[11px] ${meta.bg} ${meta.text} ${meta.border}`}>
                          {meta.label}
                        </span>
                        <strong className="text-charcoal">{name(stopPlaceId)}</strong>
                      </div>
                      <span className="text-charcoal-lighter">{c.explanation}</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          <details className="pt-2 border-t border-gray-100">
            <summary className="font-bold text-sm text-charcoal cursor-pointer hover:text-teal transition-colors">
              Jadwal awal sebelum perubahan
            </summary>
            <div className="mt-4">
              <TripView trip={before} />
            </div>
          </details>
        </section>
      )}

      {/* ── 4. TRIP VIEW HASIL REVISI ── */}
      <TripView trip={trip} />
    </div>
  );
}
