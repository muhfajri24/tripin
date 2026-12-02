import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Calendar,
  Users,
  MapPin,
  Trash2,
  ArrowRight,
  Plus,
  Compass,
  AlertTriangle,
  Clock,
  Sparkles,
  Search,
  X,
} from "lucide-react";
import { loadTrips, deleteTrip } from "../services/itineraryStorage";
import { Notice, rupiah } from "../components/GuestUI";
import { toast } from "../motion/Toast";
import { useLanguage } from "../services/i18n";

const EASE = [0.22, 1, 0.36, 1];

function formatTripTitle(trip) {
  if (trip.title && !trip.title.toLowerCase().startsWith("itinerary")) {
    return trip.title;
  }
  const dest = trip.request?.destinationName || trip.request?.destinationId || "";
  let cityName = "Nusantara";
  if (dest) {
    cityName = dest
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");
  } else if (trip.places?.[0]?.city) {
    cityName = trip.places[0].city;
  }
  const days = trip.request?.days || (trip.places?.length ? Math.max(1, Math.ceil(trip.places.length / 3)) : 1);
  return `Jelajah ${cityName} (${days} Hari)`;
}

function formatDate(dateStr, locale = "id-ID") {
  if (!dateStr) return "";
  try {
    const d = new Date(`${dateStr}T12:00:00+07:00`);
    return d.toLocaleDateString(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

export default function MyItinerariesPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { t, locale } = useLanguage();

  const [state, setState] = useState(() => {
    try {
      return { trips: loadTrips(), error: "" };
    } catch (e) {
      return { trips: [], error: e.message };
    }
  });

  const [pendingDeleteId, setPendingDeleteId] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [activeQuery, setActiveQuery] = useState("");

  const refreshTrips = () => {
    try {
      setState({ trips: loadTrips(), error: "" });
    } catch (e) {
      setState((s) => ({ ...s, error: e.message }));
    }
  };

  useEffect(() => {
    refreshTrips();
    window.addEventListener("tripin:trips-changed", refreshTrips);
    window.addEventListener("storage", refreshTrips);
    return () => {
      window.removeEventListener("tripin:trips-changed", refreshTrips);
      window.removeEventListener("storage", refreshTrips);
    };
  }, []);

  const handleConfirmDelete = (id) => {
    try {
      deleteTrip(id);
      refreshTrips();
      setPendingDeleteId(null);
      window.dispatchEvent(new Event("tripin:trips-changed"));
      toast.info(t("Perjalanan telah dihapus dari peramban", "Trip deleted from browser"));
    } catch (e) {
      setState((s) => ({ ...s, error: e.message }));
    }
  };

  const tripToDelete = state.trips.find((t) => t.id === pendingDeleteId);
  const normalizedQuery = activeQuery.trim().toLocaleLowerCase("id-ID");
  const visibleTrips = normalizedQuery
    ? state.trips.filter((trip) =>
        [
          formatTripTitle(trip),
          trip.request?.destinationName,
          trip.request?.destinationId,
          ...(trip.places || []).map((place) => place.name),
        ]
          .filter(Boolean)
          .some((value) => value.toLocaleLowerCase("id-ID").includes(normalizedQuery)),
      )
    : state.trips;

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10 text-[#0B3B45]">
      {/* ── OPEN EDITORIAL MASTHEAD ── */}
      <header className="border-b border-[#0B4F5C]/12 pb-3 sm:pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h1 className="editorial-title text-xl sm:text-2xl lg:text-[1.65rem] font-bold text-[#0A1A1C]">
              {t("Rencana Perjalanan", "My Itineraries")}
            </h1>
            {state.trips.length > 0 && (
              <span className="font-mono text-xs font-semibold text-[#0B4F5C]">
                {state.trips.length} {t("tersimpan", "saved")}
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm editorial-body text-[#6B7E85] mt-1.5">
            {t(
              "Rencana tersimpan secara lokal pada peramban ini tanpa akun.",
              "Trips are saved locally in this browser with no account needed.",
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/create")}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2 min-h-[40px] rounded-[6px] font-semibold text-xs sm:text-sm bg-[#F4A261] hover:bg-[#ef944c] text-[#0B3B45] transition-colors focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
        >
          <Plus size={15} strokeWidth={1.75} />
          <span>{t("Susun Rencana Baru", "Plan a New Trip")}</span>
        </button>
      </header>

      {state.trips.length > 0 && (
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            setActiveQuery(searchInput.trim());
          }}
          className="relative flex items-center max-w-xl rounded-full border border-[#0B4F5C]/18 bg-white shadow-soft focus-within:border-[#0B4F5C] transition-colors p-1"
        >
          <input
            type="search"
            inputMode="search"
            aria-label={t("Cari rencana perjalanan", "Search itineraries")}
            placeholder={t("Cari kota, rencana, atau tempat...", "Search cities, trips, or places...")}
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="!border-0 !bg-transparent !shadow-none !outline-none !ring-0 min-w-0 min-h-[36px] sm:min-h-[38px] flex-1 py-1.5 pl-3.5 pr-2 text-xs sm:text-sm text-[#0A1A1C] placeholder:text-[#6B7E85]"
          />
          {activeQuery && (
            <button type="button" aria-label={t("Hapus pencarian rencana", "Clear trip search")} onClick={() => { setSearchInput(""); setActiveQuery(""); }} className="flex h-8 w-8 sm:h-9 sm:w-9 flex-shrink-0 items-center justify-center rounded-full text-[#0B3B45] hover:bg-gray-100">
              <X size={15} aria-hidden="true" />
            </button>
          )}
          <button type="submit" aria-label={t("Cari rencana", "Search trips")} className="flex h-8 w-8 sm:h-9 sm:w-9 flex-shrink-0 items-center justify-center rounded-full bg-[#0B4F5C] text-white hover:bg-[#083b45] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]">
            <Search size={16} aria-hidden="true" />
          </button>
        </form>
      )}

      <Notice error>{state.error}</Notice>

      {state.trips.length > 0 && normalizedQuery && visibleTrips.length === 0 && (
        <p role="status" className="rounded-2xl border border-gray-200 bg-white p-5 text-sm text-[#0B3B45]">
          {t(`Tidak ada rencana yang cocok dengan “${activeQuery}”.`, `No itineraries match “${activeQuery}”.`)}
        </p>
      )}

      {/* ── KONDISI KOSONG (EMPTY STATE) ── */}
      {!state.trips.length && !state.error && (
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="editorial-paper editorial-frame-asym p-6 sm:p-10 text-center max-w-xl mx-auto space-y-4 my-6"
        >
          <div className="w-14 h-14 rounded-[6px] bg-[#D5F5F1] text-[#0B4F5C] border border-[#0B4F5C]/12 flex items-center justify-center mx-auto">
            <Compass size={26} strokeWidth={1.5} />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display font-bold tracking-[-0.025em] text-xl sm:text-2xl text-[#0A1A1C]">
              {t("Belum ada perjalanan", "No itineraries yet")}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7E85] editorial-body max-w-md mx-auto">
              {t(
                "Mulai dari brief atau formulir selera. Rencana perjalanan yang kamu susun akan otomatis tersimpan di sini secara aman.",
                "Start from a brief or preference wizard. Your generated trips can be saved locally right here.",
              )}
            </p>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => navigate("/create")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] text-xs sm:text-sm font-semibold bg-[#0B4F5C] text-[#FFF9F0] hover:bg-[#083B45] transition-colors"
            >
              <Sparkles size={15} strokeWidth={1.5} className="text-[#2EC4B6]" />
              <span>{t("Susun Perjalanan Pertama", "Plan Your First Trip")}</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* ── UNIFORM COMPACT GRID KARTU PERJALANAN ── */}
      {visibleTrips.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2.5 sm:gap-3.5 lg:gap-5 items-stretch">
          {visibleTrips.map((t, idx) => {
            const placesCount = t.places?.length || 0;
            const adults = t.request?.travelers?.adults || 1;
            const days = t.request?.days || 1;
            const startDateFormatted = t.request?.startDate
              ? formatDate(t.request.startDate, locale)
              : "";
            const title = formatTripTitle(t);
            const knownCost = t.totals?.knownCostIdr || 0;
            const unknownCount = t.totals?.unknownCostItems || 0;

            return (
              <motion.article
                key={t.id}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduced ? 0 : 0.32,
                  delay: reduced ? 0 : idx * 0.04,
                  ease: EASE,
                }}
                className="rounded-2xl bg-white border border-[#0B4F5C]/10 shadow-soft hover:shadow-card p-2.5 sm:p-3.5 lg:p-5 flex flex-col justify-between group transition-shadow"
              >
                <div className="space-y-2 lg:space-y-3">
                  {/* Meta Baris Atas: Tanggal & Durasi */}
                  <div className="flex items-center justify-between gap-1.5 flex-wrap">
                    <div className="inline-flex items-center gap-1 font-mono text-[9.5px] sm:text-[10px] lg:text-[10.5px] font-medium text-[#0B4F5C] bg-[#E2F3F0] px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-full">
                      <Calendar size={11} strokeWidth={1.5} />
                      <span className="truncate">
                        {startDateFormatted ? `${startDateFormatted} · ` : ""}
                        {days} {locale === "en-US" ? (days === 1 ? "Day" : "Days") : "Hari"}
                      </span>
                    </div>

                    <div className="inline-flex items-center gap-1 font-mono text-[9.5px] sm:text-[10px] lg:text-[10.5px] font-medium text-[#6B7E85]">
                      <Users size={11} strokeWidth={1.5} />
                      <span>{adults} {locale === "en-US" ? "pax" : "org"}</span>
                    </div>
                  </div>

                  {/* Judul Perjalanan */}
                  <div>
                    <h2 className="text-[13px] sm:text-sm lg:text-base font-display font-semibold tracking-[-0.015em] text-[#0A1A1C] leading-snug line-clamp-2 group-hover:text-[#0B4F5C] transition-colors">
                      {title}
                    </h2>
                    <p className="text-[10.5px] lg:text-xs text-[#6B7E85] mt-1 flex items-center gap-1">
                      <MapPin size={11} strokeWidth={1.5} className="text-[#F4A261] flex-shrink-0" />
                      <span className="truncate">{placesCount} {locale === "en-US" ? "stops" : "tempat"}</span>
                    </p>
                  </div>

                  {/* Cuplikan Tempat (Maksimal 2 di mobile/tablet, 3 di laptop) */}
                  {t.places && t.places.length > 0 && (
                    <div className="hidden sm:flex flex-wrap gap-1 pt-0.5">
                      {t.places.slice(0, 3).map((p) => (
                        <span
                          key={p.id}
                          className="text-[10px] lg:text-[11px] font-medium bg-[#FFF9F0] text-[#0B3B45] px-2 py-0.5 rounded-md border border-[#0B4F5C]/12 truncate max-w-[140px] lg:max-w-[170px]"
                        >
                          {p.name}
                        </span>
                      ))}
                      {t.places.length > 3 && (
                        <span className="font-mono text-[10px] text-[#6B7E85] px-1 py-0.5">
                          +{t.places.length - 3}
                        </span>
                      )}
                    </div>
                  )}

                  {/* Estimasi Biaya Jujur */}
                  <div className="pt-1.5 border-t border-[#0B4F5C]/8 flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="inline-block bg-[#FFF3D6] text-[#8A4F0F] font-bold text-[10px] sm:text-[10.5px] lg:text-xs px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-md">
                      {rupiah(knownCost)}
                    </span>
                    {unknownCount > 0 ? (
                      <span className="font-mono text-[9.5px] lg:text-[10px] font-medium text-[#0B4F5C] bg-[#E2F3F0] px-1.5 py-0.5 rounded-md">
                        +{unknownCount} {locale === "en-US" ? "unverified" : "variatif"}
                      </span>
                    ) : (
                      <span className="hidden lg:inline-block font-mono text-[10px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                        {locale === "en-US" ? "itemized" : "terinci"}
                      </span>
                    )}
                  </div>
                </div>

                {/* Tombol Aksi */}
                <div className="flex items-center justify-between gap-1.5 pt-2.5 mt-2.5 lg:pt-3.5 lg:mt-3.5 border-t border-[#0B4F5C]/10">
                  <button
                    type="button"
                    onClick={() => setPendingDeleteId(t.id)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 lg:px-3 lg:py-2 rounded-xl text-[11px] lg:text-xs font-bold text-red-600 hover:bg-red-50 transition-colors"
                    title={locale === "en-US" ? "Delete this itinerary" : "Hapus perjalanan ini"}
                    aria-label={locale === "en-US" ? "Delete this itinerary" : "Hapus perjalanan ini"}
                  >
                    <Trash2 size={13} />
                    <span className="hidden sm:inline">{locale === "en-US" ? "Delete" : "Hapus"}</span>
                  </button>

                  <Link
                    to={`/itinerary/${t.id}`}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 sm:py-2 lg:px-4 lg:py-2.5 rounded-xl text-[11px] sm:text-xs lg:text-sm font-extrabold bg-[#0B4F5C] text-[#FBF5E9] hover:bg-[#083b45] shadow-sm transition-all group-hover:shadow"
                  >
                    <span>{locale === "en-US" ? "Open" : "Buka"}</span>
                    <span className="hidden lg:inline">{locale === "en-US" ? "Trip" : "Rencana"}</span>
                    <ArrowRight size={13} />
                  </Link>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* ── MODAL KONFIRMASI HAPUS PERJALANAN ── */}
      <AnimatePresence>
        {pendingDeleteId && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
          >
            <motion.div
              initial={reduced ? { opacity: 0 } : { scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={reduced ? { opacity: 0 } : { scale: 0.94, opacity: 0 }}
              transition={{ duration: 0.2, ease: EASE }}
              className="bg-white rounded-3xl max-w-sm w-full p-6 shadow-2xl space-y-4 border border-gray-100"
            >
              <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                <AlertTriangle size={24} />
              </div>

              <div className="text-center space-y-1.5">
                <h3 className="font-extrabold text-[#0A1A1C] text-base">
                  {t("Hapus Perjalanan?", "Delete Itinerary?")}
                </h3>
                <p className="text-xs text-[#0B3B45]/75 leading-relaxed">
                  {t("Rencana ", "Itinerary ")}
                  <strong>
                    {tripToDelete ? formatTripTitle(tripToDelete) : t("ini", "this")}
                  </strong>{" "}
                  {t(
                    "akan dihapus secara permanen dari peramban ini.",
                    "will be permanently deleted from this browser.",
                  )}
                </p>
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setPendingDeleteId(null)}
                  className="flex-1 py-2.5 rounded-xl border border-gray-200 text-xs font-bold text-[#0B3B45] hover:bg-gray-50 transition-colors"
                >
                  {t("Batal", "Cancel")}
                </button>
                <button
                  type="button"
                  onClick={() => handleConfirmDelete(pendingDeleteId)}
                  className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-colors shadow-sm"
                >
                  {t("Ya, Hapus", "Yes, Delete")}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
