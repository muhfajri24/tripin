import React, { useState, useEffect, useRef } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Navbar from '../components/Navbar';
import { PageTransition } from '../motion';

function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const location = useLocation();
  const mainRef = useRef(null);

  // Close mobile sidebar and reset scroll on route change
  useEffect(() => {
    setMobileSidebarOpen(false);
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [location.pathname]);

  return (
    <div className="flex min-h-[100dvh] bg-cream lg:h-[100dvh] lg:min-h-0 lg:overflow-hidden">
      {/* Mobile overlay */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 bg-charcoal/40 backdrop-blur-sm z-30 lg:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Modern Animated Sidebar */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        mobileOpen={mobileSidebarOpen}
        onMobileClose={() => setMobileSidebarOpen(false)}
      />

      {/* Main content viewport */}
      <div className="flex-1 flex flex-col min-w-0 lg:min-h-0 lg:overflow-hidden">
        <Navbar
          onMenuToggle={() => setMobileSidebarOpen(!mobileSidebarOpen)}
          sidebarCollapsed={sidebarCollapsed}
        />
        <main ref={mainRef} data-lenis-prevent className="flex-1 lg:min-h-0 lg:overflow-y-auto lg:overscroll-y-contain" style={{ WebkitOverflowScrolling: 'touch', touchAction: 'pan-y' }}>
          <div
            className={
              location.pathname === "/create"
                ? "w-full min-h-full"
                : "px-3 py-3 sm:px-5 sm:py-4 md:px-6 pb-6 lg:pb-8 max-w-6xl mx-auto"
            }
          >
            <PageTransition key={location.pathname}>
              <Outlet />
            </PageTransition>
          </div>
        </main>
      </div>
    </div>
  );
}

export default AppLayout;
