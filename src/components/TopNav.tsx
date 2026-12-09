import { Fragment } from "react";
import { Moon, Search, Sun } from "lucide-react";
import { BrandMark } from "./BrandMark";
import {
  BRAND_CONFIG,
  CONTENT_NAV_MODULES,
  NAV_ICON_SIZE,
  NAV_ICON_STROKE_WIDTH,
  TOOLS_NAV_CONFIG,
  type Locale,
} from "../config/modules";
import { t } from "../i18n";
import type { RouteState, RouteTab } from "../lib/router";
import type { VisualKitMode, VisualKitTheme } from "../types/contract";

interface TopNavProps {
  mode: VisualKitMode;
  locale: Locale;
  activeTab: RouteTab;
  activeModuleKey?: string;
  theme: VisualKitTheme;
  showThemeToggle: boolean;
  totalDocs?: number;
  totalRecipes?: number;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNavigate: (next: RouteState) => void;
}

export function TopNav({
  mode,
  locale,
  activeTab,
  activeModuleKey,
  theme,
  showThemeToggle,
  totalDocs = 0,
  totalRecipes = 0,
  onToggleLocale,
  onToggleTheme,
  onOpenSearch,
  onNavigate,
}: TopNavProps) {
  const isEmbedded = mode === "embedded";
  const isEn = locale === "en";

  const handleBrandClick = () => {
    if (isEmbedded) {
      onNavigate({ tab: "kb" });
    } else {
      onNavigate({ tab: "overview" });
    }
  };

  if (isEmbedded) {
    return (
      <header className="vk-utility-bar">
        <div className="vk-container flex h-full items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <BrandMark
              mode="embedded"
              locale={locale}
              onClick={handleBrandClick}
            />
            <span aria-hidden="true" className="vk-nav-divider" />
            <nav
              aria-label={t(locale, "nav.modulesLabel")}
              className="vk-nav-scroll flex min-w-0 items-center gap-2.5 overflow-x-auto"
            >
              {CONTENT_NAV_MODULES.map((item) => {
                const isActive = activeModuleKey === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    aria-current={isActive ? "page" : undefined}
                    data-active={isActive ? "true" : "false"}
                    className="vk-utility-link shrink-0"
                  >
                    {isEn ? item.labelEn : item.labelZh}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={t(locale, "nav.searchLabel")}
              title={t(locale, "nav.searchLabel")}
              className="vk-utility-icon-btn"
            >
              <Search
                size={NAV_ICON_SIZE}
                strokeWidth={NAV_ICON_STROKE_WIDTH}
                aria-hidden="true"
              />
            </button>

            <button
              type="button"
              onClick={onToggleLocale}
              aria-label={t(locale, isEn ? "nav.switchToZh" : "nav.switchToEn")}
              className="vk-utility-icon-btn"
            >
              {isEn ? "中" : "EN"}
            </button>

            {showThemeToggle && (
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={t(
                  locale,
                  theme === "light" ? "nav.darkMode" : "nav.lightMode",
                )}
                className="vk-utility-icon-btn"
              >
                {theme === "light" ? (
                  <Moon
                    size={NAV_ICON_SIZE}
                    strokeWidth={NAV_ICON_STROKE_WIDTH}
                    aria-hidden="true"
                  />
                ) : (
                  <Sun
                    size={NAV_ICON_SIZE}
                    strokeWidth={NAV_ICON_STROKE_WIDTH}
                    aria-hidden="true"
                  />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() => onNavigate(TOOLS_NAV_CONFIG.route)}
              aria-current={activeTab === "tools" ? "page" : undefined}
              className="vk-signal-btn"
            >
              {t(locale, "nav.studio")}
            </button>
          </div>
        </div>
      </header>
    );
  }

  return (
    <>
      {/* 1. Sticky Utility Bar (UI Chrome: --vk-bg-surface, Sans 13px/700, SOLE Signal Yellow CTA) */}
      <div className="vk-utility-bar">
        <div className="vk-container flex h-full items-center justify-between gap-3">
          {/* Left quick utility links */}
          <div className="flex items-center gap-4">
            <div className="md:hidden">
              <BrandMark
                mode="standalone"
                locale={locale}
                isHomeActive={activeTab === "overview"}
                onClick={handleBrandClick}
              />
            </div>

            <div className="hidden items-center gap-4 md:flex">
              <button
                type="button"
                onClick={() => onNavigate({ tab: "overview" })}
                aria-current={activeTab === "overview" ? "page" : undefined}
                data-active={activeTab === "overview" ? "true" : "false"}
                className="vk-utility-link"
              >
                {t(locale, "nav.frontPage")}
              </button>
              <span aria-hidden="true" className="vk-nav-divider" />
              <button
                type="button"
                onClick={() => onNavigate({ tab: "kb" })}
                aria-current={activeTab === "kb" ? "page" : undefined}
                data-active={activeTab === "kb" ? "true" : "false"}
                className="vk-utility-link"
              >
                {t(locale, "nav.archive")}
              </button>
            </div>
          </div>

          {/* Right controls: Search + EN/中 + Theme + SOLE Signal Yellow Button */}
          <div
            aria-label={t(locale, "nav.utilitiesLabel")}
            className="flex shrink-0 items-center gap-2 sm:gap-3"
          >
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={t(locale, "nav.searchLabel")}
              title={t(locale, "nav.searchLabel")}
              className="vk-utility-icon-btn vk-icon-touch"
            >
              <Search
                size={NAV_ICON_SIZE}
                strokeWidth={NAV_ICON_STROKE_WIDTH}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">
                {t(locale, "nav.search")}
              </span>
            </button>

            <span aria-hidden="true" className="vk-nav-divider" />

            <button
              type="button"
              onClick={onToggleLocale}
              aria-label={t(locale, isEn ? "nav.switchToZh" : "nav.switchToEn")}
              title={isEn ? "EN / 中" : "中 / EN"}
              className="vk-utility-icon-btn"
            >
              <span className={isEn ? "opacity-100" : "opacity-50"}>EN</span>
              <span aria-hidden="true" className="opacity-40">
                /
              </span>
              <span className={!isEn ? "opacity-100" : "opacity-50"}>中</span>
            </button>

            {showThemeToggle && (
              <>
                <span aria-hidden="true" className="vk-nav-divider" />
                <button
                  type="button"
                  onClick={onToggleTheme}
                  aria-label={t(
                    locale,
                    theme === "light" ? "nav.darkMode" : "nav.lightMode",
                  )}
                  title={t(
                    locale,
                    theme === "light" ? "nav.darkMode" : "nav.lightMode",
                  )}
                  className="vk-utility-icon-btn vk-icon-touch"
                >
                  {theme === "light" ? (
                    <Moon
                      size={NAV_ICON_SIZE}
                      strokeWidth={NAV_ICON_STROKE_WIDTH}
                      aria-hidden="true"
                    />
                  ) : (
                    <Sun
                      size={NAV_ICON_SIZE}
                      strokeWidth={NAV_ICON_STROKE_WIDTH}
                      aria-hidden="true"
                    />
                  )}
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => onNavigate(TOOLS_NAV_CONFIG.route)}
              aria-current={activeTab === "tools" ? "page" : undefined}
              className="vk-signal-btn"
            >
              {t(locale, "nav.studio")}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Wordmark Masthead (Pure White --vk-bg-base, Centered Serif 40px/700) */}
      <header className="vk-masthead hidden md:block">
        <div className="vk-container grid grid-cols-[1fr_auto_1fr] items-center gap-4">
          {/* Left issue index metadata */}
          <div className="flex flex-col items-start gap-1">
            <span className="vk-eyebrow">
              {isEn ? "CURATED VISUAL EDITION" : "策展型视觉工程刊"}
            </span>
            <span className="vk-meta font-mono">
              {isEn
                ? `INDEX · ${totalDocs} NOTES · ${totalRecipes} RECIPES`
                : `收录 · ${totalDocs} 篇文档 · ${totalRecipes} 组配方`}
            </span>
          </div>

          {/* Centered MODAN VISUAL Masthead */}
          <div className="text-center">
            <button
              type="button"
              onClick={handleBrandClick}
              aria-label={BRAND_CONFIG.label}
              aria-current={activeTab === "overview" ? "page" : undefined}
              className="vk-masthead-wordmark"
            >
              {BRAND_CONFIG.masthead}
            </button>
          </div>

          {/* Right minimal viewfinder mark + tagline */}
          <div className="flex flex-col items-end gap-1 text-right">
            <span className="inline-flex items-center gap-2">
              <svg
                width={14}
                height={14}
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-hidden="true"
              >
                <path
                  d="M2 5.5V2H5.5M10.5 2H14V5.5M14 10.5V14H10.5M5.5 14H2V10.5"
                  stroke="currentColor"
                  strokeWidth={1.3}
                  strokeLinecap="square"
                />
                <circle cx="8" cy="8" r="2.2" fill="var(--vk-accent-signal)" />
              </svg>
              <span className="vk-eyebrow">
                {isEn ? "STANDARDS & TOOLS" : "美学与调色标准"}
              </span>
            </span>
            <span className="vk-meta">
              {isEn ? BRAND_CONFIG.taglineEn : BRAND_CONFIG.taglineZh}
            </span>
          </div>
        </div>
      </header>

      {/* 3. Pipe-Separated Primary Section Nav (7 Modules: 01–07) */}
      <nav
        aria-label={t(locale, "nav.primaryLabel")}
        className="vk-section-nav"
      >
        <div className="vk-container">
          <div className="vk-nav-scroll flex items-center justify-start gap-2.5 overflow-x-auto md:justify-center md:gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate({ tab: "kb" })}
              aria-current={
                activeTab === "kb" && !activeModuleKey ? "page" : undefined
              }
              data-active={activeTab === "kb" ? "true" : "false"}
              className="vk-section-nav-link shrink-0 md:hidden"
            >
              {t(locale, "nav.archive")}
            </button>
            <span aria-hidden="true" className="vk-pipe-sep md:hidden">
              |
            </span>
            {CONTENT_NAV_MODULES.map((item, idx) => {
              const isActive = activeModuleKey === item.key;
              return (
                <Fragment key={item.key}>
                  {idx > 0 && (
                    <span aria-hidden="true" className="vk-pipe-sep">
                      |
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => onNavigate(item.route)}
                    aria-current={isActive ? "page" : undefined}
                    data-active={isActive ? "true" : "false"}
                    className="vk-section-nav-link shrink-0"
                  >
                    {isEn ? item.labelEn : item.labelZh}
                  </button>
                </Fragment>
              );
            })}
          </div>
        </div>
      </nav>
    </>
  );
}
