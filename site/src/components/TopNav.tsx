import { Moon, Sun } from "lucide-react";
import {
  BRAND_CONFIG,
  CONTENT_NAV_MODULES,
  NAV_ICON_SIZE,
  NAV_ICON_STROKE_WIDTH,
  TOOLS_NAV_CONFIG,
} from "../config/modules";
import type { RouteState, RouteTab } from "../lib/router";
import type { VisualKitMode, VisualKitTheme } from "../types/contract";

interface TopNavProps {
  mode: VisualKitMode;
  activeTab: RouteTab;
  activeModuleKey?: string;
  theme: VisualKitTheme;
  showThemeToggle: boolean;
  onToggleTheme: () => void;
  onNavigate: (next: RouteState) => void;
}

export function TopNav({
  mode,
  activeTab,
  activeModuleKey,
  theme,
  showThemeToggle,
  onToggleTheme,
  onNavigate,
}: TopNavProps) {
  const BrandIcon = BRAND_CONFIG.icon;
  const ToolsIcon = TOOLS_NAV_CONFIG.icon;
  const isToolsActive = activeTab === "tools";
  const isEmbedded = mode === "embedded";

  const handleBrandClick = () => {
    if (isEmbedded) {
      onNavigate({ tab: "kb" });
    } else {
      onNavigate({ tab: "overview" });
    }
  };

  return (
    <header className="vk-header">
      <div
        className="mx-auto flex h-full max-w-[1200px] items-center justify-between gap-4"
        style={{ paddingInline: "var(--vk-container-px)" }}
      >
        {/* Left Brand: Minimalist Aperture mark + Serif wordmark */}
        <button
          type="button"
          onClick={handleBrandClick}
          aria-label={
            isEmbedded
              ? `${BRAND_CONFIG.label} ${BRAND_CONFIG.embeddedTooltip}`
              : `${BRAND_CONFIG.label} ${BRAND_CONFIG.tooltip}`
          }
          aria-current={
            !isEmbedded && activeTab === "overview" ? "page" : undefined
          }
          className="vk-nav-link shrink-0"
          style={{ color: "var(--vk-text-primary)" }}
        >
          <BrandIcon
            size={NAV_ICON_SIZE}
            strokeWidth={NAV_ICON_STROKE_WIDTH}
            aria-hidden="true"
            style={{ color: "var(--vk-primary-text)" }}
          />
          <span>{BRAND_CONFIG.label}</span>
        </button>

        {/* Center 6 Content Topic Links (Always Inline, Horizontal Scroll on Narrow Viewports) */}
        <nav
          aria-label="知识内容模块导航"
          className="vk-nav-scroll flex min-w-0 items-center gap-4 overflow-x-auto whitespace-nowrap lg:gap-6"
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
                className="vk-nav-link shrink-0"
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Right Utility Area: Buttonless Tools Pill + Minimal Theme Toggle */}
        <div
          aria-label="工具与显示设置"
          className="flex shrink-0 items-center gap-2 sm:gap-3"
        >
          <button
            type="button"
            onClick={() => onNavigate(TOOLS_NAV_CONFIG.route)}
            aria-label={TOOLS_NAV_CONFIG.label}
            aria-current={isToolsActive ? "page" : undefined}
            data-active={isToolsActive ? "true" : "false"}
            className="vk-pill-filter shrink-0"
          >
            <ToolsIcon
              size={NAV_ICON_SIZE - 1}
              strokeWidth={NAV_ICON_STROKE_WIDTH}
              aria-hidden="true"
            />
            <span>{TOOLS_NAV_CONFIG.label}</span>
          </button>

          {showThemeToggle && (
            <>
              <span aria-hidden="true" className="vk-nav-divider" />
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={
                  theme === "light" ? "切换至暗色模式" : "切换至亮色模式"
                }
                title={theme === "light" ? "切换至暗色模式" : "切换至亮色模式"}
                className="vk-link-subtle vk-touch-target vk-icon-touch px-1.5"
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
        </div>
      </div>
    </header>
  );
}
