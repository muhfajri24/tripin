import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { SplitText } from 'gsap/dist/SplitText';
import DrawSVGPlugin from 'gsap/dist/DrawSVGPlugin';
import ScrollTrigger from 'gsap/dist/ScrollTrigger';
import ScrollToPlugin from 'gsap/dist/ScrollToPlugin';
import TextPlugin from 'gsap/dist/TextPlugin';
import Flip from 'gsap/dist/Flip';
import {
  ArrowRight,
  Search,
  Sparkles,
  Clock,
  MapPin,
  ChevronDown,
  CheckCircle2,
} from 'lucide-react';
import logoFull from '../assets/logo-full.png';
import { mockLocalBusinesses, mockDestinations } from '../data/mockData';
import { useLanguage } from '../services/i18n';

// Register GSAP plugins once at module initialization (guard ScrollTrigger in JSDOM without matchMedia)
if (typeof window === 'undefined' || typeof window.matchMedia === 'function') {
  gsap.registerPlugin(useGSAP, SplitText, DrawSVGPlugin, ScrollTrigger, ScrollToPlugin, TextPlugin, Flip);
} else {
  gsap.registerPlugin(useGSAP, SplitText, DrawSVGPlugin, ScrollToPlugin, TextPlugin, Flip);
}

const mapPins = [
  { name: 'Sabang', x: 50, y: 45, labelDx: 8, labelDy: -10, align: 'start' },
  { name: 'Padang', x: 128, y: 163, labelDx: -10, labelDy: 4, align: 'end' },
  { name: 'Bandung', x: 240, y: 266, labelDx: -8, labelDy: 18, align: 'end' },
  { name: 'Yogyakarta', x: 282, y: 281, labelDx: 0, labelDy: 22, align: 'middle' },
  { name: 'Bali', x: 357, y: 296, labelDx: 8, labelDy: 20, align: 'start' },
  { name: 'Makassar', x: 422, y: 235, labelDx: -10, labelDy: -8, align: 'end' },
  { name: 'Raja Ampat', x: 593, y: 156, labelDx: 0, labelDy: -14, align: 'middle' },
  { name: 'Merauke', x: 745, y: 293, labelDx: -6, labelDy: 20, align: 'end' },
];

const routePathD =
  'M 50 45 Q 75 118 128 163 Q 170 232 240 266 Q 262 278 282 281 Q 322 296 357 296 Q 395 274 422 235 Q 508 168 593 156 Q 685 205 745 293';

const caraKerjaPrompt =
  'Saya mau liburan ke Yogyakarta 2 hari, pagi kulineran, siang wisata alam, sore budaya, budget Rp1 juta';

const miniStops = [
  { id: 1, name: 'Gudeg Yu Djum', time: '08:00 · Pagi · Kuliner', estimate: 'Estimasi Rp150.000', x: 112, y: 118, labelDx: -10, labelDy: -12, align: 'end' },
  { id: 2, name: 'Hutan Pinus & Breksi', time: '12:30 · Siang · Wisata Alam', estimate: 'Estimasi Rp350.000', x: 252, y: 78, labelDx: -8, labelDy: -12, align: 'end' },
  { id: 3, name: 'Keraton & Sentra Batik', time: '16:00 · Sore · Budaya', estimate: 'Estimasi Rp450.000', x: 170, y: 222, labelDx: 12, labelDy: 16, align: 'start' },
];

const miniRouteSegments = [
  'M 112 118 Q 186 64 252 78',
  'M 252 78 Q 246 172 170 222',
];

const miniRoutePathD = miniRouteSegments.join(' ');

// Contoh data hardcoded untuk section Mode Optimasi (5 tempat di Yogyakarta)
const modeSamplePlaces = {
  beringharjo: { id: 'beringharjo', name: 'Pasar Beringharjo' },
  keraton: { id: 'keraton', name: 'Keraton Yogyakarta' },
  'taman-sari': { id: 'taman-sari', name: 'Taman Sari' },
  prambanan: { id: 'prambanan', name: 'Candi Prambanan' },
  'pinus-pengger': { id: 'pinus-pengger', name: 'Hutan Pinus Pengger' },
};

const optimizationModes = [
  {
    id: 'budget',
    label: 'Budget Friendly',
    description: 'Prioritaskan destinasi hemat biaya dengan kuliner lokal autentik yang ramah kantong.',
    order: ['beringharjo', 'keraton', 'taman-sari', 'pinus-pengger', 'prambanan'],
    cost: 350000,
    hours: 7,
    places: 5,
  },
  {
    id: 'time',
    label: 'Time Efficient',
    description: 'Susun urutan rute terdekat agar waktu tempuh antar tempat paling singkat.',
    order: ['keraton', 'taman-sari', 'beringharjo', 'prambanan', 'pinus-pengger'],
    cost: 480000,
    hours: 5,
    places: 5,
  },
  {
    id: 'explore',
    label: 'Explore More',
    description: 'Maksimalkan variasi pengalaman dari warisan budaya, wisata alam, hingga pasar lokal.',
    order: ['prambanan', 'pinus-pengger', 'keraton', 'taman-sari', 'beringharjo'],
    cost: 620000,
    hours: 10,
    places: 5,
  },
];

const exploreHdImages = {
  'dest-sum-1': '/images/explore/sumatra-1-toba.jpg',
  'lb-sum-1': '/images/explore/sumatra-2-ulos.jpg',
  'lb-sum-2': '/images/explore/sumatra-3-rendang.jpg',
  'dest-sum-2': '/images/explore/sumatra-4-ngarai.jpg',
  'ex-sum-5': '/images/explore/sumatra-5-belitung.jpg',
  'ex-sum-6': '/images/hero/hero-ampera.jpg',
  'dest-jaw-1': '/images/explore/jawa-1-bromo.jpg',
  'lb-jaw-2': '/images/explore/jawa-2-gudeg.jpg',
  'lb-jaw-1': '/images/explore/jawa-3-angklung.jpg',
  'dest-jaw-2': '/images/explore/jawa-4-prambanan.jpg',
  'ex-jaw-5': '/images/explore/jawa-5-ijen.jpg',
  'ex-jaw-6': '/images/hero/hero-malioboro.jpg',
  'dest-ntt-1': '/images/explore/balinusra-1-padar.jpg',
  'lb-bali-2': '/images/explore/balinusra-2-celuk.jpg',
  'lb-bali-1': '/images/explore/balinusra-3-nasiayam.jpg',
  'dest-bali-1': '/images/explore/balinusra-4-uluwatu.jpg',
  'lb-ntb-2': '/images/explore/balinusra-5-sade.jpg',
  'dest-bali-2': '/images/hero/hero-bali.jpg',
  'dest-kal-1': '/images/explore/kalimantan-1-tanjungputing.jpg',
  'lb-kal-1': '/images/explore/kalimantan-2-sotobanjar.jpg',
  'ex-kal-3': '/images/explore/kalimantan-3-derawan.jpg',
  'ex-kal-4': '/images/explore/kalimantan-4-terapung.jpg',
  'ex-kal-5': '/images/explore/kalimantan-5-dayak.jpg',
  'ex-kal-6': 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=800&q=80',
  'dest-sul-1': '/images/explore/sulawesi-1-ketekesu.jpg',
  'lb-sul-1': '/images/explore/sulawesi-2-kopitoraja.jpg',
  'lb-sul-2': '/images/explore/sulawesi-3-pinisi.jpg',
  'ex-sul-4': '/images/explore/sulawesi-4-bunaken.jpg',
  'ex-sul-5': '/images/explore/sulawesi-5-wakatobi.jpg',
  'ex-sul-6': 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&q=80',
  'dest-pap-2': '/images/explore/malukupapua-1-piaynemo.jpg',
  'lb-mal-1': '/images/explore/malukupapua-2-pala.jpg',
  'lb-pap-2': '/images/explore/malukupapua-3-noken.jpg',
  'dest-mal-1': '/images/explore/malukupapua-4-belgica.jpg',
  'ex-mp-5': '/images/explore/malukupapua-5-baliem.jpg',
  'ex-mp-6': '/images/hero/hero-bandaneira.jpg',
};

const fallbackHeroByRegion = {
  sumatra: '/images/hero/hero-ampera.jpg',
  jawa: '/images/hero/hero-bromo.jpg',
  'bali-nusra': '/images/hero/hero-bali.jpg',
  kalimantan: '/images/hero/hero-ampera.jpg',
  sulawesi: '/images/hero/hero-bandaneira.jpg',
  'maluku-papua': '/images/hero/hero-rajaampat.jpg',
};

const exploreExtraPlaces = [
  {
    id: 'ex-sum-5',
    name: 'Pantai Tanjung Tinggi Belitung',
    region: 'sumatra',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-jaw-5',
    name: 'Kawah Ijen Banyuwangi',
    region: 'jawa',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-kal-3',
    name: 'Kepulauan Derawan & Maratua',
    region: 'kalimantan',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-kal-4',
    name: 'Pasar Terapung Lok Baintan',
    region: 'kalimantan',
    isUMKM: false,
    isHiddenGem: false,
    isExample: true,
  },
  {
    id: 'ex-kal-5',
    name: 'Desa Budaya Rumah Lamin Dayak',
    region: 'kalimantan',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-sul-4',
    name: 'Taman Nasional Laut Bunaken',
    region: 'sulawesi',
    isUMKM: false,
    isHiddenGem: false,
    isExample: true,
  },
  {
    id: 'ex-sul-5',
    name: 'Kepulauan Wakatobi',
    region: 'sulawesi',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-mp-5',
    name: 'Lembah Baliem Wamena Papua',
    region: 'maluku-papua',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-sum-6',
    name: 'Jembatan Ampera & Sungai Musi Palembang',
    region: 'sumatra',
    isUMKM: false,
    isHiddenGem: false,
    isExample: true,
  },
  {
    id: 'ex-jaw-6',
    name: 'Kawasan Heritage Malioboro Yogyakarta',
    region: 'jawa',
    isUMKM: false,
    isHiddenGem: false,
    isExample: true,
  },
  {
    id: 'ex-kal-6',
    name: 'Hutan Hujan Betung Kerihun Kalimantan',
    region: 'kalimantan',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-sul-6',
    name: 'Kepulauan Togean Sulawesi Tengah',
    region: 'sulawesi',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
  {
    id: 'ex-mp-6',
    name: 'Teluk & Gunung Api Banda Neira',
    region: 'maluku-papua',
    isUMKM: false,
    isHiddenGem: true,
    isExample: true,
  },
];

const exploreCatalogMap = new Map([
  ...mockDestinations.map((d) => [
    d.id,
    {
      id: d.id,
      name: d.name,
      region: d.region,
      image: exploreHdImages[d.id] || fallbackHeroByRegion[d.region],
      fallbackImage: fallbackHeroByRegion[d.region] || '/images/hero/hero-bromo.jpg',
      isExample: true,
    },
  ]),
  ...mockLocalBusinesses.map((b) => [
    b.id,
    {
      id: b.id,
      name: b.name,
      region: b.region,
      image: exploreHdImages[b.id] || fallbackHeroByRegion[b.region],
      fallbackImage: fallbackHeroByRegion[b.region] || '/images/hero/hero-malioboro.jpg',
      isExample: true,
    },
  ]),
  ...exploreExtraPlaces.map((ex) => [
    ex.id,
    {
      ...ex,
      image: exploreHdImages[ex.id] || fallbackHeroByRegion[ex.region],
      fallbackImage: fallbackHeroByRegion[ex.region] || '/images/hero/hero-bromo.jpg',
    },
  ]),
]);

const exploreIslandDefs = [
  {
    id: 'sumatra',
    name: 'Sumatra',
    centroid: { x: 138, y: 155 },
    placeIds: ['dest-sum-1', 'lb-sum-1', 'lb-sum-2', 'dest-sum-2', 'ex-sum-5', 'ex-sum-6'],
    shapes: (
      <>
        <circle cx="50" cy="45" r="4" />
        <path d="M 57 54 L 82 70 L 116 105 L 154 146 L 190 198 L 207 240 L 198 248 L 176 228 L 146 192 L 122 162 L 98 124 L 72 86 L 54 62 Z" />
        <ellipse cx="218" cy="204" rx="7" ry="10" transform="rotate(-20 218 204)" />
        <circle cx="238" cy="212" r="5" />
        <circle cx="182" cy="128" r="4" />
        <circle cx="192" cy="134" r="3" />
      </>
    ),
  },
  {
    id: 'jawa',
    name: 'Jawa',
    centroid: { x: 280, y: 274 },
    placeIds: ['dest-jaw-1', 'lb-jaw-2', 'lb-jaw-1', 'dest-jaw-2', 'ex-jaw-5', 'ex-jaw-6'],
    shapes: (
      <>
        <path d="M 213 260 L 245 256 L 285 264 L 320 272 L 341 284 L 336 293 L 302 288 L 274 285 L 240 276 L 214 268 Z" />
        <ellipse cx="322" cy="264" rx="11" ry="3.5" />
      </>
    ),
  },
  {
    id: 'bali-nusra',
    name: 'Bali & Nusa Tenggara',
    centroid: { x: 432, y: 300 },
    placeIds: ['dest-ntt-1', 'lb-bali-2', 'lb-bali-1', 'dest-bali-1', 'lb-ntb-2', 'dest-bali-2'],
    shapes: (
      <>
        <ellipse cx="357" cy="294" rx="10" ry="4.5" />
        <ellipse cx="378" cy="294" rx="8" ry="4" />
        <path d="M 392 291 L 417 293 L 415 300 L 390 298 Z" />
        <path d="M 426 292 L 468 294 L 465 301 L 424 299 Z" />
        <ellipse cx="426" cy="315" rx="12" ry="5" transform="rotate(8 426 315)" />
        <path d="M 476 318 L 514 302 L 518 310 L 480 325 Z" />
      </>
    ),
  },
  {
    id: 'kalimantan',
    name: 'Kalimantan',
    centroid: { x: 326, y: 148 },
    placeIds: ['dest-kal-1', 'lb-kal-1', 'ex-kal-3', 'ex-kal-4', 'ex-kal-5', 'ex-kal-6'],
    shapes: (
      <path d="M 265 152 L 286 122 L 322 110 L 356 80 L 378 94 L 370 126 L 385 150 L 366 176 L 342 208 L 310 212 L 278 198 L 263 174 Z" />
    ),
  },
  {
    id: 'sulawesi',
    name: 'Sulawesi',
    centroid: { x: 452, y: 176 },
    placeIds: ['dest-sul-1', 'lb-sul-1', 'lb-sul-2', 'ex-sul-4', 'ex-sul-5', 'ex-sul-6'],
    shapes: (
      <path d="M 426 144 L 464 128 L 502 122 L 504 131 L 468 139 L 444 155 L 456 168 L 488 164 L 486 174 L 452 180 L 456 202 L 478 232 L 466 236 L 444 208 L 434 214 L 424 240 L 414 236 L 418 202 L 416 174 Z" />
    ),
  },
  {
    id: 'maluku-papua',
    name: 'Maluku & Papua',
    centroid: { x: 648, y: 202 },
    placeIds: ['dest-pap-2', 'lb-mal-1', 'lb-pap-2', 'dest-mal-1', 'ex-mp-5', 'ex-mp-6'],
    shapes: (
      <>
        <path d="M 532 128 L 548 124 L 544 142 L 558 148 L 542 162 L 534 150 Z" />
        <ellipse cx="520" cy="193" rx="9" ry="5.5" />
        <path d="M 538 188 L 575 192 L 573 200 L 537 196 Z" />
        <circle cx="591" cy="156" r="4.5" />
        <circle cx="598" cy="162" r="3" />
        <path d="M 604 152 L 634 156 L 648 178 L 686 170 L 730 176 L 756 185 L 756 298 L 742 302 L 710 284 L 674 254 L 646 222 L 626 196 L 642 180 L 618 182 Z" />
      </>
    ),
  },
];

const exploreRegions = exploreIslandDefs.map((island) => {
  const places = island.placeIds.map((id) => exploreCatalogMap.get(id)).filter(Boolean);

  return {
    ...island,
    places: places.slice(0, 6),
    sampleCount: island.placeIds.length,
  };
});

export default function LandingPage() {
  const navigate = useNavigate();
  const { isEn: readLandingEn } = useLanguage();

  const heroScopeRef = useRef(null);
  const headlineRef = useRef(null);
  const mapParallaxRef = useRef(null);
  const routeMaskRef = useRef(null);
  const scrollInviteRef = useRef(null);

  const caraKerjaScopeRef = useRef(null);
  const caraKerjaPinRef = useRef(null);
  const caraKerjaTlRef = useRef(null);
  const demoTypedRef = useRef(null);
  const aiStatusRef = useRef(null);
  const timelineLineRef = useRef(null);
  const miniRouteSegMaskRefs = useRef([]);

  const modeScopeRef = useRef(null);
  const modeTabIndicatorRef = useRef(null);
  const modeDescRef = useRef(null);
  const modeCostRef = useRef(null);
  const modeHoursRef = useRef(null);
  const modePlacesRef = useRef(null);
  const flipStateRef = useRef(null);
  const modeFlipTlRef = useRef(null);
  const modeCounterTweenRef = useRef(null);
  const modeLiveStatsRef = useRef({ cost: 0, hours: 0, places: 0 });
  const modeAnimateFnRef = useRef(null);

  const jelajahiScopeRef = useRef(null);
  const exploreMapViewportRef = useRef(null);
  const exploreTooltipRef = useRef(null);
  const hoveredIslandRef = useRef(null);
  const ctaScopeRef = useRef(null);
  const magneticBtnRef = useRef(null);

  const [selectedIsland, setSelectedIsland] = useState('jawa');
  const [hoveredIsland, setHoveredIsland] = useState(null);
  const [activeMode, setActiveMode] = useState('budget');

  // GSAP Hero Animations with useGSAP scope & matchMedia for reduced-motion + desktop parallax
  useGSAP(
    () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(
        {
          noMotionPref: '(prefers-reduced-motion: no-preference)',
          finePointer: '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { finePointer, reduceMotion } = context.conditions;
          const scopeEl = heroScopeRef.current;

          if (reduceMotion) {
            gsap.set(['.hero-pin', '.hero-pin-label'], { opacity: 1, scale: 1 });
            if (routeMaskRef.current) {
              gsap.set(routeMaskRef.current, { drawSVG: '100%' });
            }
            if (scrollInviteRef.current) {
              gsap.set(scrollInviteRef.current, { opacity: 1, y: 0, scale: 1 });
            }
            return;
          }

          const tl = gsap.timeline();

          // 1. Word-by-word SplitText reveal on Hero Headline
          let split = null;
          if (headlineRef.current) {
            split = SplitText.create(headlineRef.current, {
              type: 'words',
              mask: 'words',
            });
            tl.from(
              split.words,
              {
                yPercent: 100,
                opacity: 0,
                stagger: 0.06,
                duration: 0.7,
                ease: 'power3.out',
              },
              0
            );
          }

          // Interactive scroll invitation button appears right after Hero Headline SplitText finishes
          if (scrollInviteRef.current) {
            tl.fromTo(
              scrollInviteRef.current,
              { opacity: 0, y: 16, scale: 0.94 },
              { opacity: 1, y: 0, scale: 1, duration: 0.55, ease: 'power3.out' },
              0.92
            );
            gsap.to('.hero-scroll-chevron', {
              y: 5,
              repeat: -1,
              yoyo: true,
              duration: 0.75,
              ease: 'power1.inOut',
              delay: 1.45,
            });
            gsap.to('.hero-scroll-ring', {
              scale: 1.4,
              opacity: 0,
              repeat: -1,
              duration: 1.5,
              ease: 'power2.out',
              delay: 1.45,
            });
          }

          // 2. Curved dashed route drawing (DrawSVG on mask) & pins appearing sequentially on ALL viewports
          if (routeMaskRef.current) {
            tl.fromTo(
              routeMaskRef.current,
              { drawSVG: '0%' },
              { drawSVG: '100%', duration: 2.1, ease: 'power2.inOut' },
              0.25
            );
          }

          tl.fromTo(
            '.hero-pin',
            { scale: 0, opacity: 0, transformOrigin: 'center center' },
            {
              scale: 1,
              opacity: 1,
              duration: 0.45,
              stagger: 0.24,
              ease: 'back.out(1.7)',
            },
            0.2
          );

          tl.fromTo(
            '.hero-pin-label',
            { opacity: 0, y: 6 },
            {
              opacity: 1,
              y: 0,
              duration: 0.35,
              stagger: 0.24,
              ease: 'power2.out',
            },
            0.35
          );

          // Gentle ambient pulse on map pins across all devices (mobile, tablet, laptop)
          gsap.to('.hero-pin-glow', {
            scale: 1.55,
            opacity: 0.08,
            transformOrigin: 'center center',
            stagger: { each: 0.22, repeat: -1, yoyo: true },
            duration: 1.4,
            ease: 'sine.inOut',
            delay: 2.2,
          });

          // 3. Pointer parallax on map: cursor tracking on fine pointers + subtle breathing drift on touch viewports
          let handlePointerMove = null;
          let handlePointerLeave = null;

          if (scopeEl && mapParallaxRef.current) {
            if (finePointer) {
              const xTo = gsap.quickTo(mapParallaxRef.current, 'x', {
                duration: 0.6,
                ease: 'power3.out',
              });
              const yTo = gsap.quickTo(mapParallaxRef.current, 'y', {
                duration: 0.6,
                ease: 'power3.out',
              });

              handlePointerMove = (e) => {
                const rect = scopeEl.getBoundingClientRect();
                const normX = (e.clientX - rect.left) / rect.width - 0.5;
                const normY = (e.clientY - rect.top) / rect.height - 0.5;
                xTo(normX * 20);
                yTo(normY * 12);
              };

              handlePointerLeave = () => {
                xTo(0);
                yTo(0);
              };

              scopeEl.addEventListener('pointermove', handlePointerMove, { passive: true });
              scopeEl.addEventListener('pointerleave', handlePointerLeave);
            } else {
              gsap.to(mapParallaxRef.current, {
                y: -4,
                repeat: -1,
                yoyo: true,
                duration: 2.8,
                ease: 'sine.inOut',
              });
            }
          }

          return () => {
            if (split) split.revert();
            if (scopeEl && handlePointerMove) {
              scopeEl.removeEventListener('pointermove', handlePointerMove);
            }
            if (scopeEl && handlePointerLeave) {
              scopeEl.removeEventListener('pointerleave', handlePointerLeave);
            }
          };
        }
      );

      return () => mm.revert();
    },
    { scope: heroScopeRef }
  );

  // GSAP "Cara Kerja" Section: Unified Interactive Timeline across phone, tablet, and laptop
  useGSAP(
    () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return;
      }

      const mm = gsap.matchMedia();
      let observer = null;

      mm.add(
        {
          noMotionPref: '(prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduceMotion } = context.conditions;

          if (reduceMotion) {
            if (demoTypedRef.current) demoTypedRef.current.textContent = caraKerjaPrompt;
            gsap.set(['.ck-mini-pin', '.ck-mini-label', '.ck-timeline-card', '.ck-total-est', '.ck-ai-done'], {
              opacity: 1,
              scale: 1,
              y: 0,
            });
            gsap.set('.ck-ai-loading', { opacity: 0 });
            if (timelineLineRef.current) gsap.set(timelineLineRef.current, { scaleY: 1, opacity: 1 });
            gsap.set('.ck-route-mask-seg', { drawSVG: '100%', opacity: 1 });
            return;
          }

          // Pulsing AI dots & blinking typing caret purely via GSAP transform + opacity
          gsap.to('.ck-ai-dot', {
            opacity: 0.25,
            scale: 0.7,
            stagger: { each: 0.16, repeat: -1, yoyo: true },
            duration: 0.45,
            ease: 'power1.inOut',
          });

          gsap.to('.ck-caret', {
            opacity: 0,
            repeat: -1,
            yoyo: true,
            duration: 0.5,
            ease: 'power1.inOut',
          });

          if (caraKerjaPinRef.current) {
            if (demoTypedRef.current) demoTypedRef.current.textContent = '';
            gsap.set('.ck-stage-pill-1', { opacity: 1, scale: 1 });
            gsap.set(['.ck-stage-pill-2', '.ck-stage-pill-3'], { opacity: 0.4, scale: 0.96 });
            gsap.set('.ck-ai-loading', { opacity: 0, y: 10, scale: 0.96 });
            gsap.set('.ck-ai-done', { opacity: 0, y: 8, scale: 0.96 });
            gsap.set('.ck-mini-pin', { opacity: 0, scale: 0, transformOrigin: 'center center' });
            gsap.set('.ck-mini-label', { opacity: 0, y: 6 });
            gsap.set(timelineLineRef.current, { scaleY: 0, opacity: 0.3, transformOrigin: 'top center' });
            gsap.set('.ck-timeline-card', { opacity: 0, y: 20, scale: 0.97 });
            gsap.set('.ck-total-est', { opacity: 0, y: 12 });
            gsap.set('.ck-route-mask-seg', { drawSVG: '0%', opacity: 0 });

            // Play once when scrolled into view across ALL viewports
            const tl = gsap.timeline({ paused: true });
            caraKerjaTlRef.current = tl;

            const startCaraKerjaTl = () => {
              if (tl.progress() === 0 && !tl.isActive()) {
                tl.play();
              }
            };

            ScrollTrigger.create({
              trigger: caraKerjaPinRef.current,
              start: 'top 92%',
              once: true,
              onEnter: startCaraKerjaTl,
              onEnterBack: startCaraKerjaTl,
            });

            if (typeof IntersectionObserver !== 'undefined') {
              observer = new IntersectionObserver(
                (entries) => {
                  if (entries.some((entry) => entry.isIntersecting)) {
                    startCaraKerjaTl();
                    if (observer) {
                      observer.disconnect();
                      observer = null;
                    }
                  }
                },
                { threshold: 0.05 }
              );
              observer.observe(caraKerjaPinRef.current);
            }

            if (typeof window !== 'undefined' && caraKerjaPinRef.current.getBoundingClientRect) {
              const rect = caraKerjaPinRef.current.getBoundingClientRect();
              if (rect.top < window.innerHeight * 0.95 && rect.bottom > 0) {
                startCaraKerjaTl();
              }
            }

            // Stage 1: Auto-type prompt in input (3.4s)
            tl.to(
              demoTypedRef.current,
              {
                text: { value: caraKerjaPrompt },
                ease: 'none',
                duration: 3.4,
              },
              0
            );

            // Stage 2: "AI sedang menyusun" + 3 pulsing dots enter before generating routes
            tl.to('.ck-stage-pill-1', { opacity: 0.45, scale: 0.96, duration: 0.3 }, 3.65)
              .to('.ck-stage-pill-2', { opacity: 1, scale: 1, duration: 0.3 }, 3.65)
              .to('.ck-ai-loading', { opacity: 1, y: 0, scale: 1, duration: 0.45, ease: 'power2.out' }, 3.75);

            // Alternating per-route reveal: list card first, clear beat, then map route + pin + label
            const lineScaleStops = [0.28, 0.64, 1];
            const routeStartTimes = [4.2, 5.85, 8.1];
            miniStops.forEach((stop, idx) => {
              const stepStart = routeStartTimes[idx];
              const mapTurnStart = stepStart + 0.8;
              const pinStart = idx === 0 ? mapTurnStart : mapTurnStart + 0.65;

              tl.to(
                timelineLineRef.current,
                {
                  scaleY: lineScaleStops[idx],
                  opacity: 1,
                  duration: 0.45,
                  ease: 'power2.out',
                },
                stepStart
              ).to(
                `.ck-timeline-card-${idx}`,
                {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  duration: 0.5,
                  ease: 'power3.out',
                },
                stepStart + 0.05
              );

              if (idx > 0) {
                const segMask = miniRouteSegMaskRefs.current[idx - 1];
                if (segMask) {
                  tl.set(segMask, { opacity: 1 }, mapTurnStart).to(
                    segMask,
                    {
                      drawSVG: '100%',
                      duration: 0.8,
                      ease: 'power2.inOut',
                    },
                    mapTurnStart
                  );
                }
              }

              tl.to(
                `.ck-mini-pin-${idx}`,
                {
                  opacity: 1,
                  scale: 1,
                  duration: 0.45,
                  ease: 'back.out(1.7)',
                },
                pinStart
              ).to(
                `.ck-mini-label-${idx}`,
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.35,
                  ease: 'power2.out',
                },
                pinStart + 0.1
              );
            });

            // Stage 3 Completion: switch pill + swap "AI sedang menyusun" to "Rute siap dijalankan"
            tl.to('.ck-stage-pill-2', { opacity: 0.45, scale: 0.96, duration: 0.3 }, 10.25)
              .to('.ck-stage-pill-3', { opacity: 1, scale: 1, duration: 0.3 }, 10.25)
              .to(
                '.ck-ai-loading',
                {
                  opacity: 0,
                  y: -6,
                  scale: 0.96,
                  duration: 0.35,
                  ease: 'power2.in',
                },
                10.25
              )
              .to(
                '.ck-ai-done',
                {
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  duration: 0.5,
                  ease: 'back.out(1.6)',
                },
                10.4
              )
              .to(
                '.ck-total-est',
                {
                  opacity: 1,
                  y: 0,
                  duration: 0.5,
                  ease: 'power2.out',
                },
                10.4
              );
          }

          return () => {
            if (observer) {
              observer.disconnect();
              observer = null;
            }
          };
        }
      );

      // Refresh ScrollTrigger once images, fonts, or viewport dimensions change
      const lenis = window.__lenis;
      const onLenisScroll = () => ScrollTrigger.update();
      if (lenis && typeof lenis.on === 'function') {
        lenis.on('scroll', onLenisScroll);
      }

      const handleRefresh = () => {
        ScrollTrigger.refresh();
      };

      let resizeTimer = null;
      const handleResize = () => {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(handleRefresh, 150);
      };

      const imgs = Array.from(document.querySelectorAll('img'));
      const pendingImgs = imgs.filter((img) => !img.complete);
      pendingImgs.forEach((img) => {
        img.addEventListener('load', handleRefresh);
        img.addEventListener('error', handleRefresh);
      });

      window.addEventListener('load', handleRefresh);
      window.addEventListener('resize', handleResize);
      window.addEventListener('orientationchange', handleResize);
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(handleRefresh).catch(() => { });
      }
      const rafId = requestAnimationFrame(handleRefresh);

      return () => {
        cancelAnimationFrame(rafId);
        if (resizeTimer) clearTimeout(resizeTimer);
        window.removeEventListener('load', handleRefresh);
        window.removeEventListener('resize', handleResize);
        window.removeEventListener('orientationchange', handleResize);
        pendingImgs.forEach((img) => {
          img.removeEventListener('load', handleRefresh);
          img.removeEventListener('error', handleRefresh);
        });
        if (lenis && typeof lenis.off === 'function') {
          lenis.off('scroll', onLenisScroll);
        }
        if (observer) {
          observer.disconnect();
          observer = null;
        }
        caraKerjaTlRef.current = null;
        mm.revert();
      };
    },
    { scope: caraKerjaScopeRef }
  );

  // GSAP "Mode Optimasi" Section: Mount matchMedia + scroll count-up (reverted only on unmount)
  useGSAP(
    () => {
      const formatCost = (val) => `Rp${Math.round(val).toLocaleString('id-ID')}`;
      const formatHours = (val) => `${Math.round(val)} jam`;
      const formatPlaces = (val) => `${Math.round(val)} tempat`;

      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return;
      }

      const mm = gsap.matchMedia();
      let modeObserver = null;

      mm.add(
        {
          noMotionPref: '(prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduceMotion } = context.conditions;
          const initialMode = optimizationModes[0];

          const applyImmediateStats = (modeObj) => {
            modeLiveStatsRef.current = {
              cost: modeObj.cost,
              hours: modeObj.hours,
              places: modeObj.places,
            };
            if (modeCostRef.current) modeCostRef.current.textContent = formatCost(modeObj.cost);
            if (modeHoursRef.current) modeHoursRef.current.textContent = formatHours(modeObj.hours);
            if (modePlacesRef.current) modePlacesRef.current.textContent = formatPlaces(modeObj.places);
          };

          if (reduceMotion) {
            if (modeTabIndicatorRef.current) gsap.set(modeTabIndicatorRef.current, { xPercent: 0 });
            applyImmediateStats(initialMode);
            modeAnimateFnRef.current = ({ modeIdx, currentMode }) => {
              if (modeTabIndicatorRef.current) {
                gsap.set(modeTabIndicatorRef.current, { xPercent: modeIdx * 100 });
              }
              applyImmediateStats(currentMode);
            };
            return;
          }

          const initProxy = { cost: 0, hours: 0, places: 1 };
          const renderInitStats = () => {
            modeLiveStatsRef.current = { ...initProxy };
            if (modeCostRef.current) modeCostRef.current.textContent = formatCost(initProxy.cost);
            if (modeHoursRef.current) modeHoursRef.current.textContent = formatHours(initProxy.hours);
            if (modePlacesRef.current) modePlacesRef.current.textContent = formatPlaces(initProxy.places);
          };

          renderInitStats();
          let modeCountStarted = false;
          const initTween = gsap.to(initProxy, {
            cost: initialMode.cost,
            hours: initialMode.hours,
            places: initialMode.places,
            duration: 0.9,
            ease: 'power2.out',
            paused: true,
            onUpdate: renderInitStats,
          });
          modeCounterTweenRef.current = initTween;

          const startModeCountUp = () => {
            if (modeCountStarted) return;
            modeCountStarted = true;
            initTween.play();
            if (modeObserver) {
              modeObserver.disconnect();
              modeObserver = null;
            }
          };

          if (modeScopeRef.current) {
            ScrollTrigger.create({
              trigger: modeScopeRef.current,
              start: 'top 92%',
              once: true,
              onEnter: startModeCountUp,
              onEnterBack: startModeCountUp,
            });

            if (typeof IntersectionObserver !== 'undefined') {
              modeObserver = new IntersectionObserver(
                (entries) => {
                  if (entries.some((entry) => entry.isIntersecting)) {
                    startModeCountUp();
                  }
                },
                { threshold: 0.05 }
              );
              modeObserver.observe(modeScopeRef.current);
            }

            if (modeScopeRef.current.getBoundingClientRect) {
              const rect = modeScopeRef.current.getBoundingClientRect();
              if (rect.top < window.innerHeight * 0.95 && rect.bottom > 0) {
                startModeCountUp();
              }
            }
          }

          modeAnimateFnRef.current = ({ modeIdx, currentMode, prevState }) => {
            modeCountStarted = true;
            if (modeTabIndicatorRef.current) {
              gsap.to(modeTabIndicatorRef.current, {
                xPercent: modeIdx * 100,
                duration: 0.38,
                ease: 'power3.out',
                overwrite: 'auto',
              });
            }

            if (prevState) {
              modeFlipTlRef.current = Flip.from(prevState, {
                duration: 0.52,
                ease: 'power3.out',
                stagger: 0.03,
                clearProps: 'transform',
              });
            }

            if (modeDescRef.current) {
              gsap.killTweensOf(modeDescRef.current);
              gsap.fromTo(
                modeDescRef.current,
                { opacity: 0, y: 6 },
                { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', clearProps: 'transform' }
              );
            }

            if (modeCounterTweenRef.current) {
              modeCounterTweenRef.current.kill();
              modeCounterTweenRef.current = null;
            }

            const startStats =
              modeLiveStatsRef.current.cost > 0
                ? { ...modeLiveStatsRef.current }
                : { cost: 0, hours: 0, places: 1 };
            const proxy = { ...startStats };

            const renderStats = () => {
              modeLiveStatsRef.current = { ...proxy };
              if (modeCostRef.current) modeCostRef.current.textContent = formatCost(proxy.cost);
              if (modeHoursRef.current) modeHoursRef.current.textContent = formatHours(proxy.hours);
              if (modePlacesRef.current) modePlacesRef.current.textContent = formatPlaces(proxy.places);
            };

            modeCounterTweenRef.current = gsap.to(proxy, {
              cost: currentMode.cost,
              hours: currentMode.hours,
              places: currentMode.places,
              duration: 0.6,
              ease: 'power2.out',
              onUpdate: renderStats,
            });
          };

          return () => {
            if (modeObserver) {
              modeObserver.disconnect();
              modeObserver = null;
            }
          };
        }
      );

      return () => {
        if (modeObserver) {
          modeObserver.disconnect();
          modeObserver = null;
        }
        modeAnimateFnRef.current = null;
        if (modeFlipTlRef.current) {
          modeFlipTlRef.current.kill();
          modeFlipTlRef.current = null;
        }
        if (modeCounterTweenRef.current) {
          modeCounterTweenRef.current.kill();
          modeCounterTweenRef.current = null;
        }
        mm.revert();
      };
    },
    { scope: modeScopeRef }
  );

  // Run mode switch animations without reverting in-flight Flip transforms between rapid clicks
  useGSAP(
    () => {
      const modeIdx = optimizationModes.findIndex((m) => m.id === activeMode);
      const currentMode = optimizationModes[modeIdx >= 0 ? modeIdx : 0];
      const formatCost = (val) => `Rp${Math.round(val).toLocaleString('id-ID')}`;
      const formatHours = (val) => `${Math.round(val)} jam`;
      const formatPlaces = (val) => `${Math.round(val)} tempat`;

      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        if (modeCostRef.current) modeCostRef.current.textContent = formatCost(currentMode.cost);
        if (modeHoursRef.current) modeHoursRef.current.textContent = formatHours(currentMode.hours);
        if (modePlacesRef.current) modePlacesRef.current.textContent = formatPlaces(currentMode.places);
        flipStateRef.current = null;
        modeLiveStatsRef.current = {
          cost: currentMode.cost,
          hours: currentMode.hours,
          places: currentMode.places,
        };
        return;
      }

      if (!flipStateRef.current) return;

      const prevState = flipStateRef.current;
      flipStateRef.current = null;

      // Kill prior Flip & reset cards to exact DOM grid resting positions before Flip.from reads destinations
      if (modeFlipTlRef.current) {
        modeFlipTlRef.current.kill();
        modeFlipTlRef.current = null;
      }
      Flip.killFlipsOf('.mode-flip-card');
      gsap.set('.mode-flip-card', { clearProps: 'transform' });

      if (modeAnimateFnRef.current) {
        modeAnimateFnRef.current({ modeIdx, currentMode, prevState });
      }
    },
    { scope: modeScopeRef, dependencies: [activeMode] }
  );

  const handleSelectMode = (nextId) => {
    if (nextId === activeMode) return;
    if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
      flipStateRef.current = Flip.getState('.mode-flip-card');
    }
    setActiveMode(nextId);
  };

  const handleWatchCaraKerja = () => {
    if (window.__lenis && typeof window.__lenis.reset === 'function') {
      window.__lenis.reset();
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    gsap.killTweensOf(window);
    document.documentElement.style.scrollBehavior = 'auto';
    gsap.to(window, {
      scrollTo: { y: '#cara-kerja', offsetY: 56, autoKill: false },
      duration: prefersReduced ? 0 : 0.8,
      ease: 'power2.inOut',
      overwrite: 'auto',
      onInterrupt: () => {
        document.documentElement.style.scrollBehavior = '';
      },
      onComplete: () => {
        document.documentElement.style.scrollBehavior = '';
        const tl = caraKerjaTlRef.current;
        if (tl && !prefersReduced && tl.progress() === 0 && !tl.isActive()) {
          tl.play();
        }
      },
    });
  };

  const handleJumpToStage = (targetTime) => {
    const tl = caraKerjaTlRef.current;
    if (!tl) return;
    tl.pause();
    gsap.killTweensOf(tl);
    tl.tweenTo(targetTime, { duration: 0.65, ease: 'power2.out', overwrite: 'auto' });
  };

  const activeExploreIsland =
    exploreRegions.find((r) => r.id === selectedIsland) || exploreRegions[1];
  const tooltipExploreIsland =
    exploreRegions.find((r) => r.id === hoveredIsland) || null;

  // GSAP "Jelajahi Indonesia": Interactive island glow + floating tooltip tracking
  useGSAP(
    () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(
        {
          noMotionPref: '(prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { reduceMotion } = context.conditions;
          const viewport = exploreMapViewportRef.current;
          const tooltip = exploreTooltipRef.current;
          if (!viewport || !tooltip) return;

          gsap.set(tooltip, { opacity: 0, scale: 0.94, x: 0, y: 0 });

          const xTo = reduceMotion ? null : gsap.quickTo(tooltip, 'x', { duration: 0.25, ease: 'power3.out' });
          const yTo = reduceMotion ? null : gsap.quickTo(tooltip, 'y', { duration: 0.25, ease: 'power3.out' });

          const positionTooltipAtClient = (clientX, clientY, fallbackCentroid) => {
            const rect = viewport.getBoundingClientRect();
            if (!rect.width || !rect.height) return;

            let rawX;
            let rawY;
            if (clientX != null && clientY != null) {
              rawX = clientX - rect.left + 14;
              rawY = clientY - rect.top - 56;
            } else if (fallbackCentroid) {
              rawX = (fallbackCentroid.x / 800) * rect.width - 75;
              rawY = (fallbackCentroid.y / 380) * rect.height - 62;
            } else {
              return;
            }

            const tooltipW = tooltip.offsetWidth || 168;
            const tooltipH = tooltip.offsetHeight || 52;
            const clampedX = Math.max(8, Math.min(Math.max(8, rect.width - tooltipW - 8), rawX));
            const clampedY = Math.max(8, Math.min(Math.max(8, rect.height - tooltipH - 8), rawY));

            if (reduceMotion) {
              gsap.set(tooltip, { x: clampedX, y: clampedY });
            } else {
              xTo(clampedX);
              yTo(clampedY);
            }
          };

          const groups = gsap.utils.toArray('.explore-island-group');
          const cleanups = [];
          let touchTooltipTimer = null;

          const hideTooltip = (islandId, group) => {
            if (hoveredIslandRef.current === islandId) hoveredIslandRef.current = null;
            setHoveredIsland((prev) => (prev === islandId ? null : prev));
            gsap.to(tooltip, {
              opacity: 0,
              scale: 0.94,
              duration: reduceMotion ? 0 : 0.16,
              ease: 'power2.in',
              overwrite: 'auto',
            });
            const glow = group?.querySelector('.explore-island-glow');
            if (glow) {
              const isSelected = group.getAttribute('data-selected') === 'true';
              gsap.to(glow, {
                opacity: isSelected ? 0.55 : 0,
                duration: reduceMotion ? 0 : 0.22,
                ease: 'power2.out',
                overwrite: 'auto',
              });
            }
          };

          groups.forEach((group) => {
            const islandId = group.getAttribute('data-island-id');
            const islandMeta = exploreRegions.find((r) => r.id === islandId);
            const glow = group.querySelector('.explore-island-glow');

            const showTooltip = (e, autoHide = false) => {
              if (touchTooltipTimer) {
                clearTimeout(touchTooltipTimer);
                touchTooltipTimer = null;
              }
              hoveredIslandRef.current = islandId;
              setHoveredIsland(islandId);
              positionTooltipAtClient(
                e && typeof e.clientX === 'number' ? e.clientX : null,
                e && typeof e.clientY === 'number' ? e.clientY : null,
                islandMeta?.centroid
              );
              gsap.to(tooltip, {
                opacity: 1,
                scale: 1,
                duration: reduceMotion ? 0 : 0.2,
                ease: 'power2.out',
                overwrite: 'auto',
              });
              if (glow) {
                gsap.to(glow, {
                  opacity: 1,
                  duration: reduceMotion ? 0 : 0.22,
                  ease: 'power2.out',
                  overwrite: 'auto',
                });
              }
              if (autoHide) {
                touchTooltipTimer = setTimeout(() => {
                  hideTooltip(islandId, group);
                }, 2200);
              }
            };

            const onEnter = (e) => showTooltip(e, false);

            const onMove = (e) => {
              positionTooltipAtClient(e.clientX, e.clientY, islandMeta?.centroid);
            };

            const onLeave = () => {
              hideTooltip(islandId, group);
            };

            const onClick = () => {
              showTooltip(null, true);
            };

            group.addEventListener('mouseenter', onEnter);
            group.addEventListener('mousemove', onMove);
            group.addEventListener('mouseleave', onLeave);
            group.addEventListener('focus', onEnter);
            group.addEventListener('blur', onLeave);
            group.addEventListener('click', onClick);

            cleanups.push(() => {
              group.removeEventListener('mouseenter', onEnter);
              group.removeEventListener('mousemove', onMove);
              group.removeEventListener('mouseleave', onLeave);
              group.removeEventListener('focus', onEnter);
              group.removeEventListener('blur', onLeave);
              group.removeEventListener('click', onClick);
            });
          });

          return () => {
            if (touchTooltipTimer) clearTimeout(touchTooltipTimer);
            cleanups.forEach((fn) => fn());
          };
        }
      );

      return () => mm.revert();
    },
    { scope: jelajahiScopeRef }
  );

  // GSAP "Jelajahi Indonesia": Selected island glow sync, 5-card entrance across all viewports, 3D hover tilt on fine pointers
  useGSAP(
    () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return;
      }

      const mm = gsap.matchMedia();

      mm.add(
        {
          noMotionPref: '(prefers-reduced-motion: no-preference)',
          finePointer: '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
          reduceMotion: '(prefers-reduced-motion: reduce)',
        },
        (context) => {
          const { finePointer, reduceMotion } = context.conditions;

          // Sync persistent selected glow vs hover state on SVG map
          gsap.utils.toArray('.explore-island-group').forEach((group) => {
            const islandId = group.getAttribute('data-island-id');
            const glow = group.querySelector('.explore-island-glow');
            if (!glow) return;
            const targetOpacity =
              islandId === hoveredIslandRef.current ? 1 : islandId === selectedIsland ? 0.55 : 0;
            gsap.to(glow, {
              opacity: targetOpacity,
              duration: reduceMotion ? 0 : 0.28,
              ease: 'power2.out',
              overwrite: 'auto',
            });
          });

          const cards = gsap.utils.toArray('.explore-card');
          if (!reduceMotion && cards.length > 0) {
            gsap.killTweensOf(cards);
            gsap.fromTo(
              cards,
              { opacity: 0, y: 16, scale: 0.985 },
              {
                opacity: 1,
                y: 0,
                scale: 1,
                stagger: 0.08,
                duration: 0.45,
                ease: 'power3.out',
                clearProps: 'opacity',
              }
            );
          }

          if (!finePointer) return;

          const cleanups = [];
          cards.forEach((card) => {
            const img = card.querySelector('.explore-card-img');
            gsap.set(card, { transformPerspective: 950, transformStyle: 'preserve-3d' });
            const rxTo = gsap.quickTo(card, 'rotateX', { duration: 0.35, ease: 'power3.out' });
            const ryTo = gsap.quickTo(card, 'rotateY', { duration: 0.35, ease: 'power3.out' });

            const onMove = (e) => {
              const r = card.getBoundingClientRect();
              if (!r.width || !r.height) return;
              const nx = (e.clientX - r.left) / r.width - 0.5;
              const ny = (e.clientY - r.top) / r.height - 0.5;
              rxTo(-ny * 8);
              ryTo(nx * 8);
            };

            const onEnter = () => {
              if (img) {
                gsap.to(img, { scale: 1.07, duration: 0.48, ease: 'power2.out', overwrite: 'auto' });
              }
            };

            const onLeave = () => {
              rxTo(0);
              ryTo(0);
              if (img) {
                gsap.to(img, { scale: 1, duration: 0.48, ease: 'power2.out', overwrite: 'auto' });
              }
            };

            card.addEventListener('mousemove', onMove);
            card.addEventListener('mouseenter', onEnter);
            card.addEventListener('mouseleave', onLeave);

            cleanups.push(() => {
              card.removeEventListener('mousemove', onMove);
              card.removeEventListener('mouseenter', onEnter);
              card.removeEventListener('mouseleave', onLeave);
            });
          });

          return () => cleanups.forEach((fn) => fn());
        }
      );

      return () => mm.revert();
    },
    { scope: jelajahiScopeRef, dependencies: [selectedIsland], revertOnUpdate: true }
  );

  // GSAP Closing CTA: Scroll entrance across all viewports + magnetic cursor pull on fine pointers
  useGSAP(
    () => {
      if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
        return;
      }

      const mm = gsap.matchMedia();
      let ctaObserver = null;

      mm.add(
        {
          noMotionPref: '(prefers-reduced-motion: no-preference)',
          finePointer: '(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)',
        },
        (context) => {
          const { finePointer, noMotionPref } = context.conditions;

          if (noMotionPref && ctaScopeRef.current) {
            let ctaRevealed = false;
            const revealTween = gsap.fromTo(
              '.cta-reveal-item',
              { opacity: 0, y: 18 },
              {
                opacity: 1,
                y: 0,
                stagger: 0.1,
                duration: 0.55,
                ease: 'power3.out',
                paused: true,
                clearProps: 'opacity,transform',
              }
            );

            const startCtaReveal = () => {
              if (ctaRevealed) return;
              ctaRevealed = true;
              revealTween.play();
              if (ctaObserver) {
                ctaObserver.disconnect();
                ctaObserver = null;
              }
            };

            ScrollTrigger.create({
              trigger: ctaScopeRef.current,
              start: 'top 95%',
              once: true,
              onEnter: startCtaReveal,
              onEnterBack: startCtaReveal,
            });

            if (typeof IntersectionObserver !== 'undefined') {
              ctaObserver = new IntersectionObserver(
                (entries) => {
                  if (entries.some((entry) => entry.isIntersecting)) {
                    startCtaReveal();
                  }
                },
                { threshold: 0.05 }
              );
              ctaObserver.observe(ctaScopeRef.current);
            }

            if (ctaScopeRef.current.getBoundingClientRect) {
              const rect = ctaScopeRef.current.getBoundingClientRect();
              if (rect.top < window.innerHeight * 0.96 && rect.bottom > 0) {
                startCtaReveal();
              }
            }
          }

          if (!finePointer) {
            return () => {
              if (ctaObserver) {
                ctaObserver.disconnect();
                ctaObserver = null;
              }
            };
          }

          const btn = magneticBtnRef.current;
          if (!btn) {
            return () => {
              if (ctaObserver) {
                ctaObserver.disconnect();
                ctaObserver = null;
              }
            };
          }

          const xTo = gsap.quickTo(btn, 'x', { duration: 0.35, ease: 'power3.out' });
          const yTo = gsap.quickTo(btn, 'y', { duration: 0.35, ease: 'power3.out' });

          const onMove = (e) => {
            const r = btn.getBoundingClientRect();
            const dx = e.clientX - (r.left + r.width / 2);
            const dy = e.clientY - (r.top + r.height / 2);
            xTo(Math.max(-18, Math.min(18, dx * 0.35)));
            yTo(Math.max(-14, Math.min(14, dy * 0.35)));
          };

          const onLeave = () => {
            gsap.to(btn, {
              x: 0,
              y: 0,
              duration: 0.6,
              ease: 'elastic.out(1, 0.45)',
              overwrite: 'auto',
            });
          };

          btn.addEventListener('mousemove', onMove);
          btn.addEventListener('mouseleave', onLeave);

          return () => {
            if (ctaObserver) {
              ctaObserver.disconnect();
              ctaObserver = null;
            }
            btn.removeEventListener('mousemove', onMove);
            btn.removeEventListener('mouseleave', onLeave);
          };
        }
      );

      return () => {
        if (ctaObserver) {
          ctaObserver.disconnect();
          ctaObserver = null;
        }
        mm.revert();
      };
    },
    { scope: ctaScopeRef }
  );

  return (
    <div
      className="min-h-screen text-[#FBF5E9] font-sans selection:bg-[#F4A261] selection:text-[#07353E] overflow-x-clip"
      style={{
        background:
          'linear-gradient(180deg, #071211 0%, #0a1615 14%, #0b1f1e 28%, #0b3a44 46%, #0B4F5C 54%, #0a2427 68%, #0a1c1d 78%, #0B4F5C 90%, #071312 96%, #050d0c 100%)',
      }}
    >
      {/* ─── Navbar ───────────────────────────────────────────────────────────── */}
      <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
        <div className="absolute inset-0 bg-gradient-to-b from-[#071211]/88 via-[#071211]/50 to-transparent backdrop-blur-[6px]" />
        <div className="relative w-full px-4 sm:px-6 lg:px-10 xl:px-14 py-3 sm:py-3.5 lg:py-4 min-h-[56px] sm:min-h-[64px] lg:min-h-[72px] flex items-center justify-between gap-3">
          {/* Logo */}
          <Link
            to="/"
            aria-label={readLandingEn ? 'TRIPIN Home' : 'Beranda TRIPIN'}
            className="group flex items-center gap-2 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#2EC4B6]"
          >
            <img
              src={logoFull}
              alt="TRIPIN"
              className="h-5 sm:h-7 lg:h-9 xl:h-10 w-auto object-contain transition-transform duration-300 group-hover:scale-105"
            />
          </Link>

          {/* Nav Actions */}
          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="min-h-[32px] sm:min-h-[36px] lg:min-h-[40px] px-3 sm:px-3.5 lg:px-5 py-1 sm:py-1.5 lg:py-2 rounded-[6px] text-[11px] sm:text-xs lg:text-sm font-semibold bg-[#F4A261] hover:bg-[#ef944c] text-[#07353E] transition-colors active:scale-95 cursor-pointer"
          >
            Dashboard
          </button>
        </div>
      </header>

      {/* ─── Hero Section: Connected Editorial Spread + GSAP Nusantara Map ─── */}
      <section
        ref={heroScopeRef}
        className="relative min-h-[auto] md:min-h-[76vh] lg:min-h-[92vh] flex flex-col justify-center pt-20 sm:pt-24 lg:pt-28 pb-8 sm:pb-10 lg:pb-16 overflow-hidden"
      >
        <div className="relative z-10 max-w-6xl xl:max-w-[1440px] 2xl:max-w-[1560px] mx-auto px-3.5 sm:px-6 lg:px-10 xl:px-14 w-full">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 md:gap-6 lg:gap-10 xl:gap-14 items-center">
            {/* Left Side: Editorial Statement */}
            <div className="md:col-span-6 lg:col-span-6 space-y-2.5 sm:space-y-3.5 lg:space-y-5 text-center md:text-left">
              <h1
                ref={headlineRef}
                className="font-display heading-balance text-[clamp(1.45rem,4.4vw,3.85rem)] font-bold text-[#FBF5E9] leading-[1.12] lg:leading-[1.06] tracking-[-0.03em]"
              >
                {readLandingEn ? (
                  <>
                    Plan your trip.{' '}
                    <span className="text-[#F4A261]">Empower local businesses.</span>
                  </>
                ) : (
                  <>
                    Rencanakan perjalanan.{' '}
                    <span className="text-[#F4A261]">Hidupkan ekonomi lokal.</span>
                  </>
                )}
              </h1>

              <p className="text-[#FBF5E9]/80 text-xs sm:text-[13.5px] lg:text-base xl:text-lg leading-relaxed max-w-md lg:max-w-xl mx-auto md:mx-0 font-normal">
                {readLandingEn
                  ? 'Build realistic itineraries across Indonesia tailored to your destination, interests, distance, and budget.'
                  : 'Susun rencana perjalanan di Indonesia berdasarkan tujuan, minat, jarak, dan budgetmu.'}
              </p>

              {/* Single Hero CTA */}
              <div className="pt-1 flex justify-center md:justify-start">
                <button
                  type="button"
                  onClick={() => navigate('/create')}
                  className="inline-flex px-4 py-2 sm:px-5 sm:py-2.5 lg:px-7 lg:py-3.5 rounded-[6px] bg-[#F4A261] hover:bg-[#ef944c] text-[#07353E] font-semibold text-xs sm:text-sm lg:text-base items-center justify-center gap-2 transition-colors active:scale-95 whitespace-nowrap cursor-pointer min-h-[38px] sm:min-h-[42px] lg:min-h-[48px]"
                >
                  {readLandingEn ? 'Plan a Trip' : 'Susun Perjalanan'}
                  <ArrowRight size={15} strokeWidth={1.6} />
                </button>
              </div>
            </div>

            {/* Right Side: Unboxed Floating Nusantara Map */}
            <div className="md:col-span-6 lg:col-span-6 relative">
              <div
                ref={mapParallaxRef}
                className="w-full max-w-[360px] sm:max-w-[440px] md:max-w-none mx-auto will-change-transform"
              >
                <svg
                  viewBox="0 0 800 380"
                  role="img"
                  aria-label={readLandingEn ? 'Map of the Indonesian archipelago from Sabang to Merauke' : 'Peta Kepulauan Indonesia dari Sabang sampai Merauke'}
                  className="w-full h-auto"
                >
                  <defs>
                    <linearGradient id="islandGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#146E7A" />
                      <stop offset="100%" stopColor="#0B4F5C" />
                    </linearGradient>
                    <mask id="routeRevealMask">
                      <path
                        ref={routeMaskRef}
                        d={routePathD}
                        fill="none"
                        stroke="white"
                        strokeWidth="8"
                        strokeLinecap="round"
                      />
                    </mask>
                  </defs>

                  {/* Stylized Indonesian Archipelago Silhouettes (Teal landmasses over dark sea) */}
                  <g
                    fill="url(#islandGrad)"
                    stroke="#2EC4B6"
                    strokeOpacity="0.45"
                    strokeWidth="1.2"
                    strokeLinejoin="round"
                  >
                    {/* Sabang (Weh Island) */}
                    <circle cx="50" cy="45" r="4" />

                    {/* Sumatra */}
                    <path d="M 57 54 L 82 70 L 116 105 L 154 146 L 190 198 L 207 240 L 198 248 L 176 228 L 146 192 L 122 162 L 98 124 L 72 86 L 54 62 Z" />
                    {/* Bangka & Belitung */}
                    <ellipse cx="218" cy="204" rx="7" ry="10" transform="rotate(-20 218 204)" />
                    <circle cx="238" cy="212" r="5" />
                    {/* Riau Archipelago */}
                    <circle cx="182" cy="128" r="4" />
                    <circle cx="192" cy="134" r="3" />

                    {/* Jawa */}
                    <path d="M 213 260 L 245 256 L 285 264 L 320 272 L 341 284 L 336 293 L 302 288 L 274 285 L 240 276 L 214 268 Z" />
                    {/* Madura */}
                    <ellipse cx="322" cy="264" rx="11" ry="3.5" />

                    {/* Kalimantan */}
                    <path d="M 265 152 L 286 122 L 322 110 L 356 80 L 378 94 L 370 126 L 385 150 L 366 176 L 342 208 L 310 212 L 278 198 L 263 174 Z" />

                    {/* Bali & Nusa Tenggara */}
                    <ellipse cx="357" cy="294" rx="10" ry="4.5" />
                    <ellipse cx="378" cy="294" rx="8" ry="4" />
                    <path d="M 392 291 L 417 293 L 415 300 L 390 298 Z" />
                    <path d="M 426 292 L 468 294 L 465 301 L 424 299 Z" />
                    <ellipse cx="426" cy="315" rx="12" ry="5" transform="rotate(8 426 315)" />
                    <path d="M 476 318 L 514 302 L 518 310 L 480 325 Z" />

                    {/* Sulawesi */}
                    <path d="M 426 144 L 464 128 L 502 122 L 504 131 L 468 139 L 444 155 L 456 168 L 488 164 L 486 174 L 452 180 L 456 202 L 478 232 L 466 236 L 444 208 L 434 214 L 424 240 L 414 236 L 418 202 L 416 174 Z" />

                    {/* Maluku (Halmahera, Buru, Seram) */}
                    <path d="M 532 128 L 548 124 L 544 142 L 558 148 L 542 162 L 534 150 Z" />
                    <ellipse cx="520" cy="193" rx="9" ry="5.5" />
                    <path d="M 538 188 L 575 192 L 573 200 L 537 196 Z" />

                    {/* Papua & Raja Ampat */}
                    <circle cx="591" cy="156" r="4.5" />
                    <circle cx="598" cy="162" r="3" />
                    <path d="M 604 152 L 634 156 L 648 178 L 686 170 L 730 176 L 756 185 L 756 298 L 742 302 L 710 284 L 674 254 L 646 222 L 626 196 L 642 180 L 618 182 Z" />
                  </g>

                  {/* Curved Dashed Route Line revealed smoothly via GSAP DrawSVG */}
                  <path
                    d={routePathD}
                    fill="none"
                    stroke="#F4A261"
                    strokeWidth="2.4"
                    strokeDasharray="6 6"
                    strokeLinecap="round"
                    mask="url(#routeRevealMask)"
                  />

                  {/* 8 Sequential Orange Pins */}
                  {mapPins.map((pin) => (
                    <g key={pin.name} transform={`translate(${pin.x}, ${pin.y})`}>
                      <g className="hero-pin">
                        <circle
                          cx="0"
                          cy="0"
                          r="9"
                          fill="#F4A261"
                          fillOpacity="0.22"
                          className="hero-pin-glow"
                        />
                        <circle
                          cx="0"
                          cy="0"
                          r="4.5"
                          fill="#F4A261"
                          stroke="#FBF5E9"
                          strokeWidth="1.5"
                        />
                      </g>
                      <text
                        x={pin.labelDx}
                        y={pin.labelDy}
                        textAnchor={pin.align}
                        fill="#FBF5E9"
                        fontSize="11"
                        fontWeight="600"
                        className="hero-pin-label select-none pointer-events-none"
                        style={{ textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}
                      >
                        {pin.name}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Scroll Invitation (appears after Hero Headline SplitText completes) */}
        <div className="relative z-20 mt-5 sm:mt-7 lg:mt-14 flex justify-center">
          <button
            ref={scrollInviteRef}
            type="button"
            onClick={handleWatchCaraKerja}
            className="group inline-flex items-center gap-2 px-3 py-1.5 lg:px-5 lg:py-2.5 rounded-[6px] bg-[#0d2221]/90 hover:bg-[#0B4F5C] border border-[#2EC4B6]/40 text-[#FBF5E9] text-[11px] sm:text-xs lg:text-sm font-medium transition-colors cursor-pointer"
          >
            <span className="relative flex h-2 w-2 items-center justify-center">
              <span className="hero-scroll-ring absolute inline-flex h-full w-full rounded-full bg-[#2EC4B6]" />
              <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-[#2EC4B6]" />
            </span>
            <span>{readLandingEn ? 'See How It Works' : 'Lihat Cara Kerja'}</span>
            <ChevronDown size={14} strokeWidth={1.5} className="hero-scroll-chevron text-[#F4A261]" />
          </button>
        </div>
      </section>

      {/* ─── Cara Kerja (Unified Live Animated Showcase on Phone, Tablet & Laptop) ─── */}
      <section
        id="cara-kerja"
        ref={caraKerjaScopeRef}
      >
        {/* Interactive Showcase Stage (plays cleanly on enter across phone, tablet, and laptop) */}
        <div
          ref={caraKerjaPinRef}
          className="flex py-8 sm:py-12 lg:py-20 xl:py-24 flex-col justify-center"
        >
          <div className="max-w-6xl xl:max-w-[1380px] 2xl:max-w-[1480px] mx-auto px-3.5 sm:px-6 lg:px-10 xl:px-14 w-full">
            {/* Minimal Header & Stage Labels */}
            <div className="flex flex-wrap items-end justify-between gap-2.5 sm:gap-4 mb-3.5 sm:mb-5 lg:mb-7">
              <div>
                <span className="font-mono text-[10px] sm:text-[10.5px] lg:text-xs font-medium tracking-[0.14em] uppercase text-[#2EC4B6] block mb-1">
                  {readLandingEn ? 'How It Works' : 'Cara Kerja'}
                </span>
                <h2 className="font-display text-[clamp(1.2rem,3.2vw,2.5rem)] font-bold text-[#FBF5E9] tracking-[-0.03em]">
                  {readLandingEn ? 'From an Idea to a Practical Route' : 'Dari Ide ke Rute Terukur'}
                </h2>
                <p className="mt-1 text-[11px] sm:text-xs lg:text-sm text-[#FBF5E9]/70">{readLandingEn ? 'Illustrative flow and costs; routes and admission fees are not yet verified.' : 'Contoh alur dan biaya ilustratif; rute serta tarif kunjungan belum diverifikasi.'}</p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 lg:gap-2 font-mono text-[9.5px] sm:text-[10.5px] lg:text-xs font-medium">
                <button
                  type="button"
                  onClick={() => handleJumpToStage(3.45)}
                  className="ck-stage-pill-1 px-2 py-1 sm:px-2.5 lg:px-3.5 lg:py-1.5 rounded-[4px] bg-[#0B4F5C] text-[#FBF5E9] border border-[#2EC4B6]/40 cursor-pointer hover:border-[#2EC4B6] transition-colors"
                >
                  {readLandingEn ? '1. Describe' : '1. Ceritakan'}
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToStage(7.85)}
                  className="ck-stage-pill-2 px-2 py-1 sm:px-2.5 lg:px-3.5 lg:py-1.5 rounded-[4px] bg-[#0B4F5C] text-[#FBF5E9] border border-[#2EC4B6]/40 cursor-pointer hover:border-[#2EC4B6] transition-colors"
                >
                  {readLandingEn ? '2. AI plans' : '2. AI menyusun'}
                </button>
                <button
                  type="button"
                  onClick={() => handleJumpToStage(10.9)}
                  className="ck-stage-pill-3 px-2 py-1 sm:px-2.5 lg:px-3.5 lg:py-1.5 rounded-[4px] bg-[#0B4F5C] text-[#FBF5E9] border border-[#2EC4B6]/40 cursor-pointer hover:border-[#2EC4B6] transition-colors"
                >
                  {readLandingEn ? '3. Ready to go' : '3. Siap dijalankan'}
                </button>
              </div>
            </div>

            {/* Unified Interactive Showcase Workspace */}
            <div className="bg-[#0b1f1e]/95 border border-[#2EC4B6]/15 rounded-xl sm:rounded-2xl p-3 sm:p-4 lg:p-7 xl:p-9 grid grid-cols-1 md:grid-cols-12 gap-3.5 md:gap-4 lg:gap-7 xl:gap-8 items-stretch">
              {/* Left: Prompt Input, AI Status, Vertical Timeline */}
              <div className="md:col-span-7 flex flex-col gap-2.5 lg:gap-4">
                {/* 1. Ceritakan (Input Bar) */}
                <div className="bg-[#0d2221] border border-white/15 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 lg:px-4 lg:py-3.5 flex items-start gap-2.5 lg:gap-3">
                  <Search size={15} className="text-[#2EC4B6] mt-0.5 lg:mt-1 flex-shrink-0" />
                  <div className="min-h-[32px] sm:min-h-[36px] lg:min-h-[42px] text-[11px] sm:text-xs lg:text-base font-medium text-[#FBF5E9] leading-relaxed">
                    <span ref={demoTypedRef} />
                    <span className="ck-caret inline-block w-0.5 h-3.5 lg:h-4 bg-[#F4A261] ml-0.5 align-middle" />
                  </div>
                </div>

                {/* 2 -> 3. AI status indicator: transitions from "AI sedang menyusun" to "Rute siap dijalankan" */}
                <div ref={aiStatusRef} className="inline-grid self-start">
                  <div className="ck-ai-loading col-start-1 row-start-1 bg-[#0B4F5C]/35 border border-[#2EC4B6]/30 rounded-xl px-2.5 py-1 sm:px-3 sm:py-1.5 lg:px-4 lg:py-2 inline-flex items-center gap-2">
                    <Sparkles size={13} className="text-[#2EC4B6]" />
                    <span className="text-[10.5px] sm:text-xs lg:text-sm font-semibold text-[#FBF5E9]">
                      AI sedang menyusun
                    </span>
                    <span className="flex items-center gap-1" aria-hidden="true">
                      <span className="ck-ai-dot w-1.5 h-1.5 rounded-full bg-[#F4A261]" />
                      <span className="ck-ai-dot w-1.5 h-1.5 rounded-full bg-[#F4A261]" />
                      <span className="ck-ai-dot w-1.5 h-1.5 rounded-full bg-[#F4A261]" />
                    </span>
                  </div>

                  <div className="ck-ai-done col-start-1 row-start-1 bg-[#0B4F5C]/70 border border-[#2EC4B6]/60 rounded-xl px-2.5 py-1 sm:px-3 sm:py-1.5 lg:px-4 lg:py-2 inline-flex items-center gap-2 shadow-lg shadow-[#2EC4B6]/10">
                    <CheckCircle2 size={13} className="text-[#2EC4B6]" />
                    <span className="text-[10.5px] sm:text-xs lg:text-sm font-bold text-[#FBF5E9]">
                      Rute siap dijalankan
                    </span>
                  </div>
                </div>

                {/* 3. Siap dijalankan (Progressive Vertical Timeline) */}
                <div className="relative pl-5 sm:pl-6 lg:pl-7 space-y-1.5 sm:space-y-2 lg:space-y-2.5 flex-1">
                  <div
                    ref={timelineLineRef}
                    className="absolute left-2 sm:left-2.5 lg:left-3 top-2.5 bottom-10 w-0.5 bg-gradient-to-b from-[#2EC4B6] to-[#F4A261] origin-top"
                  />

                  {miniStops.map((stop, idx) => (
                    <div
                      key={stop.id}
                      className={`ck-timeline-card ck-timeline-card-${idx} relative bg-[#0d2221] border border-white/10 rounded-xl px-2.5 py-1.5 sm:px-3 sm:py-2 lg:px-4 lg:py-3 flex items-center justify-between gap-2 lg:gap-3`}
                    >
                      <span className="absolute -left-[17px] sm:-left-[20px] lg:-left-[22px] top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-[#F4A261] border-2 border-[#0a1615]" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 text-[9.5px] sm:text-[10.5px] lg:text-xs font-semibold text-[#2EC4B6]">
                          <Clock size={10} />
                          <span>{stop.time}</span>
                        </div>
                        <h3 className="text-[11.5px] sm:text-xs lg:text-base font-bold text-[#FBF5E9] truncate mt-0.5">
                          {stop.name}
                        </h3>
                      </div>
                      <span className="text-[9.5px] sm:text-[10.5px] lg:text-xs font-bold px-1.5 sm:px-2 lg:px-2.5 py-0.5 lg:py-1 rounded-md bg-[#F4A261]/15 text-[#F4A261] border border-[#F4A261]/30 whitespace-nowrap flex-shrink-0">
                        {stop.estimate}
                      </span>
                    </div>
                  ))}

                  <div className="ck-total-est flex items-center justify-between pt-1 lg:pt-2 text-[10.5px] sm:text-xs lg:text-sm font-bold text-[#FBF5E9]/80">
                    <span>Total 2 Hari · Yogyakarta</span>
                    <span className="text-[#2EC4B6]">Estimasi Rp950.000</span>
                  </div>
                </div>
              </div>

              {/* Right: Mini Yogyakarta Route Map (SVG) */}
              <div className="md:col-span-5 bg-[#0d2221] border border-white/10 rounded-xl p-2.5 sm:p-3 lg:p-5 xl:p-6 flex flex-col justify-between relative overflow-hidden">
                <div className="flex items-center justify-between text-[10.5px] sm:text-xs lg:text-sm font-semibold text-[#FBF5E9]/75 mb-1.5 lg:mb-2">
                  <span className="flex items-center gap-1.5">
                    <MapPin size={12} className="text-[#F4A261]" />
                    Yogyakarta
                  </span>
                  <span className="text-[10px] sm:text-[10.5px] lg:text-xs text-[#2EC4B6]">Peta Rute</span>
                </div>

                <svg
                  viewBox="0 0 360 300"
                  role="img"
                  aria-label="Peta mini rute perjalanan Yogyakarta"
                  className="w-full h-auto max-h-[175px] sm:max-h-[210px] md:max-h-[245px] lg:max-h-[320px] xl:max-h-[360px] my-auto"
                >
                  <defs>
                    {miniRouteSegments.map((segD, idx) => (
                      <mask key={segD} id={`ckRouteMask-${idx}`}>
                        <path
                          ref={(el) => {
                            miniRouteSegMaskRefs.current[idx] = el;
                          }}
                          d={segD}
                          fill="none"
                          stroke="white"
                          strokeWidth="6"
                          strokeLinecap="round"
                          className="ck-route-mask-seg"
                        />
                      </mask>
                    ))}
                  </defs>

                  {/* Stylized Yogyakarta Terrain & River Contours */}
                  <g fill="none" stroke="#0B4F5C" strokeOpacity="0.65" strokeWidth="1.2">
                    <path d="M 20 80 Q 110 55 190 95 T 340 70" />
                    <path d="M 15 165 Q 130 140 210 175 T 345 150" />
                    <path d="M 30 245 Q 145 215 240 245 T 335 230" />
                    <path d="M 155 15 Q 175 110 160 185 T 175 285" stroke="#2EC4B6" strokeOpacity="0.22" strokeWidth="2" />
                  </g>

                  {/* Progressive Dashed Route Segments drawn via DrawSVG */}
                  {miniRouteSegments.map((segD, idx) => (
                    <path
                      key={segD}
                      d={segD}
                      fill="none"
                      stroke="#F4A261"
                      strokeWidth="2.5"
                      strokeDasharray="6 6"
                      strokeLinecap="round"
                      mask={`url(#ckRouteMask-${idx})`}
                    />
                  ))}

                  {/* Mini Pins */}
                  {miniStops.map((stop, idx) => (
                    <g key={stop.id} transform={`translate(${stop.x}, ${stop.y})`}>
                      <g className={`ck-mini-pin ck-mini-pin-${idx}`}>
                        <circle cx="0" cy="0" r="11" fill="#F4A261" fillOpacity="0.22" />
                        <circle
                          cx="0"
                          cy="0"
                          r="5"
                          fill="#F4A261"
                          stroke="#FBF5E9"
                          strokeWidth="1.5"
                        />
                      </g>
                      <text
                        x={stop.labelDx}
                        y={stop.labelDy}
                        textAnchor={stop.align}
                        fill="#FBF5E9"
                        fontSize="11"
                        fontWeight="600"
                        className={`ck-mini-label ck-mini-label-${idx} select-none pointer-events-none`}
                        style={{ textShadow: '0 2px 6px rgba(0,0,0,0.9)' }}
                      >
                        {stop.name}
                      </text>
                    </g>
                  ))}
                </svg>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ─── Mode Optimasi (Deep Teal Gradient + Cream, GSAP Flip Reorder & Count-Up) ─── */}
      <section
        id="mode"
        ref={modeScopeRef}
        className="py-8 sm:py-12 lg:py-20 xl:py-24 text-[#FBF5E9]"
      >
        <div className="max-w-3xl lg:max-w-4xl xl:max-w-5xl mx-auto px-3.5 sm:px-6 lg:px-10">
          <div className="text-center mb-4 sm:mb-6 lg:mb-8">
            <span className="text-[11px] sm:text-xs lg:text-sm font-medium text-[#2EC4B6] block mb-1 lg:mb-1.5">
              {readLandingEn ? 'With TRIPIN, explore different travel styles' : 'Dengan TRIPIN, kamu dapat mencoba memilih gaya perjalanan'}
            </span>
            <h2 className="font-display text-[clamp(1.2rem,3.2vw,2.5rem)] font-bold text-[#FBF5E9] tracking-[-0.03em]">
              {readLandingEn ? 'Choose Your Travel Style' : 'Pilih Gaya Perjalananmu'}
            </h2>
            <p className="mt-1.5 text-[11px] sm:text-xs lg:text-sm xl:text-base text-[#FBF5E9]/75 editorial-body">{readLandingEn ? 'How the modes work in Yogyakarta. Costs and times below are illustrative.' : 'Ilustrasi cara kerja mode di Yogyakarta. Angka biaya dan waktu di bawah adalah contoh.'}</p>
          </div>

          <div className="bg-[#0a2325]/95 border border-[#2EC4B6]/20 rounded-xl sm:rounded-2xl p-3 sm:p-4 lg:p-7 xl:p-8">
            {/* 3 Tabs with Smooth Sliding Indicator */}
            <div className="relative grid grid-cols-3 p-1 rounded-[6px] bg-[#071718] border border-white/10 mb-3 sm:mb-4 lg:mb-6">
              <div
                ref={modeTabIndicatorRef}
                className="pointer-events-none absolute top-1 bottom-1 left-1 w-[calc((100%-0.5rem)/3)] rounded-[4px] bg-[#2EC4B6]"
              />
              {optimizationModes.map((mode) => {
                const isSelected = mode.id === activeMode;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => handleSelectMode(mode.id)}
                    className={`relative z-10 py-1.5 sm:py-2 lg:py-2.5 px-1 rounded-lg text-[10px] sm:text-[11px] lg:text-sm font-extrabold transition-colors duration-200 cursor-pointer ${isSelected ? 'text-[#071718]' : 'text-[#FBF5E9]/80 hover:text-[#FBF5E9]'
                      }`}
                  >
                    {mode.label}
                  </button>
                );
              })}
            </div>

            {/* Active Mode Name + Single Sentence Description Only */}
            {(() => {
              const currentModeObj =
                optimizationModes.find((m) => m.id === activeMode) || optimizationModes[0];
              return (
                <div ref={modeDescRef} className="text-center mb-3 sm:mb-4 lg:mb-6 px-1.5">
                  <p className="text-xs sm:text-sm lg:text-base font-bold text-[#FBF5E9] mb-0.5 sm:mb-1">
                    {currentModeObj.label}
                  </p>
                  <p className="text-[11px] sm:text-xs lg:text-sm xl:text-base text-[#FBF5E9]/80 leading-relaxed min-h-[1.75rem] sm:min-h-[2rem]">
                    {currentModeObj.description}
                  </p>
                </div>
              );
            })()}

            {/* 3 Count-Up Metrics */}
            <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 lg:gap-4 pb-3 mb-3 sm:pb-4 sm:mb-4 lg:pb-6 lg:mb-6 border-b border-white/10 text-center">
              <div className="bg-[#081b1c]/80 rounded-lg sm:rounded-xl px-1.5 py-2 sm:p-2.5 lg:p-4 xl:p-5 border border-white/[0.08] min-w-0">
                <span className="text-[9px] sm:text-[10.5px] lg:text-xs text-[#FBF5E9]/65 block mb-0.5 lg:mb-1 leading-tight">Contoh biaya</span>
                <span
                  ref={modeCostRef}
                  className="font-display text-[11px] sm:text-sm lg:text-xl xl:text-2xl font-extrabold text-[#F4A261] whitespace-nowrap"
                >
                  Rp350.000
                </span>
              </div>
              <div className="bg-[#081b1c]/80 rounded-lg sm:rounded-xl px-1.5 py-2 sm:p-2.5 lg:p-4 xl:p-5 border border-white/[0.08] min-w-0">
                <span className="text-[9px] sm:text-[10.5px] lg:text-xs text-[#FBF5E9]/65 block mb-0.5 lg:mb-1 leading-tight">Contoh waktu</span>
                <span
                  ref={modeHoursRef}
                  className="font-display text-[11px] sm:text-sm lg:text-xl xl:text-2xl font-extrabold text-[#FBF5E9] whitespace-nowrap"
                >
                  7 jam
                </span>
              </div>
              <div className="bg-[#081b1c]/80 rounded-lg sm:rounded-xl px-1.5 py-2 sm:p-2.5 lg:p-4 xl:p-5 border border-white/[0.08] min-w-0">
                <span className="text-[9px] sm:text-[10.5px] lg:text-xs text-[#FBF5E9]/65 block mb-0.5 lg:mb-1 leading-tight">Jumlah tempat</span>
                <span
                  ref={modePlacesRef}
                  className="font-display text-[11px] sm:text-sm lg:text-xl xl:text-2xl font-extrabold text-[#2EC4B6] whitespace-nowrap"
                >
                  5 tempat
                </span>
              </div>
            </div>

            {/* 5 Reorderable Sample Yogyakarta Itinerary Cards (GSAP Flip) */}
            <div className="flex flex-col gap-1.5 sm:gap-2 lg:gap-3">
              {(optimizationModes.find((m) => m.id === activeMode) || optimizationModes[0]).order.map(
                (placeId, index) => {
                  const place = modeSamplePlaces[placeId];
                  return (
                    <div
                      key={place.id}
                      data-flip-id={place.id}
                      className="mode-flip-card bg-[#0b2324]/90 border border-white/10 rounded-xl px-2.5 py-2 sm:px-3.5 sm:py-2.5 lg:px-5 lg:py-3.5 flex items-center gap-2.5 sm:gap-3 lg:gap-4"
                    >
                      <span className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 rounded-full bg-[#2EC4B6]/15 border border-[#2EC4B6]/40 text-[#2EC4B6] text-[10px] sm:text-[11px] lg:text-xs font-extrabold flex items-center justify-center flex-shrink-0">
                        {index + 1}
                      </span>
                      <span className="text-[11.5px] sm:text-xs lg:text-base font-semibold text-[#FBF5E9]">
                        {place.name}
                      </span>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ─── Jelajahi Indonesia (Interactive SVG Map + Uniform Compact Cards) ────── */}
      <section
        id="jelajahi"
        ref={jelajahiScopeRef}
        className="py-8 sm:py-12 lg:py-20 xl:py-24"
      >
        <div className="max-w-6xl xl:max-w-[1380px] 2xl:max-w-[1480px] mx-auto px-3.5 sm:px-6 lg:px-10 xl:px-14">
          <div className="mb-4 sm:mb-5 lg:mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-2 sm:gap-3">
            <div>
              <span className="font-mono text-[10px] sm:text-[10.5px] lg:text-xs font-medium tracking-[0.14em] uppercase text-[#2EC4B6] mb-1 block">
                Eksplorasi Nusantara
              </span>
              <h2 className="font-display text-[clamp(1.2rem,3.2vw,2.5rem)] font-bold text-[#FBF5E9] tracking-[-0.03em]">
                Jelajahi Indonesia
              </h2>
            </div>

            <p className="text-[11px] sm:text-xs lg:text-sm text-[#FBF5E9]/70">
              Pulau aktif: <strong className="text-[#2EC4B6]">{activeExploreIsland.name}</strong> ·{' '}
              <span>{activeExploreIsland.sampleCount} kartu ilustrasi, bukan katalog terverifikasi</span>
            </p>
          </div>

          {/* Interactive Indonesian SVG Map per Island */}
          <div
            ref={exploreMapViewportRef}
            className="relative bg-[#0b1f1e]/95 border border-[#2EC4B6]/15 rounded-xl sm:rounded-2xl p-2 sm:p-3 lg:p-6 xl:p-8 mb-3.5 sm:mb-5 lg:mb-7 overflow-hidden"
          >
            {/* Floating Hover Tooltip */}
            <div
              ref={exploreTooltipRef}
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute top-0 left-0 z-20 px-2.5 py-1.5 rounded-xl bg-[#071617]/95 border border-[#2EC4B6]/50 shadow-xl backdrop-blur-md"
              style={{ opacity: 0 }}
            >
              {tooltipExploreIsland && (
                <>
                  <p className="text-[11px] sm:text-xs font-extrabold text-[#FBF5E9] leading-tight">
                    {tooltipExploreIsland.name}
                  </p>
                  <p className="text-[10px] sm:text-[11px] text-[#2EC4B6] mt-0.5">
                    {tooltipExploreIsland.sampleCount} kartu ilustrasi · Klik untuk lihat
                  </p>
                </>
              )}
            </div>

            <svg
              viewBox="0 0 800 380"
              role="img"
              aria-label="Peta interaktif Indonesia per pulau"
              className="w-full h-auto max-h-[165px] sm:max-h-[220px] lg:max-h-[340px] xl:max-h-[390px]"
            >
              <defs>
                <linearGradient id="exploreIslandBaseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#146E7A" />
                  <stop offset="100%" stopColor="#0B4F5C" />
                </linearGradient>
                <filter id="exploreTurquoiseGlow" x="-20%" y="-20%" width="140%" height="140%">
                  <feDropShadow dx="0" dy="0" stdDeviation="6" floodColor="#2EC4B6" floodOpacity="0.65" />
                </filter>
              </defs>

              {exploreRegions.map((island) => {
                const isSelected = island.id === selectedIsland;
                return (
                  <g
                    key={island.id}
                    data-island-id={island.id}
                    data-selected={isSelected ? 'true' : 'false'}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={`${island.name} (${island.sampleCount} kartu ilustrasi)`}
                    onClick={() => setSelectedIsland(island.id)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedIsland(island.id);
                      }
                    }}
                    className="explore-island-group cursor-pointer focus:outline-none"
                  >
                    {/* Base Island Silhouette */}
                    <g
                      fill="url(#exploreIslandBaseGrad)"
                      stroke="#2EC4B6"
                      strokeOpacity={isSelected ? 0.85 : 0.42}
                      strokeWidth="1.25"
                      strokeLinejoin="round"
                    >
                      {island.shapes}
                    </g>

                    {/* Turquoise Glow Overlay driven by GSAP opacity */}
                    <g
                      className="explore-island-glow pointer-events-none"
                      opacity={isSelected ? 0.55 : 0}
                      fill="#2EC4B6"
                      fillOpacity="0.38"
                      stroke="#2EC4B6"
                      strokeWidth="2.2"
                      strokeLinejoin="round"
                      filter="url(#exploreTurquoiseGlow)"
                    >
                      {island.shapes}
                    </g>

                    {/* Expanded Transparent Hit Buffer for small island precision */}
                    <g
                      fill="transparent"
                      stroke="transparent"
                      strokeWidth="14"
                      strokeLinejoin="round"
                      pointerEvents="all"
                    >
                      {island.shapes}
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Uniform Compact Destination Cards: 2-col phone, 3-col tablet, larger 3-col laptop */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-3 gap-2 sm:gap-3 lg:gap-6 items-stretch">
            {activeExploreIsland.places.slice(0, 6).map((item) => (
              <div
                key={item.id}
                className="explore-card relative overflow-hidden bg-[#0d2221]/95 border border-white/10 hover:border-[#2EC4B6]/45 rounded-2xl flex flex-col justify-between select-none transition-all duration-300 active:scale-[0.99]"
              >
                <div className="relative h-24 sm:h-28 lg:h-52 xl:h-56 w-full overflow-hidden bg-[#08191a] flex-shrink-0">
                  <img
                    src={item.image}
                    alt={item.name}
                    onError={(e) => {
                      if (!e.currentTarget.dataset.fallbackApplied) {
                        e.currentTarget.dataset.fallbackApplied = '1';
                        e.currentTarget.src = item.fallbackImage;
                      }
                    }}
                    className="explore-card-img w-full h-full object-cover will-change-transform"
                  />
                </div>

                <div className="p-2 sm:p-3 lg:p-5 space-y-0.5 lg:space-y-1.5 flex-1 flex flex-col justify-center">
                  <p className="text-[9px] sm:text-[10px] lg:text-[11px] font-bold uppercase tracking-[0.08em] text-[#2EC4B6] truncate">
                    {activeExploreIsland.name}
                  </p>
                  <h3 className="font-display font-semibold text-[12px] sm:text-sm lg:text-lg text-[#FBF5E9] leading-snug line-clamp-2">
                    {item.name}
                  </h3>
                </div>
              </div>
            ))}
          </div>

          {/* Single Action Link After List */}
          <div className="mt-4 sm:mt-6 lg:mt-8 flex justify-center sm:justify-start">
            <Link
              to="/discovery"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm lg:text-base font-extrabold text-[#2EC4B6] hover:text-[#F4A261] transition-colors"
            >
              Buka Local Discovery
              <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </section>

      {/* ─── Closing CTA Section (Seamless Unified Gradient) ── */}
      <section
        ref={ctaScopeRef}
        className="py-10 sm:py-14 lg:py-20 xl:py-24 relative overflow-hidden text-center"
      >
        <div className="relative max-w-2xl lg:max-w-3xl mx-auto px-3.5 sm:px-6 z-10">
          <h2 className="cta-reveal-item font-display text-[clamp(1.25rem,3.6vw,2.75rem)] font-bold text-[#FBF5E9] tracking-[-0.03em] mb-4 lg:mb-7 leading-[1.12]">
            Mulai Susun Rute Indonesia Anda
          </h2>

          <div className="cta-reveal-item flex justify-center">
            <button
              ref={magneticBtnRef}
              onClick={() => navigate('/create')}
              className="px-4 py-2 sm:px-6 sm:py-3 lg:px-8 lg:py-4 rounded-[6px] bg-[#F4A261] hover:bg-[#ef944c] text-[#07353E] font-semibold text-xs sm:text-sm lg:text-base inline-flex items-center justify-center gap-2 transition-colors active:scale-95 cursor-pointer will-change-transform"
            >
              Susun Perjalanan
              <ArrowRight size={15} strokeWidth={1.6} />
            </button>
          </div>
        </div>
      </section>

    </div>
  );
}
