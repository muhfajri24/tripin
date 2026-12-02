import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LayoutDashboard, Sparkles, Compass, BookOpen, Heart, Settings,
  ChevronLeft, ChevronRight, X
} from 'lucide-react';
import clsx from 'clsx';
import logoFull from '../assets/logo-full.png';
import logoIcon from '../assets/logo-icon.png';
import { loadTrips } from '../services/itineraryStorage';
import { AnimatedIcon, MagneticButton, useReducedMotion } from '../motion';
import { useLanguage } from '../services/i18n';

const navItems = [
  { id: 'Dashboard', en: 'Dashboard', icon: LayoutDashboard, path: '/dashboard', anim: 'bounce' },
  { id: 'Eksplorasi Lokal', en: 'Local Discovery', icon: Compass, path: '/discovery', anim: 'rotate' },
  { id: 'Rencana Saya', en: 'My Itineraries', icon: BookOpen, path: '/my-itineraries', dynamicBadge: 'trips', anim: 'scale' },
  { id: 'Tempat Tersimpan', en: 'Saved Places', icon: Heart, path: '/saved', anim: 'pulse' },
  { id: 'Pengaturan', en: 'Settings', icon: Settings, path: '/settings', anim: 'rotate' },
];

function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onMobileClose }) {
  const navigate = useNavigate();
  const location = useLocation();
  const prefersReduced = useReducedMotion();

  const [tripCount, setTripCount] = useState(0);

  useEffect(() => {
    const refresh = () => {
      try {
        setTripCount(loadTrips().length);
      } catch (e) {
        setTripCount(0);
      }
    };
    refresh();
    window.addEventListener('tripin:trips-changed', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('tripin:trips-changed', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [location.pathname]);

  return (
    <>
      {/* Desktop Animated Sidebar */}
      <motion.aside
        layout
        transition={{
          duration: prefersReduced ? 0 : 0.28,
          ease: [0.22, 1, 0.36, 1],
        }}
        className={clsx(
          'hidden lg:flex flex-col text-[#FFF9F0] relative z-20 flex-shrink-0 select-none bg-[#0d2221] border-r border-white/10',
          collapsed ? 'w-[68px]' : 'w-[232px]'
        )}
      >
        <SidebarContent
          collapsed={collapsed}
          onToggleCollapse={onToggleCollapse}
          navigate={navigate}
          tripCount={tripCount}
          prefersReduced={prefersReduced}
        />
      </motion.aside>

      {/* Mobile Drawer with Backdrop Slide */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{
              type: 'spring',
              damping: 25,
              stiffness: 280,
            }}
            aria-hidden={!mobileOpen}
            className="flex lg:hidden flex-col text-[#FFF9F0] fixed left-0 top-0 h-full z-40 w-[264px] select-none bg-[#0d2221] border-r border-white/10"
          >
            <SidebarContent
              collapsed={false}
              onToggleCollapse={onMobileClose}
              navigate={navigate}
              isMobile
              onClose={onMobileClose}
              tripCount={tripCount}
              prefersReduced={prefersReduced}
            />
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  );
}

function SidebarContent({
  collapsed,
  onToggleCollapse,
  navigate,
  isMobile,
  onClose,
  tripCount,
  prefersReduced,
}) {
  const [hoveredItem, setHoveredItem] = useState(null);
  const { t } = useLanguage();

  return (
    <div className="flex flex-col h-full py-4 px-3">
      {/* Brand Header */}
      <div
        className={clsx(
          'flex items-center pb-4 mb-3 border-b',
          collapsed ? 'justify-center' : 'justify-between px-2'
        )}
        style={{ borderColor: 'rgba(255, 255, 255, 0.08)' }}
      >
        {!collapsed ? (
          <button
            onClick={() => navigate('/')}
            className="flex items-center focus:outline-none transition-transform active:scale-95"
            aria-label={t('Kembali ke Beranda', 'Back to Home')}
          >
            <img
              src={logoFull}
              alt="TRIPIN"
              className="h-8 w-auto object-contain"
            />
          </button>
        ) : (
          <button
            onClick={() => navigate('/')}
            className="flex items-center justify-center p-1 focus:outline-none transition-transform active:scale-95"
            title="TRIPIN"
            aria-label={t('Kembali ke Beranda', 'Back to Home')}
          >
            <img
              src={logoIcon}
              alt="TRIPIN"
              className="w-8 h-8 object-contain"
            />
          </button>
        )}

        {!isMobile ? (
          <button
            onClick={onToggleCollapse}
            className="w-6 h-6 rounded-lg flex items-center justify-center text-white/50 hover:text-white hover:bg-white/10 transition-colors focus:outline-none"
            title={collapsed ? t('Perluas Menu', 'Expand Menu') : t('Ciutkan Menu', 'Collapse Menu')}
            aria-label={collapsed ? t('Perluas Menu', 'Expand Menu') : t('Ciutkan Menu', 'Collapse Menu')}
          >
            {collapsed ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
          </button>
        ) : (
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-white/60 hover:text-white hover:bg-white/10 focus:outline-none"
            aria-label={t('Tutup menu', 'Close menu')}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Primary CTA: AI Trip Planner */}
      <div className="mb-4">
        {!collapsed ? (
          <MagneticButton
            onClick={() => {
              navigate('/create');
              if (isMobile && onClose) onClose();
            }}
            className="w-full flex items-center justify-center gap-2 rounded-[6px] px-3.5 py-2.5 font-semibold text-xs bg-[#F4A261] hover:bg-[#ef944c] text-[#0B3B45] transition-colors group relative overflow-hidden"
            aria-label={t('Perencana AI', 'AI Trip Planner')}
          >
            <AnimatedIcon icon={Sparkles} size={15} animation="bounce" />
            <span className="tracking-tight">{t('Perencana AI', 'AI Trip Planner')}</span>
          </MagneticButton>
        ) : (
          <div className="relative group flex justify-center">
            <MagneticButton
              onClick={() => navigate('/create')}
              className="w-10 h-10 flex items-center justify-center rounded-[6px] bg-[#F4A261] hover:bg-[#ef944c] text-[#0B3B45] transition-colors"
              aria-label={t('Perencana AI', 'AI Trip Planner')}
            >
              <Sparkles size={15} strokeWidth={1.6} />
            </MagneticButton>

            {/* Collapsed Tooltip */}
            <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 hidden group-hover:flex items-center px-2.5 py-1.5 rounded-lg bg-[#1a3836] border border-white/15 text-white text-xs font-semibold whitespace-nowrap shadow-xl z-50 pointer-events-none">
              {t('Perencana AI', 'AI Trip Planner')}
            </div>
          </div>
        )}
      </div>

      {/* Nav Items with Shared Layout Pill Transition */}
      <nav className="flex-1 space-y-1 relative">
        {navItems.map((item) => {
          const itemLabel = t(item.id, item.en);
          let countBadge = null;
          if (item.dynamicBadge === 'trips' && tripCount > 0) countBadge = tripCount;

          return (
            <div
              key={item.path}
              className="relative"
              onMouseEnter={() => setHoveredItem(item.path)}
              onMouseLeave={() => setHoveredItem(null)}
            >
              <NavLink
                to={item.path}
                aria-label={itemLabel}
                title={collapsed ? itemLabel : ''}
                onClick={() => {
                  if (isMobile && onClose) onClose();
                }}
                className={({ isActive }) =>
                  clsx(
                    'flex items-center gap-3 rounded-xl px-3 py-2.5 min-h-[44px] text-xs font-semibold relative transition-colors group z-10',
                    collapsed ? 'justify-center px-2' : '',
                    isActive
                      ? 'text-white font-bold'
                      : 'text-white/60 hover:text-white'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {/* Active Sliding Pill (Shared Layout Animation) */}
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={
                          prefersReduced
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 350, damping: 28 }
                        }
                        className="absolute inset-0 rounded-[6px] bg-white/10 border border-white/10 z-[-1]"
                      >
                        {/* Crisp 2px edge rule */}
                        <div className="absolute left-0 top-1.5 bottom-1.5 w-[2px] bg-[#2EC4B6]" />
                      </motion.div>
                    )}

                    <AnimatedIcon
                      icon={item.icon}
                      size={18}
                      animation={item.anim}
                      active={isActive}
                      className={clsx(
                        'flex-shrink-0 transition-colors',
                        isActive
                          ? 'text-turquoise'
                          : 'text-white/50 group-hover:text-white'
                      )}
                    />

                    {!collapsed && (
                      <span className="flex-1 text-left truncate">{itemLabel}</span>
                    )}

                    {!collapsed && countBadge !== null && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/15 text-white/90">
                        {countBadge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>

              {/* Floating Tooltip in Collapsed Mode */}
              {collapsed && hoveredItem === item.path && (
                <motion.div
                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6, scale: 0.95 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -6, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-full ml-3 top-1/2 -translate-y-1/2 flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#143230] border border-white/15 text-white text-xs font-semibold whitespace-nowrap shadow-2xl z-50 pointer-events-none"
                >
                  <span>{itemLabel}</span>
                  {countBadge !== null && (
                    <span className="bg-white/20 text-[10px] px-1 rounded-full">
                      {countBadge}
                    </span>
                  )}
                </motion.div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}

export default Sidebar;
