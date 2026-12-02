import React, { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  Bookmark,
  Calendar,
  Check,
  Compass,
  Edit3,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  Users,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { api, listPlaces } from "../services/plannerApi";
import { saveTrip } from "../services/itineraryStorage";
import { initialForm, parseBudgetInput, toRequest } from "../components/PreferenceForm";
import { rupiah } from "../components/GuestUI";
import TripView from "../components/TripView";
import { extractDestinationFromQuery } from "../services/regionService";
import { useLanguage } from "../services/i18n";

function destinationFromBrief(value) {
  const text = String(value || "").trim();
  const known = extractDestinationFromQuery(text)?.name;
  if (known) {
    return known.replace(/\s*\([^)]*\)/g, "").split(/\s*&\s*/)[0].trim();
  }
  const match = text.match(
    /\b(?:ke|menuju|di)\s+([a-zA-ZÀ-ÿ][a-zA-ZÀ-ÿ\s-]{1,60}?)(?=\s+(?:selama|untuk|bersama|dengan|bareng|sama|budget|anggaran|biaya|staycation|kuliner|alam|budaya|\d+\s*hari)|[,.;]|$)/i,
  );
  if (match) return match[1].trim();
  return /\b(?:saya|mau|pergi|liburan|hari|budget|orang)\b/i.test(text) ? "" : text;
}

const SESSION_DRAFT_KEY = "tripin_create_session_v1";
const RECENT_RECOMMENDATIONS_KEY = "tripin_recent_recommendations_v1";

function recommendationHistory(destinationId) {
  try {
    const all = JSON.parse(localStorage.getItem(RECENT_RECOMMENDATIONS_KEY) || "{}");
    return Array.isArray(all[destinationId]) ? all[destinationId].slice(0, 24) : [];
  } catch {
    return [];
  }
}

function rememberRecommendations(destinationId, ids, reset = false) {
  try {
    const all = JSON.parse(localStorage.getItem(RECENT_RECOMMENDATIONS_KEY) || "{}");
    all[destinationId] = Array.from(new Set([...ids, ...(reset ? [] : all[destinationId] || [])])).slice(0, 24);
    localStorage.setItem(RECENT_RECOMMENDATIONS_KEY, JSON.stringify(all));
  } catch {
    // Storage is optional; itinerary generation still works.
  }
}

function getQuickUserLocation(timeoutMs = 1500) {
  if (typeof navigator === "undefined" || !navigator.geolocation) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = setTimeout(() => done(null), timeoutMs);
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          clearTimeout(timer);
          const lat = pos?.coords?.latitude;
          const lng = pos?.coords?.longitude;
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            done({ lat, lng });
          } else {
            done(null);
          }
        },
        () => {
          clearTimeout(timer);
          done(null);
        },
        { enableHighAccuracy: false, maximumAge: 60000, timeout: timeoutMs },
      );
    } catch {
      clearTimeout(timer);
      done(null);
    }
  });
}

function isWithinDestinationScope(coords, destinationId) {
  if (!coords || !Number.isFinite(coords.lat) || !Number.isFinite(coords.lng)) return false;
  if (destinationId === "yogyakarta") {
    return coords.lat >= -8.3 && coords.lat <= -7.3 && coords.lng >= 110.0 && coords.lng <= 110.9;
  }
  const match = /^osm-(-?\d+)_(-?\d+)$/.exec(String(destinationId || ""));
  if (!match) return false;
  const centerLat = Number(match[1]) / 100000;
  const centerLng = Number(match[2]) / 100000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(centerLat - coords.lat);
  const dLng = toRad(centerLng - coords.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(coords.lat)) * Math.cos(toRad(centerLat)) * Math.sin(dLng / 2) ** 2;
  const meters = 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
  return meters <= 30000;
}

function jakartaDate(offsetDays = 0) {
  const local = new Date(Date.now() + 7 * 60 * 60 * 1000);
  local.setUTCDate(local.getUTCDate() + offsetDays);
  return local.toISOString().slice(0, 10);
}

function suggestedTripDate() {
  const hour = new Date(Date.now() + 7 * 60 * 60 * 1000).getUTCHours();
  return jakartaDate(hour >= 7 ? 1 : 0);
}

function addDaysIso(dateStr, offsetDays) {
  const base = dateStr || suggestedTripDate();
  const d = new Date(`${base}T12:00:00+07:00`);
  if (Number.isNaN(d.getTime())) return suggestedTripDate();
  d.setUTCDate(d.getUTCDate() + offsetDays);
  return d.toISOString().slice(0, 10);
}

function diffDaysInclusive(startStr, endStr) {
  const s = Date.parse(`${startStr}T12:00:00+07:00`);
  const e = Date.parse(`${endStr}T12:00:00+07:00`);
  if (!Number.isFinite(s) || !Number.isFinite(e) || e < s) return 1;
  return Math.max(1, Math.min(14, Math.round((e - s) / 86400000) + 1));
}

function formatIndoShortDate(dateStr) {
  if (!dateStr) return "";
  try {
    return new Date(`${dateStr}T12:00:00+07:00`).toLocaleDateString("id-ID", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return dateStr;
  }
}

const EASE = [0.22, 1, 0.36, 1];

const QUICK_DESTINATIONS = [
  "Yogyakarta",
  "Padang",
  "Bali",
  "Bandung",
  "Surabaya",
  "Lombok",
  "Malang",
  "Raja Ampat",
];

const TASTE_OPTIONS = [
  {
    id: "nature",
    label: "Alam & Pemandangan",
    subtitle: "Gunung, perbukitan hijau, dan udara sejuk",
  },
  {
    id: "culture",
    label: "Budaya & Sejarah",
    subtitle: "Candi, keraton, museum, dan seni tradisi",
  },
  {
    id: "food",
    label: "Kuliner",
    subtitle: "Cita rasa lokal, pasar tradisional, dan jajanan khas",
  },
  {
    id: "staycation",
    label: "Staycation & Relaksasi",
    subtitle: "Resor nyaman, kafe santai, dan suasana tenang",
  },
  {
    id: "craft",
    label: "Kerajinan & Oleh-oleh",
    subtitle: "Sentra batik, kriya lokal, dan karya pengrajin",
  },
  {
    id: "beach",
    label: "Pantai & Pulau",
    subtitle: "Pesisir, deburan ombak, dan senja tepi laut",
  },
  {
    id: "attraction",
    label: "Petualangan",
    subtitle: "Eksplorasi seru, landmark ikonik, dan aktivitas luar ruang",
  },
];

const COMPANION_OPTIONS = [
  { id: "solo", label: "Sendiri", subtitle: "Bebas atur langkah sendiri", adults: 1, count: 1 },
  { id: "couple", label: "Pasangan", subtitle: "Berdua yang hangat & santai", adults: 2, count: 2 },
  { id: "family", label: "Keluarga", subtitle: "Ramah untuk semua usia", adults: 4, count: 4 },
  { id: "friends", label: "Teman-teman", subtitle: "Seru-seruan bareng sahabat", adults: 4, count: 4 },
  { id: "group", label: "Rombongan besar", subtitle: "Perjalanan ramai & kompak", adults: 6, count: 5 },
];

const BUDGET_TIERS = [
  { id: "hemat", label: "Rp 500.000", subtitle: "Hemat & fungsional", amount: 500000, stacks: 1 },
  { id: "secukupnya", label: "Rp 1.500.000", subtitle: "Seimbang & nyaman", amount: 1500000, stacks: 2 },
  { id: "nyaman", label: "Rp 3.000.000", subtitle: "Leluasa eksplorasi", amount: 3000000, stacks: 3 },
  { id: "bebas", label: "Rp 8.000.000", subtitle: "Fleksibel & maksimal", amount: 8000000, stacks: 4 },
];

const PLAN_PRIORITIES = [
  {
    id: "budget",
    label: "Budget Friendly",
    detail: "Utamakan destinasi berbiaya hemat dan ramah kantong.",
    icon: Wallet,
  },
  {
    id: "travel_time",
    label: "Time Efficient",
    detail: "Susun rute terdekat agar waktu tempuh antar tempat paling singkat.",
    icon: Zap,
  },
  {
    id: "explore",
    label: "Explore More",
    detail: "Maksimalkan variasi pengalaman destinasi sesuai kategori pilihanmu.",
    icon: Compass,
  },
];

const CREATION_STATUSES = [
  "Memahami permintaanmu",
  "Mencari tempat lokal",
  "Menyusun rute",
];

function formatRegionName(id) {
  if (!id) return "";
  return id
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function TasteIllustration({ id, active, reduced }) {
  if (id === "culture") {
    return (
      <svg
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="w-11 h-8 sm:w-14 sm:h-10 lg:w-20 lg:h-14 mx-auto"
      >
        <motion.g
          animate={
            reduced ? {} : active ? { y: [0, -3, 0] } : { y: 0 }
          }
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M20 70 H100 M28 70 V56 H92 V70 M36 56 V42 H84 V56 M46 42 V28 H74 V42 M56 28 L60 14 L64 28 Z"
            stroke={active ? "#F4A261" : "#2EC4B6"}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="49" r="3" fill={active ? "#F4A261" : "#FBF5E9"} />
        </motion.g>
      </svg>
    );
  }
  if (id === "nature") {
    return (
      <svg
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="w-11 h-8 sm:w-14 sm:h-10 lg:w-20 lg:h-14 mx-auto"
      >
        <motion.path
          d="M18 66 L44 28 L66 54 L82 36 L102 66 Z"
          stroke={active ? "#F4A261" : "#2EC4B6"}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          animate={reduced ? {} : active ? { y: [0, -2, 0] } : { y: 0 }}
          transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
        />
        <circle cx="86" cy="20" r="6" stroke={active ? "#F4A261" : "#FBF5E9"} strokeWidth="2" />
      </svg>
    );
  }
  if (id === "craft") {
    return (
      <svg
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="w-11 h-8 sm:w-14 sm:h-10 lg:w-20 lg:h-14 mx-auto"
      >
        <motion.g
          animate={reduced ? {} : active ? { rotate: [0, 3, -3, 0] } : { rotate: 0 }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "60px 42px" }}
        >
          <path
            d="M60 14 L84 42 L60 70 L36 42 Z"
            stroke={active ? "#F4A261" : "#2EC4B6"}
            strokeWidth="2.5"
            strokeLinejoin="round"
          />
          <circle cx="60" cy="42" r="9" stroke={active ? "#F4A261" : "#FBF5E9"} strokeWidth="2.2" />
        </motion.g>
      </svg>
    );
  }
  if (id === "beach") {
    return (
      <svg
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="w-11 h-8 sm:w-14 sm:h-10 lg:w-20 lg:h-14 mx-auto"
      >
        <circle cx="84" cy="24" r="7" stroke={active ? "#F4A261" : "#FBF5E9"} strokeWidth="2.2" />
        <motion.path
          d="M16 50 Q32 42 48 50 T80 50 T106 50 M16 62 Q32 54 48 62 T80 62 T106 62"
          stroke={active ? "#F4A261" : "#2EC4B6"}
          strokeWidth="2.5"
          strokeLinecap="round"
          animate={reduced ? {} : { x: [-3, 3, -3] }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
        />
      </svg>
    );
  }
  if (id === "attraction") {
    return (
      <svg
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="w-11 h-8 sm:w-14 sm:h-10 lg:w-20 lg:h-14 mx-auto"
      >
        <motion.path
          d="M60 12 L68 32 L90 34 L73 48 L78 69 L60 58 L42 69 L47 48 L30 34 L52 32 Z"
          stroke={active ? "#F4A261" : "#2EC4B6"}
          strokeWidth="2.4"
          strokeLinejoin="round"
          animate={reduced ? {} : active ? { scale: [1, 1.06, 1] } : { scale: 1 }}
          transition={{ duration: 2.4, repeat: Infinity, ease: "easeInOut" }}
          style={{ transformOrigin: "60px 42px" }}
        />
      </svg>
    );
  }
  if (id === "staycation") {
    return (
      <svg
        viewBox="0 0 120 84"
        fill="none"
        aria-hidden="true"
        className="w-11 h-8 sm:w-14 sm:h-10 lg:w-20 lg:h-14 mx-auto"
      >
        <motion.g
          animate={reduced ? {} : active ? { y: [0, -2, 0] } : { y: 0 }}
          transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
        >
          <path
            d="M22 64 V44 H98 V64 M22 54 H98 M28 44 V34 H56 V44 M64 44 V34 H92 V44"
            stroke={active ? "#F4A261" : "#2EC4B6"}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="88" cy="20" r="6" stroke={active ? "#F4A261" : "#FBF5E9"} strokeWidth="2" />
        </motion.g>
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 120 84"
      fill="none"
      aria-hidden="true"
      className="w-24 h-16 mx-auto"
    >
      <motion.path
        d="M44 26 C42 18, 48 14, 46 8 M60 24 C58 16, 64 12, 62 6 M76 26 C74 18, 80 14, 78 8"
        stroke={active ? "#F4A261" : "#2EC4B6"}
        strokeWidth="2.2"
        strokeLinecap="round"
        animate={reduced ? {} : { opacity: [0.4, 1, 0.4], y: [2, -3, 2] }}
        transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      />
      <path
        d="M26 42 H94 C94 60, 78 70, 60 70 C42 70, 26 60, 26 42 Z M44 70 H76"
        stroke={active ? "#F4A261" : "#FBF5E9"}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MistyMountainScene({ reduced }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 22% 18%, rgba(46, 196, 182, 0.24), transparent 55%), linear-gradient(155deg, #136B7A 0%, #0F5562 52%, #0C3F4A 100%)",
        }}
      />
      <motion.svg
        viewBox="0 0 1440 420"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-[112%] h-[46%] opacity-30"
        animate={reduced ? {} : { x: ["0%", "-4%", "0%"] }}
        transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M0 320 L210 180 L420 270 L680 130 L940 260 L1180 160 L1440 270 L1440 420 L0 420 Z"
          fill="#0B3B45"
        />
      </motion.svg>
      <motion.svg
        viewBox="0 0 1440 340"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-[112%] h-[34%] opacity-45"
        animate={reduced ? {} : { x: ["-3%", "0%", "-3%"] }}
        transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M0 240 Q260 150 520 220 T1060 200 T1440 230 L1440 340 L0 340 Z"
          fill="#093038"
        />
      </motion.svg>
      <div className="absolute inset-0 bg-[#093038]/20" />
    </div>
  );
}

function TravelerPathScene({ count = 2, reduced }) {
  const glowScale = 0.95 + Math.min(4, count) * 0.04;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 78% 20%, rgba(46, 196, 182, 0.24), transparent 55%), linear-gradient(155deg, #116270 0%, #0E4E5A 55%, #0A3842 100%)",
        }}
      />
      {/* Lapisan bukit lembut & kabut bergerak */}
      <motion.svg
        viewBox="0 0 1440 360"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-[112%] h-[42%] opacity-35"
        animate={reduced ? {} : { x: ["0%", "-3.5%", "0%"] }}
        transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M0 240 Q280 140 600 210 T1160 180 T1440 220 L1440 360 L0 360 Z"
          fill="#0B3B45"
        />
      </motion.svg>
      <motion.svg
        viewBox="0 0 1440 320"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-[112%] h-[30%] opacity-50"
        animate={reduced ? {} : { x: ["-3%", "0%", "-3%"] }}
        transition={{ duration: 15, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M0 220 Q360 160 720 210 T1440 190 L1440 320 L0 320 Z"
          fill="#093038"
        />
      </motion.svg>
      {/* Cahaya horizon halus yang bereaksi terhadap pilihan */}
      <motion.div
        className="absolute -bottom-24 left-1/2 -translate-x-1/2 w-[720px] h-[260px] rounded-full bg-[#2EC4B6]/15 blur-3xl"
        animate={reduced ? {} : { scale: [glowScale, glowScale + 0.06, glowScale], opacity: [0.45, 0.7, 0.45] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

function CoinStackScene({ stacks = 2, reduced }) {
  const warmth = 0.14 + Math.min(4, stacks) * 0.03;
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(circle at 26% 24%, rgba(244, 162, 97, ${warmth}), transparent 55%), linear-gradient(155deg, #126675 0%, #0E515E 55%, #0A3A44 100%)`,
        }}
      />
      {/* Gelombang cahaya aurora halus */}
      <motion.div
        className="absolute -top-24 -right-24 w-[520px] h-[520px] rounded-full bg-[#2EC4B6]/15 blur-3xl"
        animate={reduced ? {} : { x: [0, -24, 0], y: [0, 18, 0] }}
        transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.div
        className="absolute -bottom-28 -left-20 w-[480px] h-[480px] rounded-full bg-[#F4A261]/15 blur-3xl"
        animate={reduced ? {} : { x: [0, 24, 0], y: [0, -16, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
      />
      <motion.svg
        viewBox="0 0 1440 300"
        fill="none"
        preserveAspectRatio="none"
        className="absolute bottom-0 left-0 w-[112%] h-[32%] opacity-40"
        animate={reduced ? {} : { x: ["0%", "-3%", "0%"] }}
        transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
      >
        <path
          d="M0 210 Q340 130 700 190 T1440 160 L1440 300 L0 300 Z"
          fill="#093038"
        />
      </motion.svg>
    </div>
  );
}

function ArchipelagoBackdrop({ reduced }) {
  const islands = [
    { d: "M68 65 L125 112 L185 180 L225 250 L205 265 L150 205 L95 140 L52 82 Z", delay: 0 },
    { d: "M235 268 L325 276 L410 288 L435 300 L350 300 L255 288 Z", delay: 0.4 },
    { d: "M310 125 L400 108 L445 158 L420 222 L348 226 L306 182 Z", delay: 0.8 },
    { d: "M500 130 L568 118 L550 164 L580 200 L540 232 L512 195 L492 164 Z", delay: 1.2 },
    { d: "M452 298 L512 300 L585 305 L638 302 L638 316 L552 316 L452 310 Z", delay: 1.6 },
    { d: "M670 150 L765 166 L852 212 L838 260 L752 245 L682 204 Z", delay: 2.0 },
  ];
  const beacons = [
    { cx: 145, cy: 170 },
    { cx: 330, cy: 284 },
    { cx: 375, cy: 165 },
    { cx: 525, cy: 175 },
    { cx: 755, cy: 205 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 22%, rgba(46, 196, 182, 0.22), transparent 60%), linear-gradient(155deg, #147282 0%, #0F5866 55%, #0C404B 100%)",
        }}
      />
      <motion.svg
        viewBox="0 0 900 360"
        fill="none"
        className="absolute inset-0 w-full h-full object-cover"
        animate={reduced ? {} : { y: [0, -6, 0] }}
        transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
      >
        {islands.map((isl, idx) => (
          <motion.path
            key={idx}
            d={isl.d}
            fill="#2EC4B6"
            initial={reduced ? { opacity: 0.1 } : { opacity: 0.06 }}
            animate={reduced ? { opacity: 0.1 } : { opacity: [0.06, 0.14, 0.06] }}
            transition={{
              duration: 5.5,
              delay: isl.delay,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          />
        ))}
        {beacons.map((pt, idx) => (
          <motion.circle
            key={pt.cx}
            cx={pt.cx}
            cy={pt.cy}
            r="3.5"
            fill="#F4A261"
            animate={reduced ? { opacity: 0.35 } : { opacity: [0.15, 0.55, 0.15], scale: [1, 1.35, 1] }}
            transition={{
              duration: 4,
              delay: idx * 0.7,
              repeat: Infinity,
              ease: "easeInOut",
            }}
            style={{ transformOrigin: `${pt.cx}px ${pt.cy}px` }}
          />
        ))}
      </motion.svg>
    </div>
  );
}

export function parseErrorInfo(error) {
  if (!error) return null;

  let message = "";
  let status = null;
  let code = "";
  let fields = null;
  let retryable = false;

  if (typeof error === "string") {
    message = error;
  } else if (typeof error === "object") {
    message = error.message || "";
    status = error.status ?? null;
    code = error.code || "";
    fields = error.fields || null;
    retryable = Boolean(error.retryable);
  }

  const isConflictOrValidation =
    (status !== null && status >= 400 && status < 500) ||
    code === "INVALID_REQUEST" ||
    code === "REVISION_CONFLICT" ||
    /konflik|revisi|validasi|tidak valid|tidak sesuai|kurang|diperlukan|belum sesuai/i.test(message);

  const isNetworkOrServer =
    !isConflictOrValidation &&
    (status === 503 ||
      status === 504 ||
      status === 500 ||
      status === 0 ||
      code === "TIMEOUT" ||
      code === "NETWORK_ERROR" ||
      retryable ||
      /tidak bisa dihubungi|jaringan|terputus|timeout|koneksi|server|outage/i.test(message));

  return {
    raw: error,
    message: message || "Terjadi kendala pada proses perencana.",
    status,
    code,
    fields,
    isConflictOrValidation,
    isNetworkOrServer,
  };
}

export function ComposingCanvas({
  reduced,
  error,
  emptyResult,
  emptyReasons = [],
  hasResult,
  onRetry,
  onBackToReview,
  onEditInput,
  onStartOver,
  headingRef,
}) {
  const [statusIdx, setStatusIdx] = useState(0);

  const errorInfo = useMemo(() => parseErrorInfo(error), [error]);

  useEffect(() => {
    if (error || emptyResult || hasResult) return;
    const id = setInterval(() => {
      setStatusIdx((prev) =>
        prev < CREATION_STATUSES.length - 1 ? prev + 1 : prev,
      );
    }, 850);
    return () => clearInterval(id);
  }, [error, emptyResult, hasResult]);

  const pinPoints = [
    { cx: 145, cy: 195, label: "Padang" },
    { cx: 290, cy: 255, label: "Jakarta" },
    { cx: 345, cy: 266, label: "Yogyakarta" },
    { cx: 495, cy: 175, label: "Makassar" },
    { cx: 685, cy: 215, label: "Papua" },
  ];

  const routePins = [
    { cx: 325, cy: 258, num: 1 },
    { cx: 345, cy: 266, num: 2 },
    { cx: 368, cy: 262, num: 3 },
  ];

  const headingText = errorInfo
    ? errorInfo.isConflictOrValidation
      ? "Permintaan rencana belum sesuai"
      : "Layanan perencana belum bisa dihubungi"
    : emptyResult
      ? "Belum ada tempat yang cocok"
      : hasResult
        ? "Rute siap"
        : CREATION_STATUSES[statusIdx];

  const handleBack = onBackToReview || onEditInput;

  return (
    <div className="relative w-full max-w-4xl mx-auto text-center space-y-6 py-4">
      <motion.div
        className="relative overflow-hidden rounded-3xl border border-white/15 bg-[#0A2F37]/85 p-5 sm:p-8 shadow-2xl"
        animate={
          reduced
            ? {}
            : { scale: hasResult ? 1.03 : 1 }
        }
        transition={{ duration: reduced ? 0 : 1.1, ease: EASE }}
      >
        <motion.svg
          viewBox="0 0 820 320"
          fill="none"
          className="w-full h-auto max-h-[300px] mx-auto"
          aria-hidden="true"
          animate={
            reduced
              ? {}
              : hasResult
                ? { scale: 1.12, x: 18, y: -14 }
                : { scale: 1, x: 0, y: 0 }
          }
          transition={{ duration: reduced ? 0 : 1.2, ease: EASE }}
          style={{ transformOrigin: "345px 262px" }}
        >
          {/* Daratan kepulauan teal */}
          <path
            d="M65 80 L118 128 L168 190 L202 248 L184 260 L132 204 L85 144 L50 96 Z"
            fill="#147282"
            fillOpacity="0.65"
          />
          <path
            d="M212 252 L310 258 L398 268 L418 278 L335 278 L235 268 Z"
            fill="#147282"
            fillOpacity="0.8"
          />
          <path
            d="M290 120 L370 106 L412 152 L388 208 L324 212 L286 172 Z"
            fill="#147282"
            fillOpacity="0.65"
          />
          <path
            d="M460 126 L522 115 L505 156 L532 190 L496 218 L470 185 L452 156 Z"
            fill="#147282"
            fillOpacity="0.65"
          />
          <path
            d="M615 146 L702 160 L778 202 L765 246 L688 232 L624 196 Z"
            fill="#147282"
            fillOpacity="0.65"
          />

          {/* Rute putus-putus oranye bergaya landing page */}
          <motion.path
            d="M145 195 Q230 155 345 266 T495 175 T685 215"
            stroke="#F4A261"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeDasharray="6 6"
            initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: reduced ? 0 : 2.1, ease: EASE }}
          />

          {/* Label kota cream + pin */}
          {pinPoints.map((pt, idx) => (
            <motion.g
              key={pt.label}
              initial={reduced ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={
                reduced
                  ? { duration: 0 }
                  : {
                    delay: idx * 0.35,
                    type: "spring",
                    stiffness: 340,
                    damping: 16,
                  }
              }
              style={{ transformOrigin: `${pt.cx}px ${pt.cy}px` }}
            >
              <circle cx={pt.cx} cy={pt.cy} r="9" fill="#2EC4B6" fillOpacity="0.22" />
              <circle cx={pt.cx} cy={pt.cy} r="4.5" fill="#F4A261" />
              <text
                x={pt.cx}
                y={pt.cy - 12}
                textAnchor="middle"
                fill="#FBF5E9"
                fontSize="11"
                fontWeight="700"
              >
                {pt.label}
              </text>
            </motion.g>
          ))}

          {/* Setelah data datang: rute lokal & pin bernomor */}
          {hasResult && (
            <>
              <motion.path
                d="M325 258 Q335 263 345 266 T368 262"
                stroke="#2EC4B6"
                strokeWidth="3.5"
                strokeLinecap="round"
                initial={reduced ? { pathLength: 1 } : { pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: reduced ? 0 : 0.7, ease: EASE }}
              />
              {routePins.map((rp) => (
                <g key={rp.num}>
                  <circle cx={rp.cx} cy={rp.cy} r="8" fill="#F4A261" />
                  <text
                    x={rp.cx}
                    y={rp.cy + 3.5}
                    textAnchor="middle"
                    fill="#0B3B45"
                    fontSize="9.5"
                    fontWeight="800"
                  >
                    {rp.num}
                  </text>
                </g>
              ))}
            </>
          )}
        </motion.svg>
      </motion.div>

      <div className="space-y-4 max-w-lg mx-auto">
        <h2
          ref={headingRef}
          tabIndex={-1}
          style={{ outline: "none" }}
          className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#FBF5E9] outline-none"
        >
          {headingText}
        </h2>

        {errorInfo && (
          <div className="space-y-3">
            <p
              data-testid="composing-error-message"
              className="text-sm sm:text-base text-[#FBF5E9]/90 bg-[#06242B]/80 px-4 py-3 rounded-2xl border border-white/10 max-w-lg mx-auto leading-relaxed"
            >
              {errorInfo.message}
            </p>

            {errorInfo.fields && typeof errorInfo.fields === "object" && Object.keys(errorInfo.fields).length > 0 && (
              <div
                data-testid="composing-error-fields"
                className="bg-black/25 border border-white/10 rounded-2xl p-3.5 text-left text-xs sm:text-sm text-[#FBF5E9]/85 space-y-1.5 max-w-lg mx-auto"
              >
                <div className="font-semibold text-[#F4A261]">Detail pemeriksaan:</div>
                <ul className="list-disc list-inside space-y-1">
                  {Object.entries(errorInfo.fields).map(([fKey, fVal]) => (
                    <li key={fKey}>
                      <span className="font-medium text-[#FBF5E9]">{fKey}: </span>
                      <span>{String(fVal)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {errorInfo.isConflictOrValidation ? (
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={handleBack || onStartOver}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-bold text-sm bg-[#F4A261] text-[#0B3B45] min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] transition-transform active:scale-95"
                >
                  <Edit3 size={15} />
                  <span>Periksa dan ubah rencana</span>
                </button>
                {onRetry && (
                  <button
                    type="button"
                    onClick={onRetry}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full font-semibold text-sm border border-white/20 text-[#FBF5E9] hover:bg-white/10 min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
                  >
                    <RotateCcw size={15} />
                    <span>Coba lagi</span>
                  </button>
                )}
              </div>
            ) : (
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={onRetry}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-bold text-sm bg-[#F4A261] text-[#0B3B45] min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] transition-transform active:scale-95"
                >
                  <RotateCcw size={15} />
                  <span>Coba lagi</span>
                </button>
                {(handleBack || onStartOver) && (
                  <button
                    type="button"
                    onClick={handleBack || onStartOver}
                    className="inline-flex items-center gap-2 px-5 py-3 rounded-full font-semibold text-sm border border-white/20 text-[#FBF5E9] hover:bg-white/10 min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
                  >
                    <span>Ubah rencana</span>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {emptyResult && (
          <div className="space-y-3">
            <p
              data-testid="composing-empty-message"
              className="text-sm sm:text-base text-[#FBF5E9]/80 max-w-md mx-auto"
            >
              Berdasarkan batasan durasi, anggaran, dan kriteria rute, belum ada kombinasi tempat yang sesuai di katalog destinasi ini. Silakan sesuaikan preferensi atau coba pilihan lain.
            </p>
            {Array.isArray(emptyReasons) && emptyReasons.length > 0 && (
              <ul
                data-testid="composing-empty-reasons"
                className="text-xs text-[#FFD166] bg-[#0A1A1C]/50 border border-[#FFD166]/25 rounded-2xl p-3 max-w-md mx-auto text-left space-y-1"
              >
                {emptyReasons.slice(0, 3).map((reason, idx) => (
                  <li key={idx}>• {reason}</li>
                ))}
              </ul>
            )}
            <div className="pt-1 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleBack || onStartOver}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-bold text-sm bg-[#F4A261] text-[#0B3B45] min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
              >
                <Edit3 size={15} />
                <span>Ubah preferensi</span>
              </button>
              <button
                type="button"
                onClick={onStartOver}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-full font-semibold text-sm border border-white/20 text-[#FBF5E9] hover:bg-white/10 min-h-[48px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
              >
                <span>Mulai lagi</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function buildResultSummary(trip) {
  if (!trip) return "";
  const daysCount = trip.days?.length || trip.request?.days || 1;
  const destName =
    trip.request?.destinationName || (trip.request?.destinationId === "yogyakarta"
      ? "Yogyakarta"
      : formatRegionName(trip.request?.destinationId || ""));
  const stopsCount = (trip.days || []).reduce(
    (sum, d) => sum + (d.stops?.length || 0),
    0,
  );
  const km = Math.round((trip.totals?.distanceMeters || 0) / 1000);
  const umkmCount = (trip.places || []).filter(
    (p) => p.isLocalBusiness === true,
  ).length;
  const parts = [`${stopsCount} tempat`];
  if (km > 0) parts.push(`sekitar ${km} km`);
  if (umkmCount > 0) parts.push(`dengan ${umkmCount} usaha lokal`);
  return `Perjalanan ${daysCount} hari${destName ? ` di ${destName}` : ""}: ${parts.join(", ")}.`;
}

function inferCompanionId(adults) {
  const count = Number(adults || 0);
  if (count === 1) return "solo";
  if (count === 2) return "couple";
  if (count >= 6) return "group";
  if (count >= 3) return "friends";
  return "";
}

export default function CreateItineraryPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const reduced = useReducedMotion();
  const { t } = useLanguage();
  const incomingBrief = location.state?.promptText?.trim() ||
    (location.state?.destination ? `ke ${location.state.destination}` : "");

  const savedSession = useMemo(() => {
    if (incomingBrief) return null;
    try {
      const raw = sessionStorage.getItem(SESSION_DRAFT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, [incomingBrief]);

  // Phase: -1 = analisis prompt awal, 1 = wizard 6 langkah (7 parameter inti), 2 = additional / menyusun / hasil.
  const [phase, setPhase] = useState(
    incomingBrief ? -1 : location.state?.resumePhase === 2 || savedSession?.viewMode === "result"
      ? 2
      : 1,
  );
  const [viewMode, setViewMode] = useState(
    location.state?.resumePhase === 2
      ? "prompt"
      : savedSession?.viewMode === "result" && savedSession?.resultTrip
        ? "result"
        : "prompt",
  );
  const [wizardStep, setWizardStep] = useState(0);
  const [companionId, setCompanionId] = useState(savedSession?.companionId || "");
  const [daysProvided, setDaysProvided] = useState(Boolean(savedSession?.daysProvided));
  const [datesConfirmed, setDatesConfirmed] = useState(Boolean(savedSession?.datesConfirmed));
  const [adultsProvided, setAdultsProvided] = useState(Boolean(savedSession?.adultsProvided || savedSession?.companionId));
  const [priorityProvided, setPriorityProvided] = useState(Boolean(savedSession?.priorityProvided || (savedSession?.form?.objective && savedSession?.form?.objective !== "balanced")));
  const [budgetTierId, setBudgetTierId] = useState(savedSession?.budgetTierId || "");
  const [form, setForm] = useState(() => {
    if (savedSession?.form) return savedSession.form;
    const defaultStart = suggestedTripDate();
    return {
      ...initialForm(),
      date: defaultStart,
      endDate: defaultStart,
      destinationId: "",
      destinationName: "",
      interests: [],
      basis: "group",
      objective: "",
    };
  });
  const [text, setText] = useState(savedSession?.text || "");
  const [places, setPlaces] = useState([]);
  const [catalogReady, setCatalogReady] = useState(false);
  const [retry, setRetry] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const errorMessage = typeof error === "string" ? error : error?.message || "";
  const [emptyResult, setEmptyResult] = useState(false);
  const [emptyReasons, setEmptyReasons] = useState([]);
  const [resultTrip, setResultTrip] = useState(savedSession?.resultTrip || null);
  const [savedResult, setSavedResult] = useState(Boolean(savedSession?.savedResult));
  const [typedSummary, setTypedSummary] = useState("");
  const [destinationName, setDestinationName] = useState(
    destinationFromBrief(location.state?.destination) || savedSession?.form?.destinationName || "",
  );
  const [destinationResolved, setDestinationResolved] = useState(
    Boolean(savedSession?.form?.destinationId && savedSession?.form?.destinationName),
  );
  const [lookupBusy, setLookupBusy] = useState(false);

  const textareaRef = useRef(null);
  const headingRef = useRef(null);
  const resultHeadingRef = useRef(null);
  const incomingHandledRef = useRef(false);
  const destinationLookupRef = useRef(false);

  // Persist active result in sessionStorage so navigating away and returning keeps it
  useEffect(() => {
    try {
      if (phase === 2 && viewMode === "result" && resultTrip) {
        sessionStorage.setItem(
          SESSION_DRAFT_KEY,
          JSON.stringify({
            viewMode: "result",
            resultTrip,
            savedResult,
            text,
            form,
            companionId,
            daysProvided,
            datesConfirmed,
            adultsProvided,
            priorityProvided,
            budgetTierId,
          }),
        );
      }
    } catch {
      // Ignore sessionStorage quota issues
    }
  }, [phase, viewMode, resultTrip, savedResult, text, form, companionId, daysProvided, datesConfirmed, adultsProvided, priorityProvided, budgetTierId]);

  // Focus heading cleanly on phase/step/viewMode change
  useEffect(() => {
    const t = setTimeout(() => {
      if (phase === 2 && viewMode === "result") {
        resultHeadingRef.current?.focus({ preventScroll: true });
      } else {
        headingRef.current?.focus({ preventScroll: true });
      }
    }, 60);
    return () => clearTimeout(t);
  }, [phase, wizardStep, viewMode]);

  // Type summary sentence when result opens
  const summarySentence = useMemo(() => buildResultSummary(resultTrip), [resultTrip]);
  useEffect(() => {
    if (viewMode !== "result" || !summarySentence) {
      setTypedSummary("");
      return;
    }
    if (reduced) {
      setTypedSummary(summarySentence);
      return;
    }
    setTypedSummary("");
    let idx = 0;
    const id = setInterval(() => {
      idx += 1;
      setTypedSummary(summarySentence.slice(0, idx));
      if (idx >= summarySentence.length) clearInterval(id);
    }, 25);
    return () => clearInterval(id);
  }, [viewMode, summarySentence, reduced]);

  // Auto-resize additional textarea height cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(88, Math.min(el.scrollHeight, 220))}px`;
  }, [text, phase, viewMode]);

  // Load places catalog
  useEffect(() => {
    const controller = new AbortController();
    setCatalogReady(false);
    setError("");
    listPlaces(controller.signal)
      .then((d) => {
        if (controller.signal.aborted || destinationLookupRef.current) return;
        setPlaces(d.places);
        setCatalogReady(d.places.length > 0);
        if (!d.places.length) {
          setError("Layanan perencana sedang tidak bisa dihubungi. Coba lagi sebentar.");
        }
      })
      .catch(() => {
        if (!controller.signal.aborted && !destinationLookupRef.current) {
          setError("Layanan perencana sedang tidak bisa dihubungi. Coba lagi sebentar.");
        }
      });
    return () => controller.abort();
  }, [retry]);

  const toggleTaste = (id) => {
    setForm((f) => {
      const exists = f.interests.includes(id);
      return {
        ...f,
        interests: exists
          ? f.interests.filter((x) => x !== id)
          : [...f.interests, id],
      };
    });
  };

  function withDestination(draft, result) {
    return {
      ...draft,
      destinationId: result.destinationId,
      destinationName: result.name,
      lodging: "",
      lat: result.center.lat,
      lng: result.center.lng,
      endLat: result.center.lat,
      endLng: result.center.lng,
    };
  }

  function stepMissingList(draft, flags) {
    return [
      !flags.destinationResolved,
      !flags.datesConfirmed,
      !(draft.interests?.length > 0),
      !flags.adultsProvided,
      !(Number(parseBudgetInput(draft.budget)) > 0),
      !flags.priorityProvided,
    ];
  }

  function advanceToNextMissing(draft, flags, fromStep = -1) {
    const missing = stepMissingList(draft, flags);
    const nextIdx = missing.findIndex((isMissing, idx) => idx > fromStep && isMissing);
    if (nextIdx >= 0) {
      setWizardStep(nextIdx);
      setPhase(1);
      return;
    }
    const anyMissing = missing.findIndex(Boolean);
    if (anyMissing >= 0) {
      setWizardStep(anyMissing);
      setPhase(1);
      return;
    }
    setPhase(2);
    setViewMode("prompt");
  }

  async function lookupDestination(query, draft) {
    const result = await api(`/destinations/lookup?q=${encodeURIComponent(query.trim())}`);
    if (!result.places?.length) throw new Error("Belum ada tempat untuk daerah ini.");
    const nextForm = withDestination(draft, result);
    destinationLookupRef.current = true;
    setPlaces(result.places);
    setCatalogReady(true);
    setDestinationName(result.name);
    setForm(nextForm);
    setDestinationResolved(true);
    return nextForm;
  }

  async function resolveDestination(customQuery, advanceOnSuccess = true) {
    const rawQuery = (customQuery ?? destinationName).trim();
    if (lookupBusy || !rawQuery) return null;
    setLookupBusy(true);
    setError("");
    try {
      let draftWithHints = form;
      if (rawQuery.includes(",") || rawQuery.split(/\s+/).length >= 2) {
        try {
          const parsed = await api("/requests/parse", { text: rawQuery });
          const d = parsed?.draft || {};
          if (Array.isArray(d.interests) && d.interests.length > 0) {
            draftWithHints = { ...draftWithHints, interests: d.interests };
          }
          if (d.days) {
            setDaysProvided(true);
            draftWithHints = {
              ...draftWithHints,
              days: d.days,
              endDate: addDaysIso(draftWithHints.date || suggestedTripDate(), Math.max(0, d.days - 1)),
            };
          }
          if (d.budgetAmountIdr) {
            draftWithHints = {
              ...draftWithHints,
              budget: String(d.budgetAmountIdr),
              basis: d.budgetBasis || draftWithHints.basis,
            };
          }
          if (d.objective && d.objective !== "balanced") {
            setPriorityProvided(true);
            draftWithHints = { ...draftWithHints, objective: d.objective };
          }
        } catch {
          // Optional NLP hint failure still allows destination lookup
        }
      }
      const nextForm = await lookupDestination(destinationFromBrief(rawQuery) || rawQuery, draftWithHints);
      if (advanceOnSuccess) {
        advanceToNextMissing(nextForm, {
          destinationResolved: true,
          datesConfirmed,
          adultsProvided,
          priorityProvided,
        }, 0);
      }
      return nextForm;
    } catch (err) {
      setDestinationResolved(false);
      setError(err.message || "Daerah belum dapat dimuat.");
      return null;
    } finally {
      setLookupBusy(false);
    }
  }

  const performReset = () => {
    const defaultStart = suggestedTripDate();
    setPhase(1);
    setWizardStep(0);
    setViewMode("prompt");
    setDestinationName("");
    setDestinationResolved(false);
    setForm({
      ...initialForm(),
      date: defaultStart,
      endDate: defaultStart,
      destinationId: "",
      destinationName: "",
      interests: [],
      basis: "group",
      objective: "",
    });
    setText("");
    setCompanionId("");
    setDaysProvided(false);
    setDatesConfirmed(false);
    setAdultsProvided(false);
    setPriorityProvided(false);
    setBudgetTierId("");
    setResultTrip(null);
    setSavedResult(false);
    setEmptyResult(false);
    setEmptyReasons([]);
    setError("");
    try {
      sessionStorage.removeItem(SESSION_DRAFT_KEY);
    } catch {
      // Ignore
    }
    navigate("/");
  };

  const handleSaveResult = () => {
    if (!resultTrip) return;
    try {
      saveTrip(resultTrip);
      setSavedResult(true);
      setError("");
    } catch (err) {
      setError(err.message);
    }
  };

  async function executePlan(nextForm) {
    setBusy(true);
    setError("");
    setEmptyResult(false);
    setEmptyReasons([]);
    setResultTrip(null);
    setSavedResult(false);
    setViewMode("composing");
    try {
      const minDelay = new Promise((resolve) =>
        setTimeout(resolve, reduced ? 0 : 2500),
      );
      const userGps = await getQuickUserLocation(1500);
      const anchorOverride =
        !nextForm.lodging && isWithinDestinationScope(userGps, nextForm.destinationId)
          ? {
              lat: userGps.lat,
              lng: userGps.lng,
              endLat: userGps.lat,
              endLng: userGps.lng,
            }
          : {};
      const request = toRequest({
        ...nextForm,
        ...anchorOverride,
        destinationName: nextForm.destinationName || destinationName,
        objective: nextForm.objective || "explore",
      });
      const recent = recommendationHistory(request.destinationId)
        .filter((id) => !request.mustVisitPlaceIds.includes(id));
      const hasInterests = Array.isArray(request.interests) && request.interests.length > 0;
      const nonLodgingCatalog = places.filter((p) => p.kind !== "lodging");
      const remainingCategoryMatches = nonLodgingCatalog.filter(
        (p) =>
          !recent.includes(p.id) &&
          (!hasInterests || (p.categories || []).some((cat) => request.interests.includes(cat))),
      );
      const safeExcluded =
        nonLodgingCatalog.length === 0 ||
        remainingCategoryMatches.length >= Math.max(2, Number(nextForm.days) * 2)
          ? recent
          : [];
      const [first] = await Promise.all([
        api("/itineraries/plan", { request: { ...request, excludedPlaceIds: safeExcluded } }),
        minDelay,
      ]);
      const countStops = (answer) => (answer.itinerary?.days || []).reduce(
        (sum, d) => sum + (d.stops?.length || 0),
        0,
      );
      const usedCategoryFallback = (answer) =>
        (answer.itinerary?.uncertainties || []).some((u) => /Kategori pilihan/i.test(u));
      let result = first;
      let resetHistory = false;
      if (
        safeExcluded.length &&
        (countStops(first) < Math.min(2, Number(nextForm.days)) || usedCategoryFallback(first))
      ) {
        result = await api("/itineraries/plan", { request });
        resetHistory = true;
      }
      const stopsCount = countStops(result);
      if (!result.itinerary || stopsCount === 0) {
        setEmptyReasons(
          Array.isArray(result.conflicts) ? result.conflicts.filter(Boolean) : [],
        );
        setEmptyResult(true);
        return;
      }
      rememberRecommendations(
        request.destinationId,
        result.itinerary.days.flatMap((day) => day.stops.map((stop) => stop.placeId)),
        resetHistory,
      );
      setResultTrip(result.itinerary);
      if (reduced) {
        setViewMode("result");
      } else {
        setTimeout(() => setViewMode("result"), 700);
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  async function intakePrompt(brief) {
    setBusy(true);
    setError("");
    try {
      const parsed = await api("/requests/parse", { text: brief });
      const d = parsed.draft;
      const query = destinationFromBrief(d.destinationName) || destinationFromBrief(brief);
      const hasDays = Boolean(d.days);
      const hasExplicitDates = Boolean(d.startDate && (d.endDate || d.days));
      const nextDays = d.days || 1;
      const startDate = d.startDate || suggestedTripDate();
      const endDate = d.endDate || addDaysIso(startDate, Math.max(0, nextDays - 1));
      const hasAdults = Boolean(d.adults || d.companionId);
      const nextAdults = d.adults || 2;
      const who = d.companionId || (hasAdults ? inferCompanionId(nextAdults) : "");
      const hasPriority = Boolean(d.objective && d.objective !== "balanced");
      const draft = {
        ...initialForm(),
        date: startDate,
        endDate,
        destinationId: "",
        destinationName: "",
        lodging: "",
        days: nextDays,
        adults: nextAdults,
        budget: d.budgetAmountIdr ? String(d.budgetAmountIdr) : "",
        basis: d.budgetBasis || "group",
        interests: d.interests || [],
        periodPreferences: d.periodPreferences || [],
        objective: hasPriority ? d.objective : "",
      };
      setForm(draft);
      setCompanionId(who);
      setDaysProvided(hasDays);
      setDatesConfirmed(hasExplicitDates);
      setAdultsProvided(hasAdults);
      setPriorityProvided(hasPriority);
      setDestinationName(query);
      setDestinationResolved(false);
      if (!query) {
        setPhase(1);
        setWizardStep(0);
        setBusy(false);
        return;
      }
      const nextForm = await lookupDestination(query, draft);
      setBusy(false);
      advanceToNextMissing(nextForm, {
        destinationResolved: true,
        datesConfirmed: hasExplicitDates,
        adultsProvided: hasAdults,
        priorityProvided: hasPriority,
      });
    } catch (err) {
      setPhase(1);
      setWizardStep(0);
      setDestinationResolved(false);
      setError(err.message || "Rencana belum dapat dianalisis. Coba lagi.");
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!incomingBrief || incomingHandledRef.current) return;
    incomingHandledRef.current = true;
    intakePrompt(incomingBrief);
    // Run once when arriving with a preset prompt/destination.
  }, [incomingBrief]);

  async function submitAdditionalAndPlan() {
    if (busy) return;
    const trimmed = text.trim();
    if (!trimmed) {
      await executePlan(form);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const parsed = await api("/requests/parse", { text: trimmed });
      const d = parsed.draft;
      let baseForm = form;
      const mentionedDestination = destinationFromBrief(d.destinationName) || destinationFromBrief(trimmed);
      if (mentionedDestination && mentionedDestination.toLowerCase() !== destinationName.toLowerCase()) {
        try {
          baseForm = await lookupDestination(mentionedDestination, baseForm);
        } catch {
          // Keep current destination if extra note does not name a valid catalog region
        }
      }
      const mergedDays = d.days ?? baseForm.days;
      const mergedStart = d.startDate ?? baseForm.date;
      const mergedEnd = d.endDate ?? addDaysIso(mergedStart, Math.max(0, Number(mergedDays || 1) - 1));
      const merged = {
        ...baseForm,
        days: mergedDays,
        date: mergedStart,
        endDate: mergedEnd,
        adults: d.adults ?? baseForm.adults,
        objective: (d.objective && d.objective !== "balanced" ? d.objective : baseForm.objective) || "explore",
        budget: d.budgetAmountIdr ? String(d.budgetAmountIdr) : baseForm.budget,
        basis: d.budgetBasis ?? baseForm.basis,
        interests:
          d.interests?.length &&
          (/\b(?:saja|aja|khusus|fokus|ganti|ubah|pindah ke)\b/i.test(trimmed) ||
            Boolean(mentionedDestination)) &&
          !/\b(?:tambah|plus|sekalian|campur)\b/i.test(trimmed)
            ? d.interests
            : Array.from(
                new Set([...(baseForm.interests || []), ...(d.interests || [])]),
              ),
        periodPreferences: d.periodPreferences?.length ? d.periodPreferences : baseForm.periodPreferences,
      };
      setForm(merged);
      if (d.companionId) setCompanionId(d.companionId);
      if (d.days) setDaysProvided(true);
      await executePlan(merged);
    } catch (err) {
      setError(err.message || "Layanan perencana belum bisa dihubungi");
      setBusy(false);
    }
  }

  const parsedBudgetAmount = Number(parseBudgetInput(form.budget) || 0);
  const activeCompanion = COMPANION_OPTIONS.find((c) => c.id === companionId);
  const activeBudgetTier = BUDGET_TIERS.find((b) => b.id === budgetTierId);
  const activePriority = PLAN_PRIORITIES.find((p) => p.id === form.objective);
  const resolvedEndDate =
    form.endDate || addDaysIso(form.date || suggestedTripDate(), Math.max(0, Number(form.days || 1) - 1));

  const wizardTitles = [
    t("Mau liburan ke kota mana?", "Which city would you like to visit?"),
    t(
      `Kapan & berapa hari di ${destinationName || "tujuanmu"}?`,
      `When & how many days in ${destinationName || "your destination"}?`,
    ),
    t(
      `Tempat seperti apa yang mau kamu kunjungi di ${destinationName || "tujuanmu"}?`,
      `What kind of places do you want to visit in ${destinationName || "your destination"}?`,
    ),
    t("Liburan ini bersama siapa?", "Who are you traveling with?"),
    t(
      "Berapa biaya yang ingin kamu keluarkan untuk liburan ini?",
      "What is your budget for this trip?",
    ),
    t("Apa prioritas utama perjalananmu?", "What is your top trip priority?"),
  ];
  const wizardSubtitles = [
    t(
      "Langkah 1 dari 6 · Pilih atau ketik kota tujuanmu di Indonesia.",
      "Step 1 of 6 · Choose or type your destination city in Indonesia.",
    ),
    t(
      "Langkah 2 dari 6 · Range tanggal memastikan tempat yang tutup otomatis disesuaikan.",
      "Step 2 of 6 · Date ranges adjust automatically for closed venues.",
    ),
    t(
      `Langkah 3 dari 6 · Pilih kategori perjalanan di ${destinationName || "tujuanmu"}.`,
      `Step 3 of 6 · Select travel categories in ${destinationName || "your destination"}.`,
    ),
    t(
      "Langkah 4 dari 6 · Biar rekomendasi & kapasitas tempat pas dengan rombonganmu.",
      "Step 4 of 6 · Matches spots and capacity to your group size.",
    ),
    t(
      "Langkah 5 dari 6 · Tetapkan batas biaya untuk perjalanan ini.",
      "Step 5 of 6 · Set a budget ceiling for this itinerary.",
    ),
    t(
      "Langkah 6 dari 6 · Tentukan fokus utama saat menyusun itinerary.",
      "Step 6 of 6 · Choose what matters most while building your route.",
    ),
  ];
  const currentTitle = wizardTitles[wizardStep] || wizardTitles[0];
  const currentSubtitle = wizardSubtitles[wizardStep] || wizardSubtitles[0];
  const currentTitleWords = currentTitle.split(" ");
  const totalResultStops = useMemo(
    () => (resultTrip?.days || []).reduce((sum, d) => sum + (d.stops?.length || 0), 0),
    [resultTrip],
  );
  const canProceedCurrentStep =
    wizardStep === 0
      ? destinationName.trim().length >= 2
      : wizardStep === 1
        ? Boolean(form.date) && Number(form.days) >= 1 && Number(form.days) <= 14
        : wizardStep === 2
          ? form.interests.length > 0
          : wizardStep === 3
            ? Boolean(adultsProvided || companionId) && Number(form.adults) >= 1
            : wizardStep === 4
              ? parsedBudgetAmount > 0
              : Boolean(form.objective);

  async function handleWizardNext() {
    if (wizardStep === 0) {
      if (destinationResolved && form.destinationId) {
        advanceToNextMissing(form, {
          destinationResolved: true,
          datesConfirmed,
          adultsProvided,
          priorityProvided,
        }, 0);
        return;
      }
      await resolveDestination(destinationName, true);
      return;
    }
    if (wizardStep === 1) {
      setDaysProvided(true);
      setDatesConfirmed(true);
      advanceToNextMissing(form, {
        destinationResolved,
        datesConfirmed: true,
        adultsProvided,
        priorityProvided,
      }, 1);
      return;
    }
    if (wizardStep === 2) {
      advanceToNextMissing(form, {
        destinationResolved,
        datesConfirmed,
        adultsProvided,
        priorityProvided,
      }, 2);
      return;
    }
    if (wizardStep === 3) {
      setAdultsProvided(true);
      advanceToNextMissing(form, {
        destinationResolved,
        datesConfirmed,
        adultsProvided: true,
        priorityProvided,
      }, 3);
      return;
    }
    if (wizardStep === 4) {
      advanceToNextMissing(form, {
        destinationResolved,
        datesConfirmed,
        adultsProvided,
        priorityProvided,
      }, 4);
      return;
    }
    setPriorityProvided(true);
    advanceToNextMissing(form, {
      destinationResolved,
      datesConfirmed,
      adultsProvided,
      priorityProvided: true,
    }, 5);
  }

  const progressScale =
    phase === -1
      ? 0.08
      : phase === 1
        ? (wizardStep + 1) / 7
        : viewMode === "prompt"
          ? 0.88
          : viewMode === "composing"
            ? 0.94
            : 1;

  return (
    <div className="relative min-h-[100dvh] flex flex-col justify-between text-[#FBF5E9] overflow-x-clip">
      {/* Live region untuk pembaca layar */}
      <p className="sr-only" aria-live="polite">
        {phase === 1
          ? currentTitle
          : viewMode === "composing"
            ? "Menyusun rute"
            : viewMode === "result"
              ? `Hasil siap: ${totalResultStops} tempat`
              : "Fase konfirmasi dan permintaan tambahan"}
      </p>

      {/* Latar sesuai langkah & fase */}
      {phase === 1 && wizardStep === 2 ? (
        <MistyMountainScene reduced={reduced} />
      ) : phase === 1 && wizardStep === 3 ? (
        <TravelerPathScene count={activeCompanion?.count || Math.min(5, Number(form.adults || 2))} reduced={reduced} />
      ) : phase === 1 && wizardStep === 4 ? (
        <CoinStackScene stacks={activeBudgetTier?.stacks || 2} reduced={reduced} />
      ) : (
        <ArchipelagoBackdrop reduced={reduced} />
      )}

      {/* Indikator progres tipis di tepi atas */}
      <div className="relative z-20 w-full">
        <div className="h-[2px] w-full bg-white/10">
          <motion.div
            className="h-full bg-[#2EC4B6] origin-left"
            initial={false}
            animate={{ scaleX: progressScale }}
            transition={{ duration: reduced ? 0 : 0.45, ease: EASE }}
          />
        </div>
        <div className="grid grid-cols-3 items-center px-4 sm:px-8 pt-3.5">
          <div />
          <div className="flex items-center justify-center gap-1.5">
            {[0, 1, 2, 3, 4, 5, 6].map((dot) => {
              const currentIdx = phase === -1 ? 0 : phase === 1 ? wizardStep : 6;
              const active = currentIdx === dot;
              const done = currentIdx > dot;
              const clickable = dot < 6 && (done || (phase === 2 && viewMode === "prompt")) && !busy;
              return (
                <button
                  key={dot}
                  type="button"
                  disabled={!clickable}
                  onClick={() => {
                    if (!clickable) return;
                    setPhase(1);
                    setViewMode("prompt");
                    setWizardStep(dot);
                  }}
                  aria-label={`Tahap ${dot + 1}`}
                  className={`h-[3px] rounded-[2px] transition-all focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] ${active
                    ? "w-7 bg-[#2EC4B6]"
                    : done
                      ? "w-3 bg-[#F4A261]"
                      : "w-2 bg-white/25"
                    } ${clickable ? "cursor-pointer" : "cursor-default"}`}
                />
              );
            })}
          </div>
          <div className="flex justify-end">
            {phase === 2 && viewMode === "result" && (
              <button
                type="button"
                disabled={savedResult}
                onClick={handleSaveResult}
                className="sticky top-4 inline-flex items-center gap-1 sm:gap-1.5 lg:gap-2 px-2.5 py-1 sm:px-3.5 sm:py-1.5 lg:px-5 lg:py-2.5 rounded-full text-[11px] sm:text-xs lg:text-sm font-bold min-h-[30px] sm:min-h-[36px] lg:min-h-[42px] transition-colors focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] disabled:opacity-90 disabled:cursor-default"
                style={{
                  background: savedResult ? "#2EC4B6" : "#F4A261",
                  color: "#0B3B45",
                }}
              >
                {savedResult ? (
                  <Check className="w-3 h-3 sm:w-3.5 sm:h-3.5 lg:w-4 lg:h-4" />
                ) : (
                  <Bookmark className="w-3 h-3 sm:w-3.5 sm:h-3.5 lg:w-4 lg:h-4" />
                )}
                <span>{savedResult ? t("Tersimpan", "Saved") : t("Simpan", "Save")}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Konten Utama */}
      <AnimatePresence mode="popLayout" initial={false}>
        {phase === -1 && (
          <main className="relative z-10 flex-1 flex items-center justify-center px-5 py-12" role="status">
            <div className="w-full max-w-xl rounded-3xl bg-[#0B4F5C]/90 border border-[#2EC4B6]/45 p-8 text-center space-y-3">
              <h1 className="text-2xl font-extrabold">Membaca rencana perjalananmu</h1>
              <p className="text-sm text-[#FBF5E9]/85">Tripin memeriksa tujuan, tanggal, durasi, kategori, jumlah orang, budget, dan prioritas.</p>
            </div>
          </main>
        )}

        {phase === 1 && (
          <motion.main
            key={`wizard-step-${wizardStep}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -16 }}
            transition={{ duration: reduced ? 0 : 0.35, ease: EASE }}
            className="relative z-10 flex-1 flex flex-col items-center justify-center px-5 sm:px-6 py-6"
          >
            <div className="max-w-4xl w-full text-center space-y-6">
              <div className="space-y-2.5">
                <p className="font-mono text-xs tracking-wide text-[#2EC4B6]">
                  {currentSubtitle}
                </p>
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  style={{ outline: "none" }}
                  className="editorial-title text-xl sm:text-2xl lg:text-[1.85rem] font-bold leading-[1.12] text-[#FBF5E9] outline-none"
                >
                  {currentTitleWords.map((word, idx) => (
                    <motion.span
                      key={`${wizardStep}-${word}-${idx}`}
                      className="inline-block mr-[0.26em]"
                      initial={reduced ? { opacity: 1 } : { opacity: 0, y: 12 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        delay: reduced ? 0 : idx * 0.035,
                        duration: reduced ? 0 : 0.28,
                        ease: EASE,
                      }}
                    >
                      {word}
                    </motion.span>
                  ))}
                </h1>
              </div>

              {wizardStep === 0 && (
                <div className="max-w-3xl mx-auto space-y-5">
                  <div className="rounded-[8px] sm:rounded-tl-[24px] sm:rounded-br-[24px] bg-[#0B4F5C]/90 border border-[#2EC4B6]/40 p-4 sm:p-6 space-y-4 text-left">
                    <label htmlFor="first-destination" className="block text-xs sm:text-sm lg:text-base font-bold text-[#FBF5E9]">
                      Kota atau daerah tujuan di Indonesia
                    </label>
                    <div className="flex flex-row items-center gap-2 sm:gap-3">
                      <input
                        id="first-destination"
                        type="search"
                        value={destinationName}
                        onChange={(e) => {
                          setDestinationName(e.target.value);
                          setDestinationResolved(false);
                          setError("");
                        }}
                        onKeyDown={async (e) => {
                          if (e.key === "Enter" && destinationName.trim()) {
                            e.preventDefault();
                            await resolveDestination(destinationName, true);
                          }
                        }}
                        placeholder="Contoh: Padang, Yogyakarta, Bali"
                        autoComplete="address-level2"
                        className="flex-1 min-w-0 rounded-xl bg-[#FBF5E9] text-[#0A1A1C] px-3 py-1.5 sm:px-3.5 sm:py-2.5 lg:px-4 lg:py-3 text-xs sm:text-sm lg:text-base font-semibold"
                      />
                      <button
                        type="button"
                        disabled={lookupBusy || destinationName.trim().length < 2}
                        onClick={() => resolveDestination(destinationName, false)}
                        className="shrink-0 rounded-xl bg-[#F4A261] text-[#0B3B45] px-3 py-1.5 sm:px-4 sm:py-2.5 lg:px-5 lg:py-3 text-[11px] sm:text-sm lg:text-base font-bold min-h-[34px] sm:min-h-[42px] lg:min-h-[48px] whitespace-nowrap disabled:opacity-50"
                      >
                        {lookupBusy ? "Mencari..." : "Cari daerah"}
                      </button>
                    </div>
                    {destinationResolved && (
                      <p className="text-xs sm:text-sm font-semibold text-[#2EC4B6]">
                        {destinationName} · {places.filter((p) => p.kind !== "lodging").length} tempat tersedia
                      </p>
                    )}
                    {error && (
                      <p role="alert" className="text-sm text-[#F4A261] font-semibold">
                        {errorMessage}
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 lg:gap-3">
                    {QUICK_DESTINATIONS.map((city) => {
                      const active = destinationResolved && destinationName.toLowerCase() === city.toLowerCase();
                      return (
                        <motion.button
                          key={city}
                          type="button"
                          aria-pressed={active}
                          disabled={lookupBusy}
                          onClick={async () => {
                            setDestinationName(city);
                            await resolveDestination(city, false);
                          }}
                          whileHover={reduced ? {} : { y: -2 }}
                          whileTap={reduced ? {} : { scale: 0.97 }}
                          className={`rounded-xl px-2.5 py-2 sm:px-3 sm:py-2.5 lg:p-3.5 text-center border transition-colors min-h-[38px] sm:min-h-[42px] lg:min-h-[48px] flex items-center justify-center gap-1.5 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] ${active
                            ? "bg-[#0B4F5C]/90 border-[#2EC4B6] shadow-[0_0_24px_rgba(46,196,182,0.25)]"
                            : "bg-[#0A1A1C]/55 border-white/15 hover:border-white/35"
                            }`}
                        >
                          <MapPin size={13} className={active ? "text-[#F4A261]" : "text-[#2EC4B6]"} />
                          <span className="text-[11.5px] sm:text-xs lg:text-sm font-bold text-[#FBF5E9] truncate">{city}</span>
                          {active && (
                            <span className="w-4 h-4 rounded-full bg-[#2EC4B6] text-[#0A1A1C] inline-flex items-center justify-center flex-shrink-0">
                              <Check size={10} strokeWidth={3} />
                            </span>
                          )}
                        </motion.button>
                      );
                    })}
                  </div>
                </div>
              )}

              {wizardStep === 1 && (
                <div className="max-w-3xl mx-auto space-y-5">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 lg:gap-3">
                    {[
                      { days: 2, label: "2 Hari", subtitle: "Singkat & padat" },
                      { days: 3, label: "3 Hari", subtitle: "Akhir pekan panjang" },
                      { days: 5, label: "5 Hari", subtitle: "Eksplorasi lengkap" },
                      { days: 7, label: "7 Hari", subtitle: "Liburan seminggu" },
                    ].map((preset) => {
                      const active = Number(form.days) === preset.days;
                      return (
                        <motion.button
                          key={preset.days}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setDaysProvided(true);
                            setDatesConfirmed(true);
                            setForm((f) => ({
                              ...f,
                              days: preset.days,
                              endDate: addDaysIso(f.date || suggestedTripDate(), preset.days - 1),
                            }));
                          }}
                          whileHover={reduced ? {} : { y: -2 }}
                          whileTap={reduced ? {} : { scale: 0.97 }}
                          className={`rounded-xl sm:rounded-2xl p-2.5 sm:p-3 lg:p-4 text-center border transition-colors min-h-[42px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] space-y-0.5 sm:space-y-1 ${active
                            ? "bg-[#0B4F5C]/90 border-[#2EC4B6] shadow-[0_0_24px_rgba(46,196,182,0.25)]"
                            : "bg-[#0A1A1C]/55 border-white/15 hover:border-white/35"
                            }`}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="text-xs sm:text-sm lg:text-base font-extrabold text-[#FBF5E9]">
                              {preset.label}
                            </span>
                            {active && (
                              <span className="w-4 h-4 rounded-full bg-[#2EC4B6] text-[#0A1A1C] inline-flex items-center justify-center">
                                <Check size={11} strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] sm:text-xs text-[#FBF5E9]/75">{preset.subtitle}</p>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl sm:rounded-3xl bg-[#0B4F5C]/90 border-2 border-[#2EC4B6]/45 p-3.5 sm:p-5 lg:p-6 space-y-3 sm:space-y-4 lg:space-y-5 text-left shadow-xl">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-4">
                      <label htmlFor="wizard-start-date" className="text-xs sm:text-sm lg:text-base font-bold text-[#FBF5E9] flex flex-col gap-1 sm:gap-2">
                        <span>Tanggal berangkat</span>
                        <input
                          id="wizard-start-date"
                          type="date"
                          min={jakartaDate(0)}
                          value={form.date}
                          onChange={(e) => {
                            const nextStart = e.target.value || suggestedTripDate();
                            setDatesConfirmed(true);
                            setForm((f) => ({
                              ...f,
                              date: nextStart,
                              endDate: addDaysIso(nextStart, Math.max(0, Number(f.days || 1) - 1)),
                            }));
                          }}
                          className="rounded-xl bg-[#FBF5E9] text-[#0A1A1C] px-3 py-1.5 sm:px-3.5 sm:py-2 lg:px-4 lg:py-2.5 text-xs sm:text-sm lg:text-base font-semibold"
                        />
                      </label>
                      <label htmlFor="wizard-end-date" className="text-xs sm:text-sm lg:text-base font-bold text-[#FBF5E9] flex flex-col gap-1 sm:gap-2">
                        <span>Tanggal pulang</span>
                        <input
                          id="wizard-end-date"
                          type="date"
                          min={form.date || jakartaDate(0)}
                          max={addDaysIso(form.date || suggestedTripDate(), 13)}
                          value={resolvedEndDate}
                          onChange={(e) => {
                            const nextEnd = e.target.value;
                            if (!nextEnd) return;
                            const computedDays = diffDaysInclusive(form.date, nextEnd);
                            setDaysProvided(true);
                            setDatesConfirmed(true);
                            setForm((f) => ({
                              ...f,
                              endDate: nextEnd,
                              days: computedDays,
                            }));
                          }}
                          className="rounded-xl bg-[#FBF5E9] text-[#0A1A1C] px-3 py-1.5 sm:px-3.5 sm:py-2 lg:px-4 lg:py-2.5 text-xs sm:text-sm lg:text-base font-semibold"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 pt-2.5 sm:pt-3 border-t border-white/15">
                      <div>
                        <p className="text-xs sm:text-sm lg:text-base font-bold text-[#FBF5E9]">Jumlah hari perjalanan</p>
                        <p className="text-[10.5px] sm:text-xs lg:text-sm text-[#FBF5E9]/75">
                          {formatIndoShortDate(form.date)} – {formatIndoShortDate(resolvedEndDate)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 sm:gap-3">
                        <button
                          type="button"
                          aria-label="Kurangi durasi"
                          onClick={() => {
                            const nextDays = Math.max(1, Number(form.days || 1) - 1);
                            setDaysProvided(true);
                            setDatesConfirmed(true);
                            setForm((f) => ({
                              ...f,
                              days: nextDays,
                              endDate: addDaysIso(f.date || suggestedTripDate(), nextDays - 1),
                            }));
                          }}
                          className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-full bg-white/15 hover:bg-white/25 text-[#FBF5E9] flex items-center justify-center"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="font-extrabold text-sm sm:text-base lg:text-lg min-w-[3.5rem] sm:min-w-[4.5rem] text-center">
                          {form.days || 1} hari
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah durasi"
                          onClick={() => {
                            const nextDays = Math.min(14, Number(form.days || 1) + 1);
                            setDaysProvided(true);
                            setDatesConfirmed(true);
                            setForm((f) => ({
                              ...f,
                              days: nextDays,
                              endDate: addDaysIso(f.date || suggestedTripDate(), nextDays - 1),
                            }));
                          }}
                          className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-full bg-white/15 hover:bg-white/25 text-[#FBF5E9] flex items-center justify-center"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {wizardStep === 2 && (
                <div className="flex flex-wrap justify-center gap-2 sm:gap-3 lg:gap-4 max-w-4xl mx-auto">
                  {TASTE_OPTIONS.map((opt) => {
                    const active = form.interests.includes(opt.id);
                    const nonLodgingPlaces = places.filter((p) => p.kind !== "lodging");
                    const hasCategoryData = nonLodgingPlaces.some(
                      (p) => Array.isArray(p.categories) && p.categories.length > 0,
                    );
                    const catCount = hasCategoryData
                      ? nonLodgingPlaces.filter((p) =>
                        Array.isArray(p.categories) && p.categories.includes(opt.id),
                      ).length
                      : null;
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleTaste(opt.id)}
                        whileHover={reduced ? {} : { y: -3 }}
                        whileTap={reduced ? {} : { scale: 0.97 }}
                        animate={reduced ? {} : { scale: active ? 1.02 : 1 }}
                        transition={{ type: "spring", stiffness: 360, damping: 24 }}
                        className={`w-[calc(50%-0.25rem)] sm:w-[calc(33.333%-0.5rem)] lg:w-[calc(33.333%-0.67rem)] group relative rounded-2xl lg:rounded-3xl p-2.5 sm:p-3.5 lg:p-5 text-center border transition-colors min-h-[42px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] ${active
                          ? "bg-[#0B4F5C]/90 border-[#2EC4B6] shadow-[0_0_24px_rgba(46,196,182,0.22)]"
                          : "bg-[#0A1A1C]/55 border-white/15 hover:border-white/35"
                          }`}
                      >
                        <TasteIllustration id={opt.id} active={active} reduced={reduced} />
                        <div className="mt-1.5 sm:mt-2 lg:mt-3 space-y-0.5 lg:space-y-1">
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="text-xs sm:text-sm lg:text-lg font-extrabold text-[#FBF5E9] leading-tight">
                              {opt.label}
                            </span>
                            {active && (
                              <span className="w-4 h-4 lg:w-5 lg:h-5 rounded-full bg-[#2EC4B6] text-[#0A1A1C] inline-flex items-center justify-center flex-shrink-0">
                                <Check size={11} strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] sm:text-xs lg:text-sm text-[#FBF5E9]/75 leading-snug line-clamp-2">{opt.subtitle}</p>
                          {catCount !== null && (
                            <p
                              className={`text-[10px] sm:text-[11px] lg:text-xs font-medium pt-0.5 ${catCount > 0 ? "text-[#2EC4B6]" : "text-[#FBF5E9]/50"
                                }`}
                            >
                              {catCount > 0
                                ? `${catCount} tempat tersedia`
                                : "Katalog terbatas — alternatif dicari"}
                            </p>
                          )}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}

              {wizardStep === 3 && (
                <div className="space-y-4 sm:space-y-5 max-w-4xl lg:max-w-6xl mx-auto">
                  <div className="flex flex-wrap justify-center gap-2 sm:gap-3 lg:gap-4">
                    {COMPANION_OPTIONS.map((opt) => {
                      const active = companionId === opt.id;
                      return (
                        <motion.button
                          key={opt.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setCompanionId(opt.id);
                            setAdultsProvided(true);
                            setForm((f) => ({ ...f, adults: opt.adults }));
                          }}
                          whileHover={reduced ? {} : { y: -3 }}
                          whileTap={reduced ? {} : { scale: 0.97 }}
                          animate={reduced ? {} : { scale: active ? 1.02 : 1 }}
                          transition={{ type: "spring", stiffness: 360, damping: 24 }}
                          className={`w-[calc(50%-0.25rem)] sm:w-[calc(33.333%-0.5rem)] lg:w-[calc(20%-0.8rem)] rounded-2xl lg:rounded-3xl p-2.5 sm:p-3.5 lg:p-5 text-center border transition-colors min-h-[42px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] space-y-0.5 sm:space-y-1 ${active
                            ? "bg-[#0B4F5C]/90 border-[#2EC4B6] shadow-[0_0_24px_rgba(46,196,182,0.22)]"
                            : "bg-[#0A1A1C]/55 border-white/15 hover:border-white/35"
                            }`}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="text-xs sm:text-sm lg:text-lg font-extrabold text-[#FBF5E9]">
                              {opt.label}
                            </span>
                            {active && (
                              <span className="w-4 h-4 lg:w-5 lg:h-5 rounded-full bg-[#2EC4B6] text-[#0A1A1C] inline-flex items-center justify-center flex-shrink-0">
                                <Check size={11} strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] sm:text-xs lg:text-sm text-[#FBF5E9]/75 leading-snug">{opt.subtitle}</p>
                          <p className="text-[10px] sm:text-[11px] lg:text-xs font-semibold text-[#2EC4B6]">
                            {opt.adults} orang
                          </p>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="max-w-md lg:max-w-lg mx-auto rounded-2xl bg-[#0B4F5C]/90 border border-[#2EC4B6]/45 px-3.5 py-2.5 sm:px-5 sm:py-3.5 lg:px-6 lg:py-4 flex items-center justify-between gap-2.5 sm:gap-4">
                    <div className="text-left min-w-0">
                      <p className="text-xs sm:text-sm lg:text-base font-bold text-[#FBF5E9] leading-tight">Jumlah tepat peserta</p>
                      <p className="text-[10.5px] sm:text-xs lg:text-sm text-[#FBF5E9]/75 leading-snug">Sesuaikan antara 1 hingga 20 orang</p>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
                      <button
                        type="button"
                        aria-label="Kurangi jumlah orang"
                        onClick={() => {
                          const nextAdults = Math.max(1, Number(form.adults || 1) - 1);
                          setAdultsProvided(true);
                          setCompanionId(inferCompanionId(nextAdults));
                          setForm((f) => ({ ...f, adults: nextAdults }));
                        }}
                        className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-full bg-white/15 hover:bg-white/25 text-[#FBF5E9] flex items-center justify-center"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="font-extrabold text-xs sm:text-sm lg:text-base min-w-[3.5rem] sm:min-w-[4.5rem] text-center whitespace-nowrap">
                        {form.adults || 1} orang
                      </span>
                      <button
                        type="button"
                        aria-label="Tambah jumlah orang"
                        onClick={() => {
                          const nextAdults = Math.min(20, Number(form.adults || 1) + 1);
                          setAdultsProvided(true);
                          setCompanionId(inferCompanionId(nextAdults));
                          setForm((f) => ({ ...f, adults: nextAdults }));
                        }}
                        className="w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-full bg-white/15 hover:bg-white/25 text-[#FBF5E9] flex items-center justify-center"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {wizardStep === 4 && (
                <div className="space-y-4 sm:space-y-5 max-w-3xl mx-auto">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-2.5 lg:gap-3">
                    {BUDGET_TIERS.map((tier) => {
                      const active = budgetTierId === tier.id || parsedBudgetAmount === tier.amount;
                      return (
                        <motion.button
                          key={tier.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => {
                            setBudgetTierId(tier.id);
                            setForm((f) => ({ ...f, budget: String(tier.amount) }));
                          }}
                          whileHover={reduced ? {} : { y: -2 }}
                          whileTap={reduced ? {} : { scale: 0.97 }}
                          className={`rounded-xl sm:rounded-2xl p-2.5 sm:p-3 lg:p-4 text-center border transition-colors min-h-[42px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] space-y-0.5 sm:space-y-1 ${active
                            ? "bg-[#0B4F5C]/90 border-[#2EC4B6] shadow-[0_0_24px_rgba(46,196,182,0.25)]"
                            : "bg-[#0A1A1C]/55 border-white/15 hover:border-white/35"
                            }`}
                        >
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="text-xs sm:text-sm lg:text-base font-extrabold text-[#FBF5E9]">
                              {tier.label}
                            </span>
                            {active && (
                              <span className="w-4 h-4 rounded-full bg-[#2EC4B6] text-[#0A1A1C] inline-flex items-center justify-center">
                                <Check size={11} strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] sm:text-xs text-[#FBF5E9]/75">{tier.subtitle}</p>
                        </motion.button>
                      );
                    })}
                  </div>

                  <div className="max-w-xl mx-auto rounded-2xl sm:rounded-3xl bg-[#0B4F5C]/90 border-2 border-[#2EC4B6]/45 p-3.5 sm:p-5 lg:p-6 space-y-2.5 sm:space-y-4 text-left shadow-xl">
                    <label htmlFor="wizard-budget" className="block text-xs sm:text-sm lg:text-base font-bold text-[#FBF5E9]">
                      Atau masukkan nominal biaya (Rp)
                    </label>
                    <input
                      id="wizard-budget"
                      type="text"
                      inputMode="numeric"
                      value={form.budget}
                      onChange={(e) => {
                        setBudgetTierId("");
                        setForm((f) => ({ ...f, budget: e.target.value }));
                      }}
                      placeholder="Contoh: 8.000.000"
                      className="w-full rounded-xl bg-[#FBF5E9] text-[#0A1A1C] px-3 py-1.5 sm:px-3.5 sm:py-2.5 lg:px-4 lg:py-3 text-xs sm:text-sm lg:text-base font-bold"
                    />
                    <div className="flex flex-wrap gap-1.5 sm:gap-2" aria-label="Basis biaya">
                      {[
                        { id: "person", label: "Per orang" },
                        { id: "group", label: "Total rombongan" },
                      ].map((option) => (
                        <button
                          key={option.id}
                          type="button"
                          aria-pressed={form.basis === option.id}
                          onClick={() => setForm((f) => ({ ...f, basis: option.id }))}
                          className={`rounded-full px-3 py-1.5 sm:px-4 sm:py-2 text-[11px] sm:text-xs lg:text-sm font-bold whitespace-nowrap ${
                            form.basis === option.id
                              ? "bg-[#F4A261] text-[#0B3B45]"
                              : "bg-white/10 text-[#FBF5E9]"
                          }`}
                        >
                          {option.label}
                        </button>
                      ))}
                    </div>
                    {parsedBudgetAmount > 0 && (
                      <p className="text-[11px] sm:text-xs lg:text-sm text-[#2EC4B6] font-semibold">
                        Batas biaya: {rupiah(parsedBudgetAmount)}{" "}
                        {form.basis === "person"
                          ? `per orang · total ${rupiah(parsedBudgetAmount * Number(form.adults || 1))}`
                          : "untuk rombongan"}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {wizardStep === 5 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 sm:gap-3 lg:gap-4 max-w-4xl mx-auto">
                  {PLAN_PRIORITIES.map((opt) => {
                    const Icon = opt.icon;
                    const active = form.objective === opt.id;
                    return (
                      <motion.button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setPriorityProvided(true);
                          setForm((f) => ({ ...f, objective: opt.id }));
                        }}
                        whileHover={reduced ? {} : { y: -3 }}
                        whileTap={reduced ? {} : { scale: 0.97 }}
                        animate={reduced ? {} : { scale: active ? 1.02 : 1 }}
                        transition={{ type: "spring", stiffness: 360, damping: 24 }}
                        className={`rounded-2xl lg:rounded-3xl p-3 sm:p-4 lg:p-5 text-center border transition-colors min-h-[104px] sm:min-h-[124px] lg:min-h-[144px] flex flex-col items-center justify-center gap-2 lg:gap-3 last:col-span-2 sm:last:col-span-1 focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] ${active
                          ? "bg-[#0B4F5C]/90 border-[#2EC4B6] shadow-[0_0_24px_rgba(46,196,182,0.22)]"
                          : "bg-[#0A1A1C]/55 border-white/15 hover:border-white/35"
                          }`}
                      >
                        <div className={`w-8 h-8 sm:w-10 sm:h-10 lg:w-12 lg:h-12 rounded-xl lg:rounded-2xl flex items-center justify-center ${active ? "bg-[#F4A261] text-[#0B3B45]" : "bg-[#2EC4B6]/15 text-[#2EC4B6]"
                          }`}>
                          <Icon className="w-4 h-4 sm:w-5 sm:h-5 lg:w-6 lg:h-6" />
                        </div>
                        <div className="space-y-0.5 lg:space-y-1">
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="text-xs sm:text-sm lg:text-lg font-extrabold text-[#FBF5E9]">
                              {opt.label}
                            </span>
                            {active && (
                              <span className="w-4 h-4 lg:w-5 lg:h-5 rounded-full bg-[#2EC4B6] text-[#0A1A1C] inline-flex items-center justify-center flex-shrink-0">
                                <Check size={11} strokeWidth={3} />
                              </span>
                            )}
                          </div>
                          <p className="text-[10px] sm:text-xs lg:text-sm text-[#FBF5E9]/75 leading-snug">{opt.detail}</p>
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.main>
        )}

        {phase === 2 && (
          <motion.main
            key={`phase-2-${viewMode}`}
            initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, y: -14 }}
            transition={{ duration: reduced ? 0 : 0.45, ease: EASE }}
            className={`relative z-10 flex-1 flex flex-col items-center px-4 sm:px-6 ${viewMode === "prompt"
              ? "justify-end pt-6 pb-2"
              : viewMode === "composing"
                ? "justify-center py-6"
                : "justify-start py-6 pb-20"
              }`}
          >
            {viewMode === "composing" && (
              <div className="w-full max-w-4xl mx-auto space-y-5">
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {text.trim() && (
                    <span
                      title={text}
                      className="inline-flex items-center max-w-[280px] sm:max-w-md truncate px-3.5 py-1.5 rounded-full bg-[#0A2F37]/90 border border-[#F4A261]/45 text-xs sm:text-sm font-semibold text-[#FBF5E9]"
                    >
                      “{text.trim()}”
                    </span>
                  )}
                  {form.interests.map((id) => {
                    const label =
                      TASTE_OPTIONS.find((t) => t.id === id)?.label || id;
                    return (
                      <span
                        key={id}
                        className="px-3 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/40 text-xs font-bold text-[#FBF5E9]"
                      >
                        {label}
                      </span>
                    );
                  })}
                </div>

                <ComposingCanvas
                  reduced={reduced}
                  error={error}
                  emptyResult={emptyResult}
                  emptyReasons={emptyReasons}
                  hasResult={Boolean(resultTrip)}
                  onRetry={() => executePlan(form)}
                  onBackToReview={() => {
                    setViewMode("prompt");
                    setError("");
                  }}
                  onEditInput={() => {
                    setViewMode("prompt");
                    setError("");
                  }}
                  onStartOver={performReset}
                  headingRef={headingRef}
                />
              </div>
            )}

            {viewMode === "result" && resultTrip && (
              <div className="w-full max-w-6xl mx-auto space-y-6">
                {/* Konteks prompt + profil selera + kalimat ringkasan diketik */}
                <div className="space-y-3 text-center max-w-3xl mx-auto">
                  <div className="flex flex-wrap items-center justify-center gap-2">
                    {text.trim() && (
                      <span
                        title={text}
                        className="inline-flex items-center max-w-[280px] sm:max-w-md truncate px-3.5 py-1.5 rounded-full bg-[#0A2F37]/90 border border-[#F4A261]/45 text-xs sm:text-sm font-semibold text-[#FBF5E9]"
                      >
                        “{text.trim()}”
                      </span>
                    )}
                    {form.interests.map((id) => {
                      const label =
                        TASTE_OPTIONS.find((t) => t.id === id)?.label || id;
                      return (
                        <span
                          key={id}
                          className="px-3 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/40 text-xs font-bold text-[#FBF5E9]"
                        >
                          {label}
                        </span>
                      );
                    })}
                  </div>

                  <h1
                    ref={resultHeadingRef}
                    tabIndex={-1}
                    style={{ outline: "none" }}
                    className="text-xl sm:text-2xl font-extrabold text-[#FBF5E9] leading-relaxed outline-none min-h-[2rem]"
                  >
                    {typedSummary || summarySentence}
                  </h1>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-2xl bg-[#0B4F5C]/90 border border-[#F4A261]/50 px-4 py-3 text-sm text-[#FBF5E9]"
                  >
                    {errorMessage}
                  </div>
                )}

                <TripView
                  trip={resultTrip}
                  onSave={handleSaveResult}
                  savedSuccess={savedResult}
                />

                <div className="sticky bottom-3 sm:static z-20 flex flex-wrap gap-2.5 sm:gap-3 justify-center pt-2">
                  <button type="button" onClick={() => executePlan(form)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm bg-[#F4A261] text-[#0B3B45] shadow-lg min-h-[38px] sm:min-h-[42px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]">
                    <RotateCcw size={14} /> Susun alternatif
                  </button>
                  <button
                    type="button"
                    onClick={performReset}
                    className="inline-flex items-center gap-1.5 px-4 py-2 sm:px-5 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm bg-[#0A2F37]/95 border border-white/25 text-[#FBF5E9] hover:border-[#2EC4B6] shadow-lg min-h-[38px] sm:min-h-[42px] focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
                  >
                    <RotateCcw size={14} />
                    <span>Mulai lagi</span>
                  </button>
                </div>
              </div>
            )}

            {viewMode === "prompt" && (
              <div className="w-full max-w-[760px] mx-auto flex flex-col items-center gap-6 my-auto py-4">
                <div className="space-y-2 text-center">
                  <p className="font-mono text-xs tracking-wide text-[#2EC4B6]">
                    Ringkasan siap · Permintaan tambahan
                  </p>
                  <h1
                    ref={headingRef}
                    tabIndex={-1}
                    style={{ outline: "none" }}
                    className="editorial-title text-xl sm:text-2xl lg:text-[1.85rem] font-bold text-center text-[#FBF5E9] outline-none"
                  >
                    Rancang perjalanan di {destinationName || "Indonesia"}
                  </h1>
                </div>

                {/* Ringkasan 7 parameter utama (klik untuk mengubah langkah terkait) */}
                <div
                  className="flex flex-wrap items-center justify-center gap-2"
                  aria-label="Ringkasan parameter perjalanan"
                >
                  <button
                    type="button"
                    onClick={() => { setPhase(1); setWizardStep(0); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/45 hover:border-[#F4A261] text-xs sm:text-sm font-bold text-[#FBF5E9] transition-colors"
                  >
                    <MapPin size={13} className="text-[#F4A261]" />
                    <span>{destinationName || "Pilih kota"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPhase(1); setWizardStep(1); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/45 hover:border-[#F4A261] text-xs sm:text-sm font-bold text-[#FBF5E9] transition-colors"
                  >
                    <Calendar size={13} className="text-[#2EC4B6]" />
                    <span>
                      {formatIndoShortDate(form.date)} – {formatIndoShortDate(resolvedEndDate)} ({form.days || 1} hari)
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPhase(1); setWizardStep(2); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/45 hover:border-[#F4A261] text-xs sm:text-sm font-bold text-[#FBF5E9] transition-colors"
                  >
                    <span>
                      {form.interests
                        .map((id) => TASTE_OPTIONS.find((t) => t.id === id)?.label || id)
                        .join(" · ") || "Pilih jenis"}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPhase(1); setWizardStep(3); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/45 hover:border-[#F4A261] text-xs sm:text-sm font-bold text-[#FBF5E9] transition-colors"
                  >
                    <Users size={13} className="text-[#2EC4B6]" />
                    <span>{form.adults || 1} orang</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPhase(1); setWizardStep(4); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/45 hover:border-[#F4A261] text-xs sm:text-sm font-bold text-[#FBF5E9] transition-colors"
                  >
                    <Wallet size={13} className="text-[#F4A261]" />
                    <span>
                      {parsedBudgetAmount > 0 ? rupiah(parsedBudgetAmount) : "Atur budget"}{" "}
                      ({form.basis === "person" ? "per orang" : "total"})
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPhase(1); setWizardStep(5); }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#0B4F5C] border border-[#2EC4B6]/45 hover:border-[#F4A261] text-xs sm:text-sm font-bold text-[#FBF5E9] transition-colors"
                  >
                    <Compass size={13} className="text-[#2EC4B6]" />
                    <span>{activePriority?.label || "Explore More"}</span>
                  </button>
                </div>

                {/* Tombol utama tanpa tambahan */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => executePlan(form)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 sm:px-6 sm:py-2.5 lg:px-7 lg:py-3 rounded-full font-bold text-xs sm:text-sm lg:text-base bg-[#F4A261] text-[#0B3B45] shadow-lg hover:brightness-95 transition-all min-h-[38px] sm:min-h-[42px] lg:min-h-[46px] whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] disabled:opacity-50"
                  >
                    <span>{t("Susun dengan data yang ada", "Build itinerary")}</span>
                    <ArrowRight size={15} />
                  </button>

                {/* Pesan ramah jika layanan gagal */}
                {error && (
                  <div
                    role="alert"
                    className="w-full rounded-2xl bg-[#0B4F5C]/90 border border-[#F4A261]/50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm text-[#FBF5E9]"
                  >
                    <span>{errorMessage}</span>
                    {!catalogReady && (
                      <button
                        type="button"
                        onClick={() => setRetry((n) => n + 1)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#F4A261] text-[#0B3B45] text-xs font-bold min-h-[40px]"
                      >
                        <RotateCcw size={13} />
                        <span>Coba lagi</span>
                      </button>
                    )}
                  </div>
                )}

                {/* Kolom Ketik Additional sesuai Gambar 5 */}
                <div className="w-full max-w-[330px] sm:max-w-md lg:max-w-xl mx-auto space-y-2">
                  <p className="text-[11px] sm:text-xs lg:text-sm text-center text-[#FBF5E9]/85 leading-snug">
                    Opsional: tambahkan permintaan atau catatan khusus.
                  </p>
                  <div className="relative overflow-hidden rounded-2xl sm:rounded-[20px] bg-[#FBF5E9] text-[#0A1A1C] shadow-xl ring-2 ring-transparent focus-within:ring-[#2EC4B6] transition-all">
                    <textarea
                      ref={textareaRef}
                      data-hide-cursor="true"
                      rows={2}
                      disabled={busy}
                      value={text}
                      onChange={(e) => setText(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          submitAdditionalAndPlan();
                        }
                      }}
                      placeholder="Contoh: utamakan kuliner lokal legendaris, hindari jalan yang jauh, atau tambah wisata keluarga..."
                      aria-label="Ceritakan rencana perjalananmu"
                      style={{ outline: "none", border: "none", boxShadow: "none" }}
                      className={`w-full bg-transparent border-0 pl-3 py-2 sm:pl-4 sm:py-2.5 lg:pl-5 lg:py-3 ${text.trim() ? "pr-20 sm:pr-24 lg:pr-24" : "pr-11 sm:pr-12 lg:pr-14"
                        } text-[11px] sm:text-xs lg:text-sm leading-snug text-[#0A1A1C] placeholder:text-[#0B3B45]/50 outline-none focus:outline-none focus:ring-0 focus-visible:outline-none resize-none`}
                    />
                    {text.trim() && (
                      <button
                        type="button"
                        onClick={() => setText("")}
                        aria-label="Hapus catatan"
                        className="absolute right-11 sm:right-12 lg:right-14 top-1/2 -translate-y-1/2 w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-[#0B3B45]/10 text-[#0B3B45] hover:bg-[#0B3B45]/20 flex items-center justify-center focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busy}
                      onClick={submitAdditionalAndPlan}
                      aria-label="Kirim permintaan"
                      className="absolute right-2 sm:right-2.5 lg:right-3 top-1/2 -translate-y-1/2 w-8 h-8 sm:w-9 sm:h-9 lg:w-10 lg:h-10 rounded-full flex items-center justify-center transition-all focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] bg-[#F4A261] text-[#0B3B45] hover:brightness-95 shadow-md disabled:opacity-50"
                    >
                      <ArrowRight className="w-4 h-4 sm:w-[17px] sm:h-[17px]" />
                    </button>
                  </div>
                </div>
              </div>
            )}
          </motion.main>
        )}
      </AnimatePresence>

      {/* Navigasi bawah: Kembali di kiri bawah, Lanjut di kanan bawah */}
      <div className="sticky bottom-0 sm:static z-20 w-full px-4 sm:px-8 py-3 sm:py-6 bg-[#072930]/92 sm:bg-transparent backdrop-blur-md sm:backdrop-blur-none border-t border-white/10 sm:border-0 flex items-center justify-between gap-3">
        <div>
          {((phase === 2 && viewMode === "prompt") || (phase === 1 && wizardStep > 0)) && (
            <button
              type="button"
              disabled={busy || lookupBusy}
              onClick={() => {
                if (phase === 2) {
                  setPhase(1);
                  setWizardStep(5);
                } else {
                  setWizardStep((s) => Math.max(0, s - 1));
                }
              }}
              className="text-xs sm:text-sm font-semibold text-[#FBF5E9]/85 hover:text-[#FBF5E9] min-h-[40px] px-3 focus:outline-none focus:underline"
            >
              {t("Kembali", "Back")}
            </button>
          )}
        </div>

        <div>
          {phase === 1 && (
            <button
              type="button"
              disabled={!canProceedCurrentStep || lookupBusy}
              onClick={handleWizardNext}
              className="inline-flex items-center justify-center gap-2 px-5 py-2 sm:px-7 sm:py-2.5 rounded-full font-bold text-xs sm:text-sm lg:text-base bg-[#F4A261] text-[#0B3B45] min-h-[40px] sm:min-h-[44px] hover:brightness-95 transition-all focus:outline-none focus:ring-2 focus:ring-[#2EC4B6] shadow-md disabled:opacity-50"
            >
              <span>
                {lookupBusy
                  ? t("Mencari tempat...", "Finding places...")
                  : wizardStep === 5
                    ? t("Lanjut ke review", "Continue to review")
                    : t("Lanjut", "Next")}
              </span>
              <ArrowRight size={15} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
