import { ArrowRight, SlidersHorizontal, Wrench } from "lucide-react";
import { getModuleIcon } from "../config/modules";
import type { RouteState } from "../lib/router";
import type { ContentIndex, ContentModuleMeta } from "../types/content";

interface OverviewPageProps {
  index: ContentIndex | null;
  onNavigate: (next: RouteState) => void;
}

export function OverviewPage({ index, onNavigate }: OverviewPageProps) {
  const docModules: ContentModuleMeta[] = (index?.modules ?? []).filter(
    (mod) => mod.key !== "03-parameters-recipes",
  );
  const totalRecipes = index?.totalRecipes ?? 0;

  return (
    <div
      className="mx-auto max-w-[1200px] py-6 sm:py-8"
      style={{
        paddingInline: "var(--vk-container-px)",
        backgroundColor: "var(--vk-bg-base)",
      }}
    >
      {/* Compact Single-Line Header */}
      <div
        className="mb-6 flex items-center justify-between gap-4 border-b pb-3.5"
        style={{ borderColor: "var(--vk-border-default)" }}
      >
        <h1
          className="text-[18px] font-medium leading-[1.3] tracking-[0.02em]"
          style={{ color: "var(--vk-text-primary)" }}
        >
          模块导航
        </h1>
        <button
          type="button"
          onClick={() => onNavigate({ tab: "kb" })}
          className="vk-link vk-link-accent shrink-0"
        >
          <span>全部文档</span>
          <ArrowRight size={14} strokeWidth={1.35} aria-hidden="true" />
        </button>
      </div>

      {/* Group 1: Knowledge Base Modules (6 items) */}
      <section aria-labelledby="vk-hub-docs-heading">
        <h2 id="vk-hub-docs-heading" className="vk-meta-label mb-3">
          知识文档
        </h2>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {docModules.map((mod) => {
            const Icon = getModuleIcon(mod.key);
            const isEmpty = mod.docCount === 0;

            return (
              <button
                key={mod.key}
                type="button"
                onClick={() => onNavigate({ tab: "kb", moduleKey: mod.key })}
                className="vk-hub-card group"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <Icon
                      size={16}
                      strokeWidth={1.45}
                      aria-hidden="true"
                      className="shrink-0"
                      style={{
                        color: isEmpty
                          ? "var(--vk-text-muted)"
                          : "var(--vk-primary-text)",
                      }}
                    />
                    <span className="vk-hub-card-title truncate text-[15px] font-medium leading-[1.4]">
                      {mod.title}
                    </span>
                  </div>

                  <span
                    className="shrink-0 px-2 py-0.5 font-mono text-[12px] leading-[1.3]"
                    style={
                      isEmpty
                        ? {
                            color: "var(--vk-text-muted)",
                            backgroundColor: "transparent",
                          }
                        : {
                            color: "var(--vk-primary-text)",
                            backgroundColor: "var(--vk-primary-subtle)",
                          }
                    }
                  >
                    {mod.docCount} 篇
                  </span>
                </div>

                <p
                  className="mt-2 line-clamp-2 text-[13px] leading-[1.6]"
                  style={{ color: "var(--vk-text-secondary)" }}
                >
                  {mod.description}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Group 2: Recipes & Tools (2 items) */}
      <section aria-labelledby="vk-hub-tools-heading" className="mt-6">
        <h2 id="vk-hub-tools-heading" className="vk-meta-label mb-3">
          配方与工具
        </h2>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => onNavigate({ tab: "recipes" })}
            className="vk-hub-card group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <SlidersHorizontal
                  size={16}
                  strokeWidth={1.45}
                  aria-hidden="true"
                  className="shrink-0"
                  style={{ color: "var(--vk-primary-text)" }}
                />
                <span className="vk-hub-card-title truncate text-[15px] font-medium leading-[1.4]">
                  参数配方库
                </span>
              </div>

              <span
                className="shrink-0 px-2 py-0.5 font-mono text-[12px] leading-[1.3]"
                style={
                  totalRecipes > 0
                    ? {
                        color: "var(--vk-primary-text)",
                        backgroundColor: "var(--vk-primary-subtle)",
                      }
                    : {
                        color: "var(--vk-text-muted)",
                        backgroundColor: "transparent",
                      }
                }
              >
                {totalRecipes} 组
              </span>
            </div>

            <p
              className="mt-2 line-clamp-2 text-[13px] leading-[1.6]"
              style={{ color: "var(--vk-text-secondary)" }}
            >
              标准 JSON
              调色配方检索、光影与色彩参数摘要检视，以及宿主预设一键回传。
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate({ tab: "tools" })}
            className="vk-hub-card group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Wrench
                  size={16}
                  strokeWidth={1.45}
                  aria-hidden="true"
                  className="shrink-0"
                  style={{ color: "var(--vk-primary-text)" }}
                />
                <span className="vk-hub-card-title truncate text-[15px] font-medium leading-[1.4]">
                  工具箱
                </span>
              </div>

              <span
                className="shrink-0 px-2 py-0.5 font-mono text-[12px] leading-[1.3]"
                style={{
                  color: "var(--vk-text-muted)",
                  backgroundColor: "var(--vk-bg-surface)",
                }}
              >
                扩展槽位
              </span>
            </div>

            <p
              className="mt-2 line-clamp-2 text-[13px] leading-[1.6]"
              style={{ color: "var(--vk-text-secondary)" }}
            >
              预设解析、WebGL 调色预览、白平衡模拟与曝光光学计算等衍生工具入口。
            </p>
          </button>
        </div>
      </section>
    </div>
  );
}
