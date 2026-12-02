import React, { useState, useEffect, useMemo, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { User, MapPin, Globe, Check } from "lucide-react";
import { toast } from "../motion/Toast";
import { useLanguage, USER_SETTINGS_STORAGE_KEY } from "../services/i18n";

const EASE = [0.22, 1, 0.36, 1];
const STORAGE_KEY = USER_SETTINGS_STORAGE_KEY;

const POPULAR_CITIES = [
  "Jakarta",
  "Yogyakarta",
  "Bandung",
  "Surabaya",
  "Denpasar",
  "Makassar",
  "Padang",
  "Medan",
  "Semarang",
  "Malang",
  "Solo (Surakarta)",
  "Balikpapan",
  "Banjarmasin",
  "Mataram",
  "Manado",
];

const LANGUAGE_OPTIONS = [
  { id: "Bahasa Indonesia", label: "Bahasa Indonesia" },
  { id: "English", label: "English" },
];

function readStoredSettings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...parsed,
        displayName: parsed?.displayName ?? "Penjelajah Nusantara",
        homeCity: parsed?.homeCity ?? "Jakarta",
        language: parsed?.language ?? "Bahasa Indonesia",
      };
    }
  } catch {}
  return {
    displayName: "Penjelajah Nusantara",
    homeCity: "Jakarta",
    language: "Bahasa Indonesia",
  };
}

export default function SettingsPage() {
  const reduced = useReducedMotion();
  const { t, setLanguage } = useLanguage();
  const cityRef = useRef(null);

  const [initialSettings, setInitialSettings] = useState(readStoredSettings);
  const [settings, setSettings] = useState(initialSettings);
  const [saveSuccessAnim, setSaveSuccessAnim] = useState(false);
  const [citySuggestions, setCitySuggestions] = useState([]);
  const [showCityDropdown, setShowCityDropdown] = useState(false);

  // Close city dropdown when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (cityRef.current && !cityRef.current.contains(e.target)) {
        setShowCityDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const isDirty = useMemo(
    () =>
      settings.displayName !== initialSettings.displayName ||
      settings.homeCity !== initialSettings.homeCity ||
      settings.language !== initialSettings.language,
    [settings, initialSettings],
  );

  const isFieldChanged = (key) => settings[key] !== initialSettings[key];

  const update = (key, val) => {
    setSettings((prev) => ({ ...prev, [key]: val }));
    if (key === "language") {
      setLanguage(val);
      setInitialSettings((prev) => ({ ...prev, language: val }));
      toast.success(
        val === "English"
          ? "Language changed to English"
          : "Bahasa diubah ke Bahasa Indonesia",
      );
    }
  };

  const handleRevert = () => {
    setSettings(initialSettings);
    setShowCityDropdown(false);
  };

  const handleSave = (e) => {
    if (e) e.preventDefault();
    try {
      let existing = {};
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        try {
          existing = JSON.parse(raw) || {};
        } catch {}
      }
      const next = {
        ...existing,
        displayName: settings.displayName,
        homeCity: settings.homeCity,
        language: settings.language,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setLanguage(next.language);
      setInitialSettings(next);
      setSettings(next);
      setSaveSuccessAnim(true);
      toast.success(
        next.language === "English" ? "Settings saved" : "Pengaturan tersimpan",
      );
      setTimeout(() => {
        setSaveSuccessAnim(false);
      }, 1500);
    } catch {
      toast.warning(t("Gagal menyimpan ke peramban", "Failed to save to browser"));
    }
  };

  const handleCityInput = (val) => {
    update("homeCity", val);
    if (!val.trim()) {
      setCitySuggestions([]);
      setShowCityDropdown(false);
      return;
    }
    const matches = POPULAR_CITIES.filter((c) =>
      c.toLowerCase().includes(val.toLowerCase()),
    );
    setCitySuggestions(matches);
    setShowCityDropdown(matches.length > 0);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-4 sm:space-y-5 pb-10 text-[#0B3B45]">
      {/* Open Editorial Header */}
      <header className="border-b border-[#0B4F5C]/12 pb-3 sm:pb-4 space-y-1.5 pt-1">
        <h1 className="editorial-title text-xl sm:text-2xl lg:text-[1.65rem] font-bold text-[#0A1A1C]">
          {t("Pengaturan", "Settings")}
        </h1>
        <p className="text-xs sm:text-sm editorial-body text-[#6B7E85]">
          {t(
            "Atur nama panggilan, kota asal, dan bahasa tampilan aplikasi.",
            "Manage your display name, home city, and application language.",
          )}
        </p>
      </header>

      <motion.form
        onSubmit={handleSave}
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0 : 0.35, ease: EASE }}
        className="editorial-paper editorial-frame-asym p-4 sm:p-6 space-y-5"
      >
        {/* Nama & Kota Asal */}
        <div className="space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[6px] bg-[#D5F5F1] text-[#0B4F5C] border border-[#0B4F5C]/12 flex items-center justify-center flex-shrink-0">
              <User size={18} strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="font-display font-bold tracking-[-0.02em] text-sm sm:text-base lg:text-lg text-[#0A1A1C]">
                {t("Identitas Penjelajah", "Traveler Identity")}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#6B7E85]">
                {t(
                  "Nama dan kota asal digunakan untuk personalisasi sapaan di Dashboard.",
                  "Your name and home city personalize your Dashboard greeting.",
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
            {/* Pengaturan Nama */}
            <div className="space-y-1.5">
              <label
                htmlFor="settings-display-name"
                className="text-[11px] sm:text-xs lg:text-sm font-semibold text-[#0A1A1C] flex items-center"
              >
                <span>{t("Nama Panggilan", "Display Name")}</span>
                {isFieldChanged("displayName") && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#F4A261] inline-block ml-1.5"
                    title={t("Perubahan belum disimpan", "Unsaved changes")}
                  />
                )}
              </label>
              <input
                id="settings-display-name"
                type="text"
                data-hide-cursor="true"
                value={settings.displayName}
                onChange={(e) => update("displayName", e.target.value)}
                placeholder={t("Contoh: Budi, Sari...", "e.g., Alex, Maya...")}
                className="w-full min-h-[36px] sm:min-h-[38px] lg:min-h-[42px] bg-[#FFF9F0]/75 border border-[#0B4F5C]/18 focus:border-[#0B4F5C] focus:bg-white rounded-[6px] px-3 py-1.5 lg:px-3.5 lg:py-2 text-xs sm:text-[13px] lg:text-sm text-[#0A1A1C] font-semibold outline-none transition-colors"
              />
            </div>

            {/* Kota Asal */}
            <div className="space-y-1.5 relative" ref={cityRef}>
              <label
                htmlFor="settings-home-city"
                className="text-[11px] sm:text-xs lg:text-sm font-semibold text-[#0A1A1C] flex items-center gap-1"
              >
                <MapPin size={13} strokeWidth={1.5} className="text-[#F4A261]" />
                <span>{t("Kota Asal", "Home City")}</span>
                {isFieldChanged("homeCity") && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#F4A261] inline-block ml-1"
                    title={t("Perubahan belum disimpan", "Unsaved changes")}
                  />
                )}
              </label>
              <input
                id="settings-home-city"
                type="text"
                data-hide-cursor="true"
                value={settings.homeCity}
                onChange={(e) => handleCityInput(e.target.value)}
                onFocus={() => {
                  if (settings.homeCity) {
                    const matches = POPULAR_CITIES.filter((c) =>
                      c.toLowerCase().includes(settings.homeCity.toLowerCase()),
                    );
                    setCitySuggestions(matches);
                    setShowCityDropdown(matches.length > 0);
                  }
                }}
                placeholder={t("Ketik nama kotamu...", "Type your city...")}
                className="w-full min-h-[36px] sm:min-h-[38px] lg:min-h-[42px] bg-[#FFF9F0]/75 border border-[#0B4F5C]/18 focus:border-[#0B4F5C] focus:bg-white rounded-[6px] px-3 py-1.5 lg:px-3.5 lg:py-2 text-xs sm:text-[13px] lg:text-sm text-[#0A1A1C] font-semibold outline-none transition-colors"
              />

              {showCityDropdown && (
                <div className="absolute top-full left-0 right-0 mt-1 bg-white border border-[#0B4F5C]/18 rounded-[6px] shadow-[0_12px_28px_-12px_rgba(11,79,92,0.22)] z-30 max-h-48 overflow-y-auto p-1">
                  {citySuggestions.map((cityName) => (
                    <button
                      key={cityName}
                      type="button"
                      onClick={() => {
                        update("homeCity", cityName);
                        setShowCityDropdown(false);
                      }}
                      className="w-full text-left px-2.5 py-1.5 lg:px-3 lg:py-2 text-xs sm:text-[13px] lg:text-sm font-semibold rounded-[4px] hover:bg-[#D5F5F1] text-[#0A1A1C] transition-colors"
                    >
                      {cityName}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Pengaturan Bahasa */}
        <div className="border-t border-[#0B4F5C]/12 pt-5 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-[6px] bg-[#D5F5F1] text-[#0B4F5C] border border-[#0B4F5C]/12 flex items-center justify-center flex-shrink-0">
              <Globe size={18} strokeWidth={1.5} />
            </div>
            <div>
              <h2 className="font-display font-bold tracking-[-0.02em] text-sm sm:text-base lg:text-lg text-[#0A1A1C] flex items-center">
                <span>{t("Bahasa Aplikasi", "Application Language")}</span>
                {isFieldChanged("language") && (
                  <span
                    className="w-2 h-2 rounded-full bg-[#F4A261] inline-block ml-1.5"
                    title={t("Perubahan belum disimpan", "Unsaved changes")}
                  />
                )}
              </h2>
              <p className="text-[11px] sm:text-xs text-[#6B7E85]">
                {t(
                  "Pilih bahasa utama yang ingin kamu gunakan.",
                  "Choose your preferred display language.",
                )}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:max-w-sm">
            {LANGUAGE_OPTIONS.map((lang) => {
              const isSelected = settings.language === lang.id;
              return (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => update("language", lang.id)}
                  className={`flex items-center justify-center gap-1.5 min-h-[36px] lg:min-h-[42px] px-3 py-1.5 lg:px-3.5 lg:py-2 rounded-[6px] text-[11.5px] sm:text-xs lg:text-sm font-semibold border transition-colors ${
                    isSelected
                      ? "bg-[#0B4F5C] text-[#FFF9F0] border-[#0B4F5C]"
                      : "bg-[#FFF9F0]/75 text-[#0B3B45] border-[#0B4F5C]/18 hover:border-[#0B4F5C]/40"
                  }`}
                >
                  {isSelected && (
                    <Check size={14} strokeWidth={1.75} className="text-[#2EC4B6]" />
                  )}
                  <span>{lang.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Action Footer */}
        <div className="border-t border-[#0B4F5C]/12 pt-5 flex flex-wrap items-center justify-between gap-3">
          <div className="text-[11px] sm:text-xs text-[#6B7E85]">
            {saveSuccessAnim ? (
              <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700">
                <Check size={14} strokeWidth={2} />
                {t("Perubahan tersimpan", "Changes saved")}
              </span>
            ) : isDirty ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#0B4F5C]">
                <span className="w-2 h-2 rounded-full bg-[#F4A261]" />
                {t("Ada perubahan yang belum disimpan", "You have unsaved changes")}
              </span>
            ) : (
              <span>{t("Semua pengaturan tersimpan di peramban.", "All settings are saved in your browser.")}</span>
            )}
          </div>

          <div className="flex items-center gap-2 ml-auto">
            {isDirty && (
              <button
                type="button"
                onClick={handleRevert}
                className="px-3.5 py-1.5 lg:px-4 lg:py-2 min-h-[36px] lg:min-h-[40px] rounded-[6px] border border-[#0B4F5C]/20 text-[11.5px] sm:text-xs lg:text-sm font-semibold text-[#0B3B45] hover:bg-[#EAF4F4]/60 transition-colors"
              >
                {t("Batalkan", "Cancel")}
              </button>
            )}
            <button
              type="submit"
              disabled={!isDirty && !saveSuccessAnim}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 lg:px-5 lg:py-2 min-h-[36px] lg:min-h-[40px] rounded-[6px] text-[11.5px] sm:text-xs lg:text-sm font-semibold bg-[#F4A261] hover:bg-[#ef944c] text-[#0B3B45] transition-colors disabled:opacity-45 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-[#2EC4B6]"
            >
              <Check size={14} strokeWidth={1.75} />
              <span>{t("Simpan", "Save")}</span>
            </button>
          </div>
        </div>
      </motion.form>
    </div>
  );
}
