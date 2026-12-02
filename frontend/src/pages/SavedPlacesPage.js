import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Heart,
  MapPin,
  Trash2,
  Plus,
  Compass,
  Sparkles,
  Clock,
  X,
  Search,
} from "lucide-react";
import { listDiscoveryPlaces, searchPlacesAcrossIndonesia } from "../services/placesService";
import PlaceImage from "../components/PlaceImage";
import { toast } from "../motion/Toast";
import { useLanguage } from "../services/i18n";

const EASE = [0.22, 1, 0.36, 1];
const SAVED_STORAGE_KEY = "tripin_saved_place_ids";

const CATEGORY_COLORS = {
  Culinary: { bg: "#F4A261", text: "#FFFFFF", label: "Kuliner" },
  Craft: { bg: "#C8553D", text: "#FFFFFF", label: "Kerajinan" },
  Nature: { bg: "#5E8C61", text: "#FFFFFF", label: "Alam" },
  Heritage: { bg: "#C9A227", text: "#FFFFFF", label: "Sejarah & Budaya" },
  Lodging: { bg: "#2EC4B6", text: "#FFFFFF", label: "Penginapan" },
};

function getCategoryBadge(cat) {
  if (!cat) return { bg: "#0B4F5C", text: "#FFFFFF", label: "Pariwisata" };
  const key = Object.keys(CATEGORY_COLORS).find(
    (k) => k.toLowerCase() === cat.toLowerCase(),
  );
  return CATEGORY_COLORS[key] || { bg: "#0B4F5C", text: "#FFFFFF", label: cat };
}

export default function SavedPlacesPage() {
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { t, isEn } = useLanguage();

  const [savedIds, setSavedIds] = useState(() => {
    try {
      const raw = localStorage.getItem(SAVED_STORAGE_KEY);
      if (raw !== null) {
        return new Set(JSON.parse(raw));
      }
      return new Set();
    } catch {
      return new Set();
    }
  });

  const [allPlaces, setAllPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [selectedPlace, setSelectedPlace] = useState(null);
  const [filterQuery, setFilterQuery] = useState("");

  // Sync listener
  useEffect(() => {
    const handleSync = () => {
      try {
        const raw = localStorage.getItem(SAVED_STORAGE_KEY);
        setSavedIds(raw ? new Set(JSON.parse(raw)) : new Set());
      } catch {
        setSavedIds(new Set());
      }
    };
    window.addEventListener("tripin:saved-places-changed", handleSync);
    window.addEventListener("storage", handleSync);
    return () => {
      window.removeEventListener("tripin:saved-places-changed", handleSync);
      window.removeEventListener("storage", handleSync);
    };
  }, []);

  useEffect(() => {
    if (!selectedPlace) return undefined;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setSelectedPlace(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedPlace]);

  // Fetch places catalog
  useEffect(() => {
    setLoading(true);
    const catalogPromise = searchPlacesAcrossIndonesia({
      query: "",
      category: "all",
      region: "all",
    });
    const serverPromise = listDiscoveryPlaces();

    Promise.allSettled([catalogPromise, serverPromise])
      .then(([demo, planning]) => {
        let cached = [];
        try {
          const rawCache = localStorage.getItem("tripin_saved_places_cache");
          cached = rawCache ? Object.values(JSON.parse(rawCache)) : [];
        } catch {
          cached = [];
        }
        const combined = [
          ...(planning.status === "fulfilled" ? planning.value : []),
          ...(demo.status === "fulfilled" ? demo.value : []),
          ...cached,
        ];
        const byId = new Map();
        for (const item of combined) {
          if (!item?.id) continue;
          const existing = byId.get(item.id);
          if (!existing || (!existing.image && item.image)) {
            byId.set(item.id, item);
          }
        }
        setAllPlaces(Array.from(byId.values()));
        if (demo.status === "rejected" && planning.status === "rejected" && cached.length === 0) {
          setCatalogError("Sebagian tempat tersimpan belum dapat dimuat. Coba lagi saat katalog tersedia.");
        }
      })
      .finally(() => setLoading(false));
  }, []);

  // Remove place from saved
  const handleRemoveSaved = (id, e) => {
    if (e) e.stopPropagation();
    setSavedIds((prev) => {
      const next = new Set(prev);
      next.delete(id);
      try {
        localStorage.setItem(SAVED_STORAGE_KEY, JSON.stringify([...next]));
        window.dispatchEvent(new Event("tripin:saved-places-changed"));
        toast.info("Dihapus dari tempat tersimpan");
      } catch { }
      return next;
    });
  };

  // Filter saved places matching savedIds and query
  const savedPlacesList = useMemo(() => {
    return allPlaces.filter((p) => {
      if (!savedIds.has(p.id)) return false;
      if (!filterQuery.trim()) return true;
      const q = filterQuery.toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        (p.city && p.city.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    });
  }, [allPlaces, savedIds, filterQuery]);

  return (
    <div className="max-w-6xl mx-auto space-y-5 pb-10 text-[#0B3B45]">
      {/* ── OPEN EDITORIAL MASTHEAD ── */}
      <header className="border-b border-[#0B4F5C]/12 pb-3 sm:pb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <div className="flex items-baseline gap-2.5 flex-wrap">
            <h1 className="editorial-title text-xl sm:text-2xl lg:text-[1.65rem] font-bold text-[#0A1A1C]">
              {t("Tempat Tersimpan", "Saved Places")}
            </h1>
            <span className="font-mono text-xs text-[#0B4F5C] font-semibold">
              {savedIds.size} {t("favorit", "saved")}
            </span>
          </div>
          <p className="text-xs sm:text-sm editorial-body text-[#6B7E85] mt-1.5">
            {t(
              "Koleksi destinasi dan usaha lokal Nusantara yang kamu simpan.",
              "Your saved collection of Indonesian destinations and local spots.",
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigate("/discovery")}
          className="inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-[6px] font-semibold text-xs sm:text-sm bg-[#0B4F5C] text-[#FFF9F0] hover:bg-[#083B45] transition-colors focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
        >
          <Compass size={15} strokeWidth={1.5} className="text-[#2EC4B6]" />
          <span>{t("Jelajahi Tempat Lain", "Explore More Places")}</span>
        </button>
      </header>

      {catalogError && <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm">{catalogError}</p>}

      {/* ── SEARCH BAR SUBTIL (JIKA ADA LEBIH DARI 3 TEMPAT) ── */}
      {savedIds.size > 3 && (
        <div className="relative max-w-sm">
          <Search
            size={15}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
          />
          <input
            type="text"
            inputMode="search"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder={t("Cari tempat tersimpan...", "Search saved places...")}
            className="w-full min-h-[38px] sm:min-h-[40px] pl-9 pr-4 py-1.5 bg-white border !border-[#0B4F5C]/18 rounded-full text-xs sm:text-sm font-semibold outline-none focus:!border-[#0B4F5C]"
          />
        </div>
      )}

      {/* ── KONDISI KOSONG (EMPTY STATE) ── */}
      {!loading && savedIds.size === 0 && (
        <motion.div
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: EASE }}
          className="editorial-paper editorial-frame-asym p-6 sm:p-10 text-center max-w-xl mx-auto space-y-4 my-6"
        >
          <div className="w-14 h-14 rounded-[6px] bg-[#D5F5F1] text-[#0B4F5C] border border-[#0B4F5C]/12 flex items-center justify-center mx-auto">
            <Heart size={24} strokeWidth={1.5} />
          </div>

          <div className="space-y-1.5">
            <h2 className="font-display font-bold tracking-[-0.025em] text-xl sm:text-2xl text-[#0A1A1C]">
              {t("Daftar Simpan Masih Kosong", "No Saved Places Yet")}
            </h2>
            <p className="text-xs sm:text-sm text-[#6B7E85] editorial-body max-w-md mx-auto">
              {t(
                "Simpan tempat dan UMKM menarik saat menjelajah katalog untuk menyusun perjalanan lebih mudah.",
                "Save inspiring destinations and local spots while browsing to plan trips faster.",
              )}
            </p>
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => navigate("/discovery")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[6px] text-xs sm:text-sm font-semibold bg-[#F4A261] text-[#0B3B45] hover:bg-[#ef944c] transition-colors"
            >
              <Compass size={15} strokeWidth={1.5} />
              <span>{t("Mulai Jelajahi Nusantara", "Explore Nusantara")}</span>
            </button>
          </div>
        </motion.div>
      )}

      {/* ── UNIFORM COMPACT GRID TEMPAT TERSIMPAN ── */}
      {!loading && savedPlacesList.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3 lg:gap-5 items-stretch">
          {savedPlacesList.map((item, idx) => {
            const badge = getCategoryBadge(item.category);

            return (
              <motion.article
                key={item.id}
                initial={reduced ? { opacity: 0 } : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: reduced ? 0 : 0.32,
                  delay: reduced ? 0 : Math.min(idx * 0.03, 0.24),
                  ease: EASE,
                }}
                onClick={() => setSelectedPlace(item)}
                className="rounded-2xl bg-white border border-[#0B4F5C]/10 shadow-soft hover:shadow-card overflow-hidden flex flex-col justify-between group cursor-pointer select-none transition-shadow"
              >
                {/* Foto Tempat */}
                <div className="relative h-28 sm:h-32 lg:h-44 overflow-hidden bg-[#EAF4F4] flex-shrink-0">
                  <PlaceImage
                    src={item.image}
                    alt={`${item.name} di ${item.city}`}
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />

                  {/* Badge Kategori & Hapus Tersimpan */}
                  <div className="absolute top-2 inset-x-2 lg:top-2.5 lg:inset-x-2.5 flex items-start justify-between gap-1.5">
                    <span
                      className="inline-flex items-center rounded-full px-2 py-0.5 lg:px-2.5 lg:py-1 text-[9.5px] sm:text-[10px] lg:text-[11px] font-bold text-white shadow-sm truncate max-w-[70%]"
                      style={{ backgroundColor: badge.bg }}
                    >
                      {badge.label}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => handleRemoveSaved(item.id, e)}
                      className="w-7 h-7 sm:w-8 sm:h-8 lg:w-9 lg:h-9 rounded-full bg-white/95 text-red-500 shadow-sm flex items-center justify-center hover:bg-white transition-colors active:scale-90 flex-shrink-0"
                      title="Hapus dari tersimpan"
                      aria-label="Hapus dari tersimpan"
                    >
                      <Heart className="w-3.5 h-3.5 lg:w-4 lg:h-4 fill-red-500" strokeWidth={1.8} />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="p-2.5 sm:p-3 lg:p-4 flex flex-col flex-1 justify-between gap-2 lg:gap-3">
                  <div className="space-y-0.5 lg:space-y-1">
                    <p className="text-[9.5px] sm:text-[10px] lg:text-[11px] font-bold uppercase tracking-[0.08em] text-[#0B4F5C] truncate">
                      {item.city}
                    </p>
                    <h3 className="font-display font-semibold text-[13px] sm:text-sm lg:text-base text-[#0A1A1C] leading-snug line-clamp-2 group-hover:text-[#0B4F5C] transition-colors">
                      {item.name}
                    </h3>
                    {item.description && (
                      <p className="hidden lg:line-clamp-2 text-xs text-[#6B7E85] pt-0.5 leading-relaxed">
                        {item.description}
                      </p>
                    )}
                  </div>

                  {/* Lower Hairline Metadata */}
                  <div className="pt-2 lg:pt-2.5 border-t border-[#0B4F5C]/8 space-y-1.5 mt-auto">
                    <div className="flex items-center gap-1 text-[10px] sm:text-[10.5px] lg:text-xs text-[#6B7E85] min-w-0">
                      <Clock size={11} strokeWidth={1.5} className="flex-shrink-0" />
                      <span className="truncate">{item.openHour || "Jam belum diketahui"}</span>
                    </div>

                    {(item.priceLabel || item.priceRange) && (
                      <div>
                        <span className="inline-block bg-[#FFF3D6] text-[#8A4F0F] font-bold text-[10px] sm:text-[10.5px] lg:text-xs px-2 py-0.5 lg:px-2.5 lg:py-1 rounded-md">
                          {item.priceLabel || item.priceRange}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* ── PANEL DETAIL (Right Drawer Desktop, sama seperti Local Discovery) ── */}
      <AnimatePresence>
        {selectedPlace && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-stretch sm:justify-end"
            role="dialog"
            aria-modal="true"
            aria-labelledby="saved-detail-title"
          >
            {/* Backdrop Meredupkan Layar Kiri */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
              onClick={() => setSelectedPlace(null)}
              className="fixed inset-0 bg-black/60 backdrop-blur-sm"
              aria-hidden="true"
            />

            {/* Panel Kanan 480px di Desktop / Bottom Sheet di Mobile */}
            <motion.div
              initial={
                reduced
                  ? { opacity: 0 }
                  : { x: "100%", opacity: 0 }
              }
              animate={{ x: 0, opacity: 1 }}
              exit={
                reduced
                  ? { opacity: 0 }
                  : { x: "100%", opacity: 0 }
              }
              transition={{ duration: reduced ? 0.2 : 0.4, ease: EASE }}
              className="relative z-10 w-full sm:max-w-[480px] max-h-[88dvh] sm:max-h-full sm:h-full rounded-t-3xl sm:rounded-none bg-[#FBF5E9] text-[#0A1A1C] shadow-2xl flex flex-col justify-between overflow-y-auto pb-[env(safe-area-inset-bottom)]"
            >
              <div>
                <div className="sm:hidden flex justify-center pt-2.5 pb-1 bg-[#0A1A1C]">
                  <span className="w-10 h-1 rounded-full bg-white/35" />
                </div>
                <div className="relative h-64 sm:h-72 overflow-hidden bg-[#0A1A1C]">
                  <PlaceImage
                    src={selectedPlace.image}
                    alt={selectedPlace.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                  <button
                    type="button"
                    onClick={() => setSelectedPlace(null)}
                    className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/50 text-white hover:bg-black/80 flex items-center justify-center transition-colors shadow-md z-20"
                    aria-label="Tutup"
                  >
                    <X size={18} />
                  </button>
                  <div className="absolute bottom-4 left-5 right-5 text-white">
                    <h3 id="saved-detail-title" className="font-display font-bold tracking-[-0.025em] text-xl sm:text-2xl leading-tight">
                      {selectedPlace.name}
                    </h3>
                    <p className="text-xs text-white/85 mt-1 flex items-center gap-1">
                      <MapPin size={12} /> {selectedPlace.city}
                    </p>
                  </div>
                </div>

                <div className="p-5 sm:p-6 space-y-4 text-xs sm:text-sm text-[#0B3B45]">
                  {selectedPlace.description && (
                    <p className="leading-relaxed text-[#0B3B45]/85">
                      {selectedPlace.description}
                    </p>
                  )}

                  <div
                    className={`grid ${selectedPlace.priceLabel ? "grid-cols-2" : "grid-cols-1"} gap-3 p-3.5 rounded-2xl bg-white border border-gray-100 text-xs`}
                  >
                    <div>
                      <span className="text-[#0B3B45]/60 font-semibold block">
                        Jam operasional
                      </span>
                      <span className="font-bold text-[#0A1A1C]">
                        {selectedPlace.openHour || "Jam belum diketahui"}
                      </span>
                    </div>
                    {selectedPlace.priceLabel && (
                      <div>
                        <span className="text-[#0B3B45]/60 font-semibold block">
                          Estimasi tarif
                        </span>
                        <span className="font-bold text-[#0A1A1C]">
                          {selectedPlace.priceLabel}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              <div className="p-5 sm:p-6 border-t border-gray-200/70 bg-white/70 flex gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    const destName = selectedPlace.name;
                    setSelectedPlace(null);
                    navigate("/create", { state: { destination: destName } });
                  }}
                  className="flex-1 py-2.5 rounded-xl bg-[#F4A261] text-[#0B3B45] font-extrabold text-xs sm:text-sm hover:brightness-95 shadow-sm transition-all text-center"
                >
                  {isEn ? "Plan a Trip Here" : "Rencanakan Perjalanan ke Sini"}
                </button>

                <button
                  type="button"
                  onClick={(e) => {
                    handleRemoveSaved(selectedPlace.id, e);
                    setSelectedPlace(null);
                  }}
                  className="px-3.5 py-2.5 rounded-xl border border-red-200 text-red-600 hover:bg-red-50 font-bold text-xs transition-colors"
                >
                  {isEn ? "Remove" : "Hapus Simpan"}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
