import { Fragment, useCallback, useEffect, useRef, useState } from "react";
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
import { t, tDynamic } from "../i18n";
import type { RouteState, RouteTab } from "../lib/router";
import { getToolById } from "../tools/registry";
import type { VisualKitMode, VisualKitTheme } from "../types/contract";

interface TopNavProps {
  mode: VisualKitMode;
  locale: Locale;
  activeTab: RouteTab;
  activeModuleKey?: string;
  activeToolId?: string;
  theme: VisualKitTheme;
  showThemeToggle: boolean;
  totalDocs?: number;
  totalRecipes?: number;
  onToggleLocale: () => void;
  onToggleTheme: () => void;
  onOpenSearch: () => void;
  onNavigate: (next: RouteState) => void;
}

interface MastheadModel {
  primaryLabel: string;
  subLabel?: string;
  primaryRoute: RouteState;
  isBrand: boolean;
}

/**
 * Resolves the Body Masthead title with a strict 2-level cap:
 * - Front Page (overview): `MODAN VISUAL`
 * - Top-level section without sub-module: section name (`ARCHIVE` / `RECIPES` / `STUDIO`)
 * - Top-level section with top-level sub-module: section name + sub-module (`ARCHIVE` + `THEORY`, `STUDIO` + `Prompt Studio`)
 * Never drills down into `sub_module`, article titles, recipe IDs, or inner tool panels.
 */
function resolveMastheadModel(
  activeTab: RouteTab,
  locale: Locale,
  activeModuleKey?: string,
  activeToolId?: string,
): MastheadModel {
  if (activeTab === "overview") {
    return {
      primaryLabel: BRAND_CONFIG.masthead,
      primaryRoute: { tab: "overview" },
      isBrand: true,
    };
  }

  if (activeTab === "recipes") {
    return {
      primaryLabel: t(locale, "nav.recipes"),
      primaryRoute: { tab: "recipes" },
      isBrand: false,
    };
  }

  if (activeTab === "tools") {
    const tool = activeToolId ? getToolById(activeToolId) : undefined;
    return {
      primaryLabel: t(locale, "nav.studio"),
      subLabel: tool ? tDynamic(locale, tool.titleKey, tool.id) : undefined,
      primaryRoute: { tab: "tools" },
      isBrand: false,
    };
  }

  // Knowledge Base (`kb`): ARCHIVE + optional top-level module (01–07)
  const mod = activeModuleKey
    ? CONTENT_NAV_MODULES.find((m) => m.key === activeModuleKey)
    : undefined;
  return {
    primaryLabel: t(locale, "nav.archive"),
    subLabel: mod ? (locale === "en" ? mod.labelEn : mod.labelZh) : undefined,
    primaryRoute: { tab: "kb" },
    isBrand: false,
  };
}

export function TopNav({
  mode,
  locale,
  activeTab,
  activeModuleKey,
  activeToolId,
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
  const sectionNavRef = useRef<HTMLDivElement | null>(null);
  const [navOverflow, setNavOverflow] = useState({ left: false, right: false });

  const updateNavOverflow = useCallback(() => {
    const el = sectionNavRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setNavOverflow({
      left: el.scrollLeft > 4,
      right: maxScroll > 4 && el.scrollLeft < maxScroll - 4,
    });
  }, []);

  useEffect(() => {
    if (isEmbedded) return;
    updateNavOverflow();
    window.addEventListener("resize", updateNavOverflow);
    return () => window.removeEventListener("resize", updateNavOverflow);
  }, [isEmbedded, locale, updateNavOverflow]);

  useEffect(() => {
    if (isEmbedded || !activeModuleKey) return;
    const container = sectionNavRef.current;
    if (!container) return;
    const activeBtn = container.querySelector<HTMLButtonElement>(
      'button[data-active="true"]',
    );
    if (activeBtn && typeof activeBtn.scrollIntoView === "function") {
      activeBtn.scrollIntoView({
        inline: "center",
        block: "nearest",
        behavior: "smooth",
      });
    }
    const timer = window.setTimeout(updateNavOverflow, 260);
    return () => window.clearTimeout(timer);
  }, [activeModuleKey, isEmbedded, updateNavOverflow]);

  const masthead = resolveMastheadModel(
    activeTab,
    locale,
    activeModuleKey,
    activeToolId,
  );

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
        <div className="vk-container vk-utility-bar-inner flex items-center justify-between gap-2">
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
              className="vk-utility-icon-btn vk-utility-locale-btn"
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
      {/* 1. Sticky Utility Bar (UI Chrome: Pure White --vk-bg-base, Sans 13px/700, SOLE Signal Yellow CTA) */}
      <div className="vk-utility-bar">
        <div className="vk-container vk-utility-bar-inner flex items-center justify-between gap-2 md:gap-3">
          {/* Left quick utility links */}
          <div className="flex min-w-0 items-center gap-1.5 md:gap-4">
            <div className="flex min-w-0 items-center gap-1.5 md:hidden">
              <BrandMark
                mode="standalone"
                compact={true}
                locale={locale}
                isHomeActive={activeTab === "overview"}
                onClick={handleBrandClick}
              />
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
            className="flex shrink-0 items-center gap-0.5 sm:gap-3"
          >
            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={t(locale, "nav.searchLabel")}
              title={t(locale, "nav.searchLabel")}
              className="vk-utility-icon-btn vk-icon-touch vk-utility-search-btn"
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

            <span
              aria-hidden="true"
              className="vk-nav-divider hidden sm:inline-block"
            />

            <button
              type="button"
              onClick={onToggleLocale}
              aria-label={t(locale, isEn ? "nav.switchToZh" : "nav.switchToEn")}
              title={isEn ? "EN / 中" : "中 / EN"}
              className="vk-utility-icon-btn vk-utility-locale-btn"
            >
              <span className={isEn ? "opacity-100" : "opacity-50"}>EN</span>
              <span aria-hidden="true" className="opacity-40">
                /
              </span>
              <span className={!isEn ? "opacity-100" : "opacity-50"}>中</span>
            </button>

            {showThemeToggle && (
              <>
                <span
                  aria-hidden="true"
                  className="vk-nav-divider hidden sm:inline-block"
                />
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
              className="vk-signal-btn ml-1 sm:ml-0"
            >
              {t(locale, "nav.studio")}
            </button>
          </div>
        </div>
      </div>

      {/* 2. Body Masthead (Locked Height on Desktop & Mobile, Zero EN/ZH Vertical Jump) */}
      <header className="vk-masthead">
        <div className="vk-container vk-masthead-grid">
          {/* Left issue index metadata (desktop only) */}
          <div className="vk-masthead-side hidden items-start md:flex">
            <span className="vk-eyebrow">
              {t(locale, "nav.mastheadEdition")}
            </span>
            <span className="vk-meta font-mono">
              {t(locale, "nav.mastheadIndex", {
                docs: totalDocs,
                recipes: totalRecipes,
              })}
            </span>
          </div>

          {/* Centered Masthead Lockup (Locked Height: Brand on Front Page, Top Section + Fixed Sub-Module Slot) */}
          <div className="vk-masthead-center">
            <button
              type="button"
              onClick={() => onNavigate(masthead.primaryRoute)}
              aria-label={
                masthead.isBrand ? BRAND_CONFIG.label : masthead.primaryLabel
              }
              aria-current={
                masthead.isBrand || !masthead.subLabel ? "page" : undefined
              }
              className="vk-masthead-wordmark"
            >
              {masthead.primaryLabel}
            </button>
            <span
              className="vk-eyebrow vk-masthead-sub"
              aria-current={masthead.subLabel ? "page" : undefined}
              aria-hidden={!masthead.subLabel || undefined}
              style={{
                visibility: masthead.subLabel ? "visible" : "hidden",
              }}
            >
              {masthead.subLabel || "\u00A0"}
            </span>
          </div>

          {/* Right minimal viewfinder mark + tagline (desktop only) */}
          <div className="vk-masthead-side hidden items-end text-right md:flex">
            <span className="inline-flex items-center gap-2">
              <svg
                width={14}
                height={14}
                viewBox="0 0 16 16"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                className="shrink-0"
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
              <span className="vk-eyebrow truncate">
                {t(locale, "nav.mastheadStandards")}
              </span>
            </span>
            <span className="vk-meta">
              {isEn ? BRAND_CONFIG.taglineEn : BRAND_CONFIG.taglineZh}
            </span>
          </div>
        </div>
      </header>

      {/* 3. Pipe-Separated Primary Section Nav (7 Modules: 01–07, No Duplicate ARCHIVE) */}
      <nav
        aria-label={t(locale, "nav.primaryLabel")}
        className="vk-section-nav"
      >
        <div className="vk-container vk-section-nav-scroll-wrap">
          {navOverflow.left && (
            <span
              aria-hidden="true"
              className="vk-section-nav-cue vk-section-nav-cue-left md:hidden"
            >
              ‹
            </span>
          )}
          <div
            ref={sectionNavRef}
            onScroll={updateNavOverflow}
            className="vk-nav-scroll flex w-full items-center justify-start gap-2.5 overflow-x-auto md:justify-center md:gap-3.5"
          >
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
          {navOverflow.right && (
            <span
              aria-hidden="true"
              className="vk-section-nav-cue vk-section-nav-cue-right md:hidden"
            >
              ›
            </span>
          )}
        </div>
      </nav>
    </>
  );
}
