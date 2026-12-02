import React, { useMemo, useRef, useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  motion,
  useReducedMotion,
  AnimatePresence,
  useInView,
  useMotionValue,
  animate,
} from 'framer-motion';
import { MapPin, ArrowRight, Store, Banknote, Navigation, CheckCircle2, RotateCcw } from 'lucide-react';
import { loadTrips } from '../services/itineraryStorage';
import {
  loadVisitedStopIds,
  saveVisitedStopIds,
  computeLocalProgress,
  fetchTripProgress,
  haversineMeters,
} from '../services/visitProgressService';
import { time } from '../components/GuestUI';
import MapView from '../components/MapView';
import { useLanguage } from '../services/i18n';

// ── Motion constants (hormati prefers-reduced-motion) ────────────────────────
const EASE = [0.22, 1, 0.36, 1];
const DURATION = 0.6;
const STAGGER = 0.08;

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: STAGGER } },
};

function cardVariants(reduced) {
  return {
    hidden: { opacity: 0, y: reduced ? 0 : 24 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: reduced ? 0 : DURATION, ease: EASE },
    },
  };
}

// ── 2 Itinerary Contoh (skema kanonik 7 parameter agar selaras dengan hasil) ────
const ev = {
  status: 'estimated',
  sourceType: 'curated',
  sourceRef: 'Sampel contoh Discovery TRIPIN (perkiraan, bukan tarif resmi)',
  checkedAt: null,
};
const leg = { estimatedDurationMin: 18, schedulingBufferMin: 5, distanceMeters: 4200 };

function makeDayWindows(startDate, count) {
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(startDate);
    d.setDate(d.getDate() + i);
    return { date: d.toISOString().split('T')[0], start: '08:00', end: '20:00' };
  });
}

export function buildDemoItineraries() {
  const padangStart = new Date();
  padangStart.setDate(padangStart.getDate() + 12);
  const padangDate = padangStart.toISOString().split('T')[0];
  const padangWindows = makeDayWindows(padangStart, 3);

  const rajaAmpatStart = new Date();
  rajaAmpatStart.setDate(rajaAmpatStart.getDate() + 34);
  const rajaAmpatDate = rajaAmpatStart.toISOString().split('T')[0];
  const rajaWindows = makeDayWindows(rajaAmpatStart, 3);

  return [
    {
      schemaVersion: 1,
      id: 'demo-padang-3d',
      revision: 1,
      isDemo: true,
      title: 'Jelajah Kuliner & Budaya Padang (3 Hari)',
      request: {
        destinationId: 'osm--92476_10036326',
        destinationName: 'Padang',
        days: 3,
        startDate: padangDate,
        timezone: 'Asia/Jakarta',
        travelers: { adults: 2 },
        transportMode: 'driving',
        budget: { totalIdr: 1500000, originalBasis: 'group', reserveIdr: 200000 },
        arrivalAnchor: { lat: -0.92476, lng: 100.36326 },
        departureAnchor: { lat: -0.92476, lng: 100.36326 },
        lodging: null,
        interests: ['food', 'culture', 'beach', 'craft'],
        mustVisitPlaceIds: [],
        excludedPlaceIds: [],
        periodPreferences: [],
        objective: 'balanced',
        costAssumptions: { foodPersonIdr: null, lodgingRoomNightIdr: null, vehicleDayIdr: null },
        allowUnverifiedData: true,
        dayWindows: padangWindows,
      },
      places: [
        {
          id: 'demo-pdg-1',
          name: 'Pantai Air Manis & Batu Malin Kundang',
          destinationId: 'osm--92476_10036326',
          city: 'Kota Padang',
          address: 'Air Manis, Padang Selatan, Kota Padang',
          kind: 'attraction',
          categories: ['beach', 'nature', 'attraction'],
          isLocalBusiness: false,
          coordinates: { lat: -0.9896, lng: 100.3547 },
          visitDurationMin: 90,
          identityEvidence: ev,
          locationEvidence: ev,
          durationEvidence: ev,
          openingEvidence: ev,
          localBusinessEvidence: ev,
          openingWindows: [],
          dateExceptions: [],
          prices: [{ amountIdr: 30000, basis: 'person', evidence: ev }],
          googlePlaceId: null,
        },
        {
          id: 'demo-pdg-2',
          name: 'Rumah Makan Lamun Ombak',
          destinationId: 'osm--92476_10036326',
          city: 'Kota Padang',
          address: 'Jl. Khatib Sulaiman No. 99, Padang Utara, Kota Padang',
          kind: 'food',
          categories: ['food'],
          isLocalBusiness: true,
          coordinates: { lat: -0.9163, lng: 100.3596 },
          visitDurationMin: 75,
          identityEvidence: ev,
          locationEvidence: ev,
          durationEvidence: ev,
          openingEvidence: ev,
          localBusinessEvidence: ev,
          openingWindows: [],
          dateExceptions: [],
          prices: [{ amountIdr: 185000, basis: 'person', evidence: ev }],
          googlePlaceId: null,
        },
        {
          id: 'demo-pdg-3',
          name: 'Sentra Tenun Pandai Sikek',
          destinationId: 'osm--92476_10036326',
          city: 'Kabupaten Tanah Datar',
          address: 'Pandai Sikek, X Koto, Kabupaten Tanah Datar',
          kind: 'attraction',
          categories: ['craft', 'culture'],
          isLocalBusiness: true,
          coordinates: { lat: -0.3711, lng: 100.3867 },
          visitDurationMin: 90,
          identityEvidence: ev,
          locationEvidence: ev,
          durationEvidence: ev,
          openingEvidence: ev,
          localBusinessEvidence: ev,
          openingWindows: [],
          dateExceptions: [],
          prices: [{ amountIdr: 250000, basis: 'person', evidence: ev }],
          googlePlaceId: null,
        },
      ],
      days: padangWindows.map((w, idx) => ({
        date: w.date,
        startAnchor: { lat: -0.92476, lng: 100.36326 },
        endAnchor: { lat: -0.92476, lng: 100.36326 },
        finalLeg: null,
        stops:
          idx === 0
            ? [
                {
                  id: 'stop-pdg-1',
                  placeId: 'demo-pdg-1',
                  arrivalAt: `${padangDate}T08:30:00+07:00`,
                  departureAt: `${padangDate}T10:00:00+07:00`,
                  visitDurationMin: 90,
                  dayIndex: 0,
                  incomingLeg: leg,
                  lock: { type: 'none' },
                  status: 'scheduled',
                },
                {
                  id: 'stop-pdg-2',
                  placeId: 'demo-pdg-2',
                  arrivalAt: `${padangDate}T12:00:00+07:00`,
                  departureAt: `${padangDate}T13:15:00+07:00`,
                  visitDurationMin: 75,
                  dayIndex: 0,
                  incomingLeg: leg,
                  lock: { type: 'none' },
                  status: 'scheduled',
                },
                {
                  id: 'stop-pdg-3',
                  placeId: 'demo-pdg-3',
                  arrivalAt: `${padangDate}T15:00:00+07:00`,
                  departureAt: `${padangDate}T16:30:00+07:00`,
                  visitDurationMin: 90,
                  dayIndex: 0,
                  incomingLeg: leg,
                  lock: { type: 'none' },
                  status: 'scheduled',
                },
              ]
            : [],
      })),
      ledger: [
        { id: 'ldg-1', category: 'admission', quantity: 1, totalIdr: 30000, unitAmountIdr: 30000, evidence: ev },
        { id: 'ldg-2', category: 'food', quantity: 1, totalIdr: 185000, unitAmountIdr: 185000, evidence: ev },
        { id: 'ldg-3', category: 'activity', quantity: 1, totalIdr: 250000, unitAmountIdr: 250000, evidence: ev },
      ],
      uncertainties: [],
      violations: [],
      totals: { knownCostIdr: 465000, unknownCostItems: 0, travelMin: 54, distanceMeters: 12600 },
    },
    {
      schemaVersion: 1,
      id: 'demo-rajaampat-3d',
      revision: 1,
      isDemo: true,
      title: 'Pesona Bahari Raja Ampat (3 Hari)',
      request: {
        destinationId: 'osm--71256_13030345',
        destinationName: 'Raja Ampat',
        days: 3,
        startDate: rajaAmpatDate,
        timezone: 'Asia/Jakarta',
        travelers: { adults: 2 },
        transportMode: 'driving',
        budget: { totalIdr: 2500000, originalBasis: 'group', reserveIdr: 300000 },
        arrivalAnchor: { lat: -0.71256, lng: 130.30345 },
        departureAnchor: { lat: -0.71256, lng: 130.30345 },
        lodging: null,
        interests: ['nature', 'beach', 'staycation', 'culture'],
        mustVisitPlaceIds: [],
        excludedPlaceIds: [],
        periodPreferences: [],
        objective: 'balanced',
        costAssumptions: { foodPersonIdr: null, lodgingRoomNightIdr: null, vehicleDayIdr: null },
        allowUnverifiedData: true,
        dayWindows: rajaWindows,
      },
      places: [
        {
          id: 'demo-ra-1',
          name: 'Kepulauan Karst Piaynemo',
          destinationId: 'osm--71256_13030345',
          city: 'Kabupaten Raja Ampat',
          address: 'Kepulauan Fam, Waigeo Barat Kepulauan, Kabupaten Raja Ampat',
          kind: 'attraction',
          categories: ['beach', 'nature', 'attraction'],
          isLocalBusiness: false,
          coordinates: { lat: -0.5639, lng: 130.2747 },
          visitDurationMin: 120,
          identityEvidence: ev,
          locationEvidence: ev,
          durationEvidence: ev,
          openingEvidence: ev,
          localBusinessEvidence: ev,
          openingWindows: [],
          dateExceptions: [],
          prices: [{ amountIdr: 200000, basis: 'person', evidence: ev }],
          googlePlaceId: null,
        },
        {
          id: 'demo-ra-2',
          name: 'Noken Anyaman Mama Papua Arborek',
          destinationId: 'osm--71256_13030345',
          city: 'Kabupaten Raja Ampat',
          address: 'Pulau Arborek, Meos Mansar, Kabupaten Raja Ampat',
          kind: 'attraction',
          categories: ['craft', 'culture'],
          isLocalBusiness: true,
          coordinates: { lat: -0.5621, lng: 130.5187 },
          visitDurationMin: 60,
          identityEvidence: ev,
          locationEvidence: ev,
          durationEvidence: ev,
          openingEvidence: ev,
          localBusinessEvidence: ev,
          openingWindows: [],
          dateExceptions: [],
          prices: [{ amountIdr: 320000, basis: 'person', evidence: ev }],
          googlePlaceId: null,
        },
        {
          id: 'demo-ra-3',
          name: 'Homestay & Kuliner Kampung Sauwandarek',
          destinationId: 'osm--71256_13030345',
          city: 'Kabupaten Raja Ampat',
          address: 'Kampung Sauwandarek, Meos Mansar, Kabupaten Raja Ampat',
          kind: 'food',
          categories: ['food', 'staycation'],
          isLocalBusiness: true,
          coordinates: { lat: -0.5944, lng: 130.6012 },
          visitDurationMin: 90,
          identityEvidence: ev,
          locationEvidence: ev,
          durationEvidence: ev,
          openingEvidence: ev,
          localBusinessEvidence: ev,
          openingWindows: [],
          dateExceptions: [],
          prices: [{ amountIdr: 450000, basis: 'person', evidence: ev }],
          googlePlaceId: null,
        },
      ],
      days: rajaWindows.map((w, idx) => ({
        date: w.date,
        startAnchor: { lat: -0.71256, lng: 130.30345 },
        endAnchor: { lat: -0.71256, lng: 130.30345 },
        finalLeg: null,
        stops:
          idx === 0
            ? [
                {
                  id: 'stop-ra-1',
                  placeId: 'demo-ra-1',
                  arrivalAt: `${rajaAmpatDate}T08:00:00+07:00`,
                  departureAt: `${rajaAmpatDate}T10:00:00+07:00`,
                  visitDurationMin: 120,
                  dayIndex: 0,
                  incomingLeg: leg,
                  lock: { type: 'none' },
                  status: 'scheduled',
                },
                {
                  id: 'stop-ra-2',
                  placeId: 'demo-ra-2',
                  arrivalAt: `${rajaAmpatDate}T11:30:00+07:00`,
                  departureAt: `${rajaAmpatDate}T12:30:00+07:00`,
                  visitDurationMin: 60,
                  dayIndex: 0,
                  incomingLeg: leg,
                  lock: { type: 'none' },
                  status: 'scheduled',
                },
              ]
            : [],
      })),
      ledger: [
        { id: 'ldg-ra-1', category: 'admission', quantity: 1, totalIdr: 200000, unitAmountIdr: 200000, evidence: ev },
        { id: 'ldg-ra-2', category: 'food', quantity: 1, totalIdr: 320000, unitAmountIdr: 320000, evidence: ev },
        { id: 'ldg-ra-3', category: 'activity', quantity: 1, totalIdr: 450000, unitAmountIdr: 450000, evidence: ev },
      ],
      uncertainties: [],
      violations: [],
      totals: { knownCostIdr: 970000, unknownCostItems: 0, travelMin: 40, distanceMeters: 9500 },
    },
  ];
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function toTitleCase(str) {
  if (!str) return str;
  return str
    .toLowerCase()
    .split(' ')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function getGreeting(now = new Date(), isEn = false) {
  const h = now.getHours();
  if (h < 12) return isEn ? 'Good morning' : 'Selamat pagi';
  if (h < 15) return isEn ? 'Good afternoon' : 'Selamat siang';
  if (h < 18) return isEn ? 'Good evening' : 'Selamat sore';
  return isEn ? 'Good evening' : 'Selamat malam';
}

function daysUntil(dateStr, now = new Date()) {
  if (!dateStr) return null;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const target = new Date(dateStr);
  target.setHours(0, 0, 0, 0);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

function formatDate(dateStr, locale = 'id-ID') {
  if (!dateStr) return '';
  return new Date(dateStr).toLocaleDateString(locale, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function formatApproxRupiah(amount, isEn = false) {
  if (!amount || amount <= 0) return null;
  if (amount >= 1_000_000) {
    const jt = isEn
      ? (amount / 1_000_000).toFixed(1).replace(/\.0$/, '')
      : (amount / 1_000_000).toFixed(1).replace('.', ',').replace(',0', '');
    return isEn ? `~ Rp${jt}M` : `± Rp${jt} juta`;
  }
  if (amount >= 1_000) {
    return isEn ? `~ Rp${Math.round(amount / 1_000)}K` : `± Rp${Math.round(amount / 1_000)} ribu`;
  }
  return `± Rp${amount.toLocaleString(isEn ? 'en-US' : 'id-ID')}`;
}

function pickUpcomingTrip(trips, now = new Date()) {
  if (!trips.length) return null;
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);

  const upcoming = trips
    .filter((t) => t.request?.startDate)
    .map((t) => ({
      trip: t,
      diff: new Date(t.request.startDate).setHours(0, 0, 0, 0) - today.getTime(),
    }))
    .sort((a, b) => {
      const aFuture = a.diff >= 0;
      const bFuture = b.diff >= 0;
      if (aFuture && !bFuture) return -1;
      if (!aFuture && bFuture) return 1;
      return aFuture ? a.diff - b.diff : b.diff - a.diff;
    });

  return upcoming[0]?.trip || trips[0];
}

function computeImpact(trips) {
  if (!trips.length) return null;
  let umkmCount = 0;
  let estimasiRupiah = 0;
  const daerahSet = new Set();

  for (const trip of trips) {
    for (const place of trip.places || []) {
      if (place.isLocalBusiness === true) umkmCount += 1;
      if (place.city) daerahSet.add(place.city.toLowerCase());
    }
    for (const entry of trip.ledger || []) {
      const isLocal = ['admission', 'food', 'activity'].includes(entry.category);
      if (isLocal && entry.totalIdr != null) estimasiRupiah += entry.totalIdr;
    }
  }
  return { umkmCount, estimasiRupiah, daerahCount: daerahSet.size };
}

// ── Animated count-up hook (tidak animasi ulang saat re-render) ───────────────
function useCountUp(target, shouldAnimate) {
  const motionVal = useMotionValue(0);
  const [display, setDisplay] = useState(0);
  const hasRun = useRef(false);

  useEffect(() => {
    if (!shouldAnimate || hasRun.current) return;
    hasRun.current = true;
    const ctrl = animate(motionVal, target, {
      duration: 1.4,
      ease: EASE,
    });
    const unsub = motionVal.on('change', (v) => setDisplay(Math.round(v)));
    return () => {
      ctrl.stop();
      unsub();
    };
  }, [shouldAnimate, target, motionVal]);

  return shouldAnimate ? display : target;
}

// ── Flip countdown number ────────────────────────────────────────────────────
function FlipNumber({ value, reduced }) {
  return (
    <AnimatePresence mode="popLayout">
      <motion.span
        key={value}
        initial={reduced ? {} : { y: -20, opacity: 0, rotateX: -90 }}
        animate={{ y: 0, opacity: 1, rotateX: 0 }}
        exit={reduced ? {} : { y: 20, opacity: 0, rotateX: 90 }}
        transition={{ duration: 0.35, ease: EASE }}
        style={{ display: 'inline-block', transformOrigin: 'center' }}
      >
        {value}
      </motion.span>
    </AnimatePresence>
  );
}

// ── Tilt card wrapper (desktop saja, hanya transform & opacity) ──────────────
function TiltCard({ children, className, reduced, onClick }) {
  const ref = useRef(null);
  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);

  const handleMove = useCallback(
    (e) => {
      if (reduced || window.matchMedia('(hover: none)').matches) return;
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      rotateY.set(((e.clientX - cx) / (rect.width / 2)) * 5);
      rotateX.set(-((e.clientY - cy) / (rect.height / 2)) * 3.5);
    },
    [reduced, rotateX, rotateY]
  );

  const handleLeave = useCallback(() => {
    animate(rotateX, 0, { duration: 0.4, ease: EASE });
    animate(rotateY, 0, { duration: 0.4, ease: EASE });
  }, [rotateX, rotateY]);

  return (
    <motion.div
      ref={ref}
      onClick={onClick}
      style={{ rotateX, rotateY, transformStyle: 'preserve-3d' }}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      whileHover={{ scale: reduced ? 1 : 1.005 }}
      transition={{ duration: 0.2 }}
      className={`${className} transition-shadow duration-300 hover:shadow-card`}
    >
      {children}
    </motion.div>
  );
}

// ── Dashboard skeleton ───────────────────────────────────────────────────────
function DashboardSkeleton() {
  return (
    <div className="max-w-6xl mx-auto pb-12 space-y-6">
      <div className="space-y-1">
        <div className="h-8 w-36 bg-gradient-to-r from-teal/10 to-teal/5 rounded-xl animate-pulse" />
        <div className="h-4 w-48 bg-gray-100 rounded-xl animate-pulse" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 bg-white rounded-3xl overflow-hidden shadow-soft border border-gray-100">
          <div className="h-[250px] bg-gradient-to-br from-teal/10 to-sky animate-pulse" />
          <div className="p-5 space-y-3">
            <div className="h-5 w-2/3 bg-gray-100 rounded-xl animate-pulse" />
            <div className="h-4 w-1/2 bg-gray-100 rounded-xl animate-pulse" />
            <div className="h-10 w-full bg-teal/10 rounded-xl animate-pulse" />
          </div>
        </div>
        <div className="bg-white rounded-3xl shadow-soft border border-gray-100 divide-y divide-gray-100 overflow-hidden">
          <div className="p-5 space-y-1">
            <div className="h-5 w-40 bg-gray-100 rounded-xl animate-pulse" />
          </div>
          {[1, 2, 3].map((i) => (
            <div key={i} className="p-4 space-y-2">
              <div className="h-3 w-24 bg-gray-100 rounded-xl animate-pulse" />
              <div className="h-7 w-20 bg-teal/10 rounded-xl animate-pulse" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Empty state beranimasi (ketika tidak ada itinerary sama sekali) ──────────
function AnimatedEmptyState({ reduced }) {
  const navigate = useNavigate();
  const { t } = useLanguage();
  return (
    <div className="editorial-paper editorial-frame-asym flex flex-col items-center justify-center gap-4 sm:gap-5 p-6 sm:p-10 text-center h-full min-h-[320px] sm:min-h-[360px]">
      <svg width="110" height="82" viewBox="0 0 120 90" fill="none" aria-hidden="true">
        <motion.ellipse
          cx="22" cy="62" rx="20" ry="9"
          fill="#D0EDE9"
          animate={reduced ? {} : { y: [0, -3, 0] }}
          transition={{ repeat: Infinity, duration: 3.2, ease: 'easeInOut' }}
        />
        <motion.ellipse
          cx="62" cy="56" rx="30" ry="12"
          fill="#B8E0DB"
          animate={reduced ? {} : { y: [0, -4, 0] }}
          transition={{ repeat: Infinity, duration: 2.8, ease: 'easeInOut', delay: 0.4 }}
        />
        <motion.ellipse
          cx="100" cy="64" rx="16" ry="7"
          fill="#D0EDE9"
          animate={reduced ? {} : { y: [0, -2, 0] }}
          transition={{ repeat: Infinity, duration: 3.6, ease: 'easeInOut', delay: 0.8 }}
        />
        <motion.path
          d="M22 62 C34 36 52 28 62 32 C72 28 88 42 100 64"
          stroke="#176B67"
          strokeWidth="1.75"
          fill="none"
          strokeDasharray="6 4"
          initial={{ pathLength: 0, opacity: 0 }}
          animate={{ pathLength: 1, opacity: 1 }}
          transition={reduced ? {} : { duration: 1.6, delay: 0.4, ease: EASE }}
        />
        <circle cx="22" cy="62" r="4.5" fill="#F4A261" />
        <circle cx="62" cy="32" r="4" fill="#176B67" />
        <circle cx="100" cy="64" r="4.5" fill="#F4A261" />
      </svg>

      <div>
        <h2 className="editorial-title font-bold text-[#0A1A1C] text-xl sm:text-2xl">
          {t('Perjalanan Berikutnya', 'Upcoming Trip')}
        </h2>
        <p className="text-xs sm:text-sm text-[#6B7E85] mt-2 max-w-[270px] mx-auto editorial-body">
          {t(
            'Belum ada itinerary tersimpan. Susun rute pertamamu sekarang agar muncul di sini.',
            'No saved itinerary yet. Plan your first trip now to see it here.',
          )}
        </p>
      </div>

      <motion.button
        onClick={() => navigate('/create')}
        whileHover={reduced ? {} : { scale: 1.02 }}
        whileTap={reduced ? {} : { scale: 0.98 }}
        className="flex items-center gap-2 py-2.5 px-5 min-h-[42px] rounded-[6px] font-semibold text-xs sm:text-sm bg-[#0B4F5C] hover:bg-[#083B45] text-[#FFF9F0] transition-colors"
      >
        {t('Susun perjalanan pertama', 'Plan your first trip')}
        <ArrowRight size={15} strokeWidth={1.5} />
      </motion.button>
    </div>
  );
}

// ── Hitung mundur menonjol di kanan atas kartu ─────────────────────
function HeroCountdown({ days, totalDays, reduced }) {
  const { t } = useLanguage();
  if (days === null) return null;

  const isOngoing = days <= 0 && totalDays && Math.abs(days) < totalDays;
  if (isOngoing) {
    const currentDay = Math.abs(days) + 1;
    return (
      <div className="text-right flex-shrink-0">
        <span className="inline-block font-mono text-[10px] font-medium px-2 py-0.5 rounded-[4px] bg-coral/10 text-coral mb-1">
          {t('Berlangsung', 'Ongoing')}
        </span>
        <div className="flex items-baseline justify-end gap-1">
          <span className="font-mono text-[11px] text-[#6B7E85]">{t('Hari', 'Day')}</span>
          <span className="font-display text-2xl sm:text-3xl font-bold text-teal leading-none tracking-[-0.03em]">
            <FlipNumber value={currentDay} reduced={reduced} />
          </span>
        </div>
      </div>
    );
  }

  if (days < 0) {
    return (
      <div className="text-right flex-shrink-0">
        <span className="inline-block font-mono text-[10px] font-medium px-2.5 py-1 rounded-[4px] border border-[#0B4F5C]/15 bg-[#EAF4F4] text-[#6B7E85]">
          {t('Selesai', 'Completed')}
        </span>
      </div>
    );
  }

  return (
    <div className="text-right flex-shrink-0">
      <div className="flex items-baseline justify-end gap-1">
        <span className="font-display text-2xl sm:text-3xl font-bold text-teal leading-none tracking-[-0.03em]">
          <FlipNumber value={days} reduced={reduced} />
        </span>
        <span className="font-mono text-[10px] uppercase tracking-wider text-[#6B7E85]">{t('hari', 'days')}</span>
      </div>
    </div>
  );
}

// ── Kartu Perjalanan Berikutnya (seluruh kartu bisa diklik) ─────────────────
function NextTripCard({ trip, isDemo, now, reduced }) {
  const navigate = useNavigate();
  const { t, isEn, locale } = useLanguage();

  const startDate = trip.request?.startDate;
  const days = trip.request?.days;
  const countdown = daysUntil(startDate, now);

  const [visitedIds, setVisitedIds] = useState(() => loadVisitedStopIds(trip));
  const [locationActive, setLocationActive] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [position, setPosition] = useState(null);
  const [serverProgress, setServerProgress] = useState(null);
  const [showVisitedUndo, setShowVisitedUndo] = useState(false);

  const watchIdRef = useRef(null);
  const lastSentRef = useRef({ pos: null, at: 0 });
  const visitedIdsRef = useRef(visitedIds);
  visitedIdsRef.current = visitedIds;

  useEffect(() => {
    const syncVisited = () => {
      setVisitedIds(loadVisitedStopIds(trip));
      setServerProgress(null);
    };
    syncVisited();
    window.addEventListener('tripin:visited-stops-changed', syncVisited);
    return () => window.removeEventListener('tripin:visited-stops-changed', syncVisited);
  }, [trip]);

  const syncWithBackend = useCallback(
    async (nextVisited, nextPos) => {
      if (trip?.isDemo) {
        setServerProgress(null);
        return;
      }
      try {
        const res = await fetchTripProgress(trip, nextVisited, nextPos);
        if (res && Array.isArray(res.stops)) {
          setServerProgress(res);
        }
      } catch {
        setServerProgress(null);
      }
    },
    [trip]
  );

  const stopWatchingLocation = useCallback(() => {
    if (
      watchIdRef.current !== null &&
      typeof navigator !== 'undefined' &&
      navigator.geolocation
    ) {
      navigator.geolocation.clearWatch(watchIdRef.current);
    }
    watchIdRef.current = null;
    lastSentRef.current = { pos: null, at: 0 };
    setLocationActive(false);
    setPosition(null);
    setServerProgress(null);
  }, []);

  useEffect(() => () => stopWatchingLocation(), [stopWatchingLocation]);

  const handleToggleLocation = (e) => {
    e.stopPropagation();
    if (locationActive) {
      stopWatchingLocation();
      setLocationError('');
      return;
    }
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationError('GPS tidak tersedia di peramban ini — konfirmasi manual tetap aktif.');
      return;
    }
    setLocationError('');
    setLocationActive(true);
    watchIdRef.current = navigator.geolocation.watchPosition(
      (geo) => {
        const coords = {
          lat: geo.coords.latitude,
          lng: geo.coords.longitude,
        };
        const accuracyMeters = Number.isFinite(geo.coords.accuracy)
          ? geo.coords.accuracy
          : 999;
        const capturedAt = new Date(geo.timestamp || Date.now()).toISOString();
        const nextPos = { coordinates: coords, accuracyMeters, capturedAt };
        setPosition(nextPos);

        if (accuracyMeters > 100) {
          setLocationError('Akurasi GPS belum cukup (>100 m); rekomendasi terdekat menunggu sinyal akurat.');
        } else {
          setLocationError('');
        }

        const prev = lastSentRef.current;
        const moved = prev.pos ? haversineMeters(prev.pos.coordinates, coords) : null;
        const nowTick = Date.now();
        if (!prev.pos || (moved !== null && moved >= 15) || nowTick - prev.at >= 30000) {
          lastSentRef.current = { pos: nextPos, at: nowTick };
          syncWithBackend(visitedIdsRef.current, nextPos);
        }
      },
      (err) => {
        stopWatchingLocation();
        if (err?.code === 1) {
          setLocationError('Izin lokasi ditolak — rekomendasi terdekat belum aktif, konfirmasi manual tetap bisa dipakai.');
        } else {
          setLocationError('Lokasi belum dapat dibaca — konfirmasi manual tetap tersedia.');
        }
      },
      { enableHighAccuracy: true, maximumAge: 15000, timeout: 15000 }
    );
  };

  const handleMarkVisited = (e, stopId) => {
    e.stopPropagation();
    const updated = saveVisitedStopIds(trip, [...visitedIds, stopId]);
    setVisitedIds(updated);
    if (locationActive) {
      syncWithBackend(updated, position);
    } else {
      setServerProgress(null);
    }
  };

  const handleUnmarkVisited = (e, stopId) => {
    e.stopPropagation();
    const updated = saveVisitedStopIds(
      trip,
      visitedIds.filter((id) => id !== stopId)
    );
    setVisitedIds(updated);
    if (locationActive) {
      syncWithBackend(updated, position);
    } else {
      setServerProgress(null);
    }
  };

  const placeMap = useMemo(() => {
    const m = {};
    for (const p of trip.places || []) m[p.id] = p;
    return m;
  }, [trip.places]);

  const progress = useMemo(() => {
    const local = computeLocalProgress(trip, visitedIds, position, now.getTime());
    if (!serverProgress || !Array.isArray(serverProgress.stops)) {
      return local;
    }
    const localVisitedSet = new Set(visitedIds);
    const mergedStops = local.stops.map((ls) => {
      const sp = serverProgress.stops.find((x) => x.stopId === ls.stopId);
      if (localVisitedSet.has(ls.stopId)) {
        return { ...ls, status: 'visited' };
      }
      if (!sp) return ls;
      return {
        ...ls,
        status: sp.status,
        distanceMeters: sp.distanceMeters,
      };
    });
    const visitedCount = mergedStops.filter((s) => s.status === 'visited').length;
    return {
      ...local,
      locationFresh: serverProgress.locationFresh ?? local.locationFresh,
      visitedCount,
      remainingCount: mergedStops.length - visitedCount,
      stops: mergedStops,
    };
  }, [trip, visitedIds, position, now, serverProgress]);

  const stopEntries = useMemo(() => {
    const progressById = new Map(progress.stops.map((s) => [s.stopId, s]));
    const result = [];
    for (const day of trip.days || []) {
      for (const stop of day.stops || []) {
        const place = placeMap[stop.placeId];
        if (!place) continue;
        const prog = progressById.get(stop.id);
        const status = prog?.status || (visitedIds.includes(stop.id) ? 'visited' : 'not_visited');
        result.push({
          id: stop.id,
          placeId: stop.placeId,
          dayIndex: stop.dayIndex,
          arrivalAt: stop.arrivalAt,
          name: toTitleCase(place.name),
          city: place.city ? toTitleCase(place.city) : undefined,
          lat: place.coordinates?.lat,
          lng: place.coordinates?.lng,
          time: time(stop.arrivalAt),
          duration: `${stop.visitDurationMin} mnt`,
          status,
          distanceMeters: prog?.distanceMeters ?? null,
        });
      }
    }
    return result;
  }, [trip.days, placeMap, progress, visitedIds]);

  const remainingStops = useMemo(
    () => stopEntries.filter((item) => item.status !== 'visited'),
    [stopEntries]
  );

  const visitedStopsList = useMemo(
    () => stopEntries.filter((item) => item.status === 'visited'),
    [stopEntries]
  );

  const remainingActivities = useMemo(
    () =>
      remainingStops.map((item) => ({
        id: item.id,
        name: item.name,
        city: item.city,
        lat: item.lat,
        lng: item.lng,
        time: item.time,
        duration: item.duration,
      })),
    [remainingStops]
  );

  const nearbyStop = useMemo(
    () => remainingStops.find((item) => item.status === 'nearby') || null,
    [remainingStops]
  );

  const nextStop = useMemo(() => {
    if (nearbyStop) return nearbyStop;
    if (remainingStops.length === 0) return null;
    const nowMs = now.getTime();
    return (
      remainingStops.find((item) => item.arrivalAt && Date.parse(item.arrivalAt) > nowMs) ||
      remainingStops[0]
    );
  }, [nearbyStop, remainingStops, now]);

  const mapCenter = trip.request?.arrivalAnchor
    ? [trip.request.arrivalAnchor.lat, trip.request.arrivalAnchor.lng]
    : undefined;

  const destinationLabel =
    trip.request?.destinationName ||
    (trip.request?.destinationId === 'yogyakarta' ? 'Yogyakarta' : '') ||
    trip.places?.[0]?.city ||
    'Indonesia';

  const tripTitle =
    trip.title ||
    `${toTitleCase(destinationLabel)} · ${trip.request?.travelers?.adults ?? '?'} orang`;

  const openDetail = () => {
    navigate(`/itinerary/${trip.id}`, { state: { trip } });
  };

  const handleCardClick = (e) => {
    if (e.target.closest('.leaflet-control, .leaflet-popup')) return;
    openDetail();
  };

  return (
    <TiltCard
      onClick={handleCardClick}
      className="editorial-paper editorial-frame-asym flex flex-col h-full overflow-hidden cursor-pointer group"
      reduced={reduced}
    >
      {/* Map mini (menampilkan destinasi yang tersisa) */}
      <div className="flex-none relative border-b border-[#0B4F5C]/12">
        <MapView
          activities={remainingActivities}
          center={mapCenter}
          height="180px"
          animateRoute
          pulseNext
        />
      </div>

      {/* Info with overlapping floating chalk plate */}
      <div className="flex-1 px-3 sm:px-4 pb-3.5 sm:pb-4 flex flex-col justify-between gap-3">
        <div className="-mt-5 sm:-mt-6 relative z-10 bg-white border border-[#0B4F5C]/12 rounded-[6px] p-3 sm:p-4 shadow-[0_6px_20px_-10px_rgba(11,79,92,0.14)] space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <p className="font-mono text-[10px] tracking-[0.12em] uppercase text-[#6B7E85] font-medium">
                  {t('Perjalanan Berikutnya', 'Upcoming Trip')}
                </p>
                {isDemo && (
                  <span className="font-mono text-[10px] font-medium px-2 py-0.5 rounded-[4px] bg-amber-50 text-amber-700 border border-amber-200">
                    {t('Contoh', 'Sample')}
                  </span>
                )}
              </div>
              <h2 className="font-display font-bold tracking-[-0.025em] text-[#0A1A1C] text-base sm:text-lg leading-tight mt-1 group-hover:text-teal transition-colors">
                {tripTitle}
              </h2>
              <div className="flex items-center gap-3 text-xs text-[#6B7E85] mt-1.5 font-mono">
                <span className="flex items-center gap-1">
                  <MapPin size={12} strokeWidth={1.5} className="text-coral" />
                  {startDate ? formatDate(startDate, locale) : '—'}
                </span>
                <span>·</span>
                <span>{days ? `${days} ${t('hari', 'days')}` : '—'}</span>
              </div>
            </div>

            <HeroCountdown days={countdown} totalDays={days} reduced={reduced} />
          </div>

          {/* Kontrol Lokasi Realtime & Counter Progres */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#0B4F5C]/10">
            <div className="flex items-center gap-2 text-[11px] font-medium text-[#253238]">
              <span>
                {stopEntries.length > 0
                  ? remainingStops.length > 0
                    ? t(
                        `${remainingStops.length} tersisa dari ${stopEntries.length} destinasi`,
                        `${remainingStops.length} of ${stopEntries.length} stops remaining`,
                      )
                    : t(
                        `Semua ${stopEntries.length} destinasi selesai dikunjungi`,
                        `All ${stopEntries.length} stops visited`,
                      )
                  : t('Belum ada destinasi', 'No stops yet')}
              </span>
              {locationActive && progress.locationFresh && (
                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-mono text-[10px]">
                  {t('GPS aktif', 'GPS active')}
                </span>
              )}
            </div>

            {stopEntries.length > 0 && (
              <button
                type="button"
                onClick={handleToggleLocation}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[5px] text-[11px] font-semibold border transition-colors ${
                  locationActive
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
                    : 'bg-[#EAF4F4] text-[#0B4F5C] border-[#0B4F5C]/20 hover:bg-[#d8ecec]'
                }`}
              >
                <Navigation size={11} strokeWidth={1.75} />
                <span>
                  {locationActive
                    ? t('Matikan lokasi', 'Stop location')
                    : t('Aktifkan lokasi saat perjalanan', 'Enable trip location')}
                </span>
              </button>
            )}
          </div>

          {locationError && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-[4px] px-2.5 py-1.5 leading-snug">
              {locationError}
            </p>
          )}

          {/* Sorotan Terdekat (<= 150 m) */}
          {nearbyStop && (
            <div className="flex flex-wrap items-center justify-between gap-2 bg-emerald-50 border border-emerald-200 rounded-[5px] px-3 py-2">
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-emerald-900 truncate">
                  {t(`Kamu di sekitar ${nearbyStop.name}`, `You are near ${nearbyStop.name}`)}
                  {nearbyStop.distanceMeters != null ? ` (±${nearbyStop.distanceMeters} m)` : ''}
                </p>
                <p className="text-[10px] text-emerald-700">
                  {t('Konfirmasi jika kamu sudah tiba di lokasi ini.', 'Confirm when you arrive at this stop.')}
                </p>
              </div>
              <button
                type="button"
                onClick={(e) => handleMarkVisited(e, nearbyStop.id)}
                className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-[4px] bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold transition-colors"
              >
                <CheckCircle2 size={12} />
                <span>{t('Tandai sudah dikunjungi', 'Mark visited')}</span>
              </button>
            </div>
          )}

          {/* Destinasi Berikutnya (hanya jika belum nearby) */}
          {nextStop && !nearbyStop && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#253238] bg-[#EAF4F4] border border-[#0B4F5C]/10 rounded-[4px] px-3 py-2 editorial-body">
              <p className="min-w-0 truncate">
                <span className="font-semibold text-[#0A1A1C]">{t('Berikutnya:', 'Next stop:')}</span>{' '}
                {nextStop.name} · <span className="font-mono text-[11px]">{nextStop.time}</span>
                {nextStop.distanceMeters != null && (
                  <span className="font-mono text-[10.5px] text-teal"> · {nextStop.distanceMeters} m</span>
                )}
              </p>
              <button
                type="button"
                onClick={(e) => handleMarkVisited(e, nextStop.id)}
                className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-[4px] bg-[#0B4F5C] hover:bg-[#083B45] text-[#FFF9F0] text-[10.5px] font-semibold transition-colors"
              >
                <CheckCircle2 size={11} />
                <span>{t('Sudah sampai', 'Arrived')}</span>
              </button>
            </div>
          )}

          {/* Daftar Sisa Destinasi */}
          {remainingStops.length > 0 && (
            <div className="space-y-1 max-h-36 overflow-y-auto pr-0.5">
              {remainingStops.map((stop, idx) => (
                <div
                  key={stop.id}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[4px] bg-[#FFF9F0]/70 border border-[#0B4F5C]/8 text-[11px]"
                >
                  <div className="min-w-0 flex items-center gap-2">
                    <span className="w-4 h-4 rounded bg-[#F4A261]/25 text-[#0B3B45] font-mono text-[10px] font-bold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <span className="font-semibold text-[#0A1A1C] truncate">{stop.name}</span>
                    <span className="font-mono text-[10px] text-[#6B7E85] shrink-0">{stop.time}</span>
                    {stop.distanceMeters != null && (
                      <span className="font-mono text-[10px] text-teal shrink-0">
                        · {stop.distanceMeters < 1000 ? `${stop.distanceMeters} m` : `${(stop.distanceMeters / 1000).toFixed(1)} km`}
                      </span>
                    )}
                  </div>
                  {stop.id !== (nearbyStop || nextStop)?.id && (
                    <button
                      type="button"
                      onClick={(e) => handleMarkVisited(e, stop.id)}
                      className="shrink-0 text-[10.5px] font-semibold text-[#0B4F5C] hover:text-emerald-700 hover:underline px-1"
                    >
                      {t('Tandai', 'Mark')}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Daftar Sudah Dikunjungi + Batal Tandai */}
          {visitedStopsList.length > 0 && (
            <div className="pt-1 border-t border-[#0B4F5C]/10 space-y-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowVisitedUndo((v) => !v);
                }}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#6B7E85] hover:text-[#0B4F5C]"
              >
                <CheckCircle2 size={12} className="text-emerald-600" />
                <span>
                  {t(
                    `${visitedStopsList.length} destinasi sudah dikunjungi`,
                    `${visitedStopsList.length} stops visited`,
                  )}{' '}
                  · {showVisitedUndo ? t('Sembunyikan', 'Hide') : t('Lihat / batalkan', 'View / undo')}
                </span>
              </button>
              {showVisitedUndo && (
                <div className="flex flex-wrap gap-1.5">
                  {visitedStopsList.map((stop) => (
                    <button
                      key={stop.id}
                      type="button"
                      onClick={(e) => handleUnmarkVisited(e, stop.id)}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-gray-100 hover:bg-amber-50 text-[10.5px] text-charcoal border border-gray-200"
                    >
                      <span className="line-through text-[#6B7E85]">{stop.name}</span>
                      <RotateCcw size={10} className="text-[#0B4F5C]" />
                      <span className="font-semibold text-[#0B4F5C]">{t('Batal', 'Undo')}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <motion.button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            openDetail();
          }}
          whileHover={reduced ? {} : { scale: 1.005 }}
          whileTap={reduced ? {} : { scale: 0.99 }}
          className="w-full flex items-center justify-center gap-2 py-2.5 min-h-[42px] rounded-[6px] font-semibold text-xs sm:text-sm bg-[#0B4F5C] hover:bg-[#083B45] text-[#FFF9F0] mt-auto transition-colors"
        >
          {t('Buka itinerary', 'Open itinerary')}
          <ArrowRight size={15} strokeWidth={1.5} />
        </motion.button>
      </div>
    </TiltCard>
  );
}

// ── Baris angka dampak rapat & bermakna ───────────────────────────────────────
function ImpactRow({
  icon: Icon,
  label,
  value,
  formatValue,
  hint,
  isEstimate,
  color,
  inView,
  reduced,
}) {
  const { t, locale } = useLanguage();
  const numericTarget = typeof value === 'number' ? value : 0;
  const counted = useCountUp(
    numericTarget,
    inView && !reduced && typeof value === 'number'
  );

  const displayVal =
    value == null
      ? null
      : formatValue
      ? formatValue(counted)
      : typeof value === 'number'
      ? counted.toLocaleString(locale)
      : value;

  return (
    <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 flex flex-col gap-1 flex-1 justify-center">
      <p className="font-mono text-[10px] font-medium text-[#6B7E85] uppercase tracking-[0.12em] flex items-center gap-1.5">
        <Icon size={13} strokeWidth={1.5} className="text-teal flex-shrink-0" />
        <span>{label}</span>
        {isEstimate && (
          <span className="normal-case font-mono text-[9.5px] bg-amber-50 text-amber-700 px-1.5 py-0.5 rounded-[4px] border border-amber-200">
            {t('estimasi', 'estimate')}
          </span>
        )}
      </p>
      {displayVal != null ? (
        <>
          <p className={`font-display text-lg sm:text-2xl font-bold tracking-[-0.03em] ${color}`}>{displayVal}</p>
          <p className="text-[11px] text-[#6B7E85] leading-[1.5]">{hint}</p>
        </>
      ) : (
        <div>
          <p className="text-sm font-semibold text-[#6B7E85]">{t('Belum ada data', 'No data yet')}</p>
          <p className="text-[11px] text-[#6B7E85] mt-0.5 leading-[1.5]">
            {hint}
          </p>
        </div>
      )}
    </div>
  );
}

// ── Blok Dampak Perjalananmu (Bright White + Teal Card) ───────────────────────
function ImpactBlock({ impact, isDemo, reduced }) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, margin: '-60px' });
  const { t, isEn } = useLanguage();

  const rows = [
    {
      key: 'umkm',
      icon: Store,
      label: t('UMKM dikunjungi', 'Local businesses visited'),
      value: impact ? impact.umkmCount : null,
      hint: t('Dari tempat usaha lokal di itinerary-mu.', 'From local spots in your itinerary.'),
      color: 'text-teal',
    },
    {
      key: 'rupiah',
      icon: Banknote,
      label: t('Rupiah ke usaha lokal', 'Local spend estimate'),
      value: impact && impact.estimasiRupiah > 0 ? impact.estimasiRupiah : null,
      formatValue: (n) => formatApproxRupiah(n, isEn),
      hint: t('Perkiraan belanja di tiket, makan, dan aktivitas lokal.', 'Estimated spend across tickets, food, and local activities.'),
      isEstimate: true,
      color: 'text-emerald-700',
    },
    {
      key: 'daerah',
      icon: MapPin,
      label: t('Daerah dijelajahi', 'Regions explored'),
      value: impact && impact.daerahCount > 0 ? impact.daerahCount : null,
      hint: t('Jumlah kota atau kabupaten dalam itinerary-mu.', 'Cities or regencies covered across your trips.'),
      color: 'text-[#0A1A1C]',
    },
  ];

  return (
    <div
      ref={ref}
      className="editorial-paper rounded-[8px] bg-white text-[#253238] flex flex-col divide-y divide-[#0B4F5C]/10 overflow-hidden h-full"
    >
      <div className="px-3.5 sm:px-4 py-3 flex items-start justify-between gap-2 bg-[#EAF4F4]/65 border-b border-[#0B4F5C]/10">
        <div>
          <h2 className="font-display font-bold tracking-[-0.025em] text-[#0A1A1C] text-sm sm:text-base">
            {t('Dampak Perjalananmu', 'Your Travel Impact')}
          </h2>
          <p className="text-xs text-[#6B7E85] mt-0.5 leading-[1.5]">
            {t('Dihitung otomatis dari rencana perjalananmu.', 'Automatically calculated from your itineraries.')}
          </p>
        </div>
        {isDemo && (
          <span className="font-mono text-[10px] font-medium px-2 py-0.5 rounded-[4px] bg-amber-50 text-amber-700 border border-amber-200 flex-shrink-0">
            {t('Contoh', 'Sample')}
          </span>
        )}
      </div>

      {rows.map((row) => (
        <ImpactRow
          key={row.key}
          icon={row.icon}
          label={row.label}
          value={row.value}
          formatValue={row.formatValue}
          hint={row.hint}
          isEstimate={row.isEstimate}
          color={row.color}
          inView={inView}
          reduced={reduced}
        />
      ))}
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────────────────────────
function readTravelerName() {
  try {
    const saved = localStorage.getItem('tripin_user_settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.displayName?.trim()) return parsed.displayName.trim();
    }
  } catch {}
  return 'Sahabat TRIPIN';
}

export default function DashboardPage() {
  const [searchParams] = useSearchParams();
  const reduced = useReducedMotion();
  const { t, isEn } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [userTrips, setUserTrips] = useState([]);
  const [travelerName, setTravelerName] = useState(readTravelerName);
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const refresh = () => {
      try {
        setUserTrips(loadTrips());
      } catch {
        setUserTrips([]);
      }
      setTravelerName(readTravelerName());
      setNow(new Date());
      setLoading(false);
    };

    const t = setTimeout(refresh, 100);
    const clock = setInterval(() => setNow(new Date()), 30000);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };

    window.addEventListener('tripin:trips-changed', refresh);
    window.addEventListener('storage', refresh);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(t);
      clearInterval(clock);
      window.removeEventListener('tripin:trips-changed', refresh);
      window.removeEventListener('storage', refresh);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const forceEmpty = searchParams.get('empty') === '1';
  const isDemo = searchParams.get('demo') === '1' && !forceEmpty && userTrips.length === 0;
  const activeTrips = useMemo(
    () => (forceEmpty ? [] : isDemo ? buildDemoItineraries() : userTrips),
    [forceEmpty, isDemo, userTrips]
  );

  const upcomingTrip = useMemo(
    () => pickUpcomingTrip(activeTrips, now),
    [activeTrips, now]
  );
  const impact = useMemo(() => computeImpact(activeTrips), [activeTrips]);
  const greeting = getGreeting(now, isEn);
  const cv = cardVariants(reduced);

  if (loading) return <DashboardSkeleton />;

  return (
    <motion.div
      className="max-w-6xl mx-auto pb-5 space-y-4 sm:space-y-5"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Header */}
      <motion.header variants={cv} className="border-b border-[#0B4F5C]/12 pb-3 sm:pb-4">
        <h1 className="editorial-title text-xl sm:text-2xl lg:text-[1.65rem] font-bold text-[#0A1A1C]">
          Dashboard
        </h1>
        <p className="text-xs sm:text-sm editorial-body text-[#6B7E85] mt-1">
          {greeting}, {travelerName}!{' '}
          {t(
            'Siap melanjutkan petualanganmu hari ini?',
            'Ready to continue your adventure today?',
          )}
        </p>
      </motion.header>

      {/* Asymmetric Overlapping Editorial Main Grid (8 / 4) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
        <motion.div className="lg:col-span-8 flex flex-col" variants={cv}>
          {upcomingTrip ? (
            <NextTripCard trip={upcomingTrip} isDemo={isDemo} now={now} reduced={reduced} />
          ) : (
            <AnimatedEmptyState reduced={reduced} />
          )}
        </motion.div>

        <motion.div className="lg:col-span-4 flex flex-col" variants={cv}>
          <ImpactBlock impact={impact} isDemo={isDemo} reduced={reduced} />
        </motion.div>
      </div>
    </motion.div>
  );
}
