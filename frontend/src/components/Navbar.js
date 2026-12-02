import React from 'react';
import { Menu } from 'lucide-react';
import { useLanguage } from '../services/i18n';

export default function Navbar({ onMenuToggle }) {
  const { t } = useLanguage();
  return (
    <header className="sticky top-0 z-30 h-12 px-3.5 md:px-6 flex items-center justify-between gap-3 bg-[#FFF9F0]/92 backdrop-blur-md border-b border-[#0B4F5C]/12 lg:hidden">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          aria-label={t('Buka menu', 'Open menu')}
          onClick={onMenuToggle}
          className="w-9 h-9 rounded-[6px] flex items-center justify-center text-[#0B4F5C] hover:bg-[#0B4F5C]/8 transition-colors"
        >
          <Menu size={18} strokeWidth={1.5} />
        </button>
      </div>
    </header>
  );
}
