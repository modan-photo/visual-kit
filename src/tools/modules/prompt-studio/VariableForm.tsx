import { useState } from "react";
import { BookOpen, ChevronDown, Minus, Plus, RotateCcw, X } from "lucide-react";
import type { Locale } from "@/config/modules";
import { t } from "@/i18n";
import {
  clampNumber,
  isValueModified,
  type TemplateValue,
  type TemplateValues,
} from "@tools/shared/ai-compiler/template-engine";
import type { PromptVariable } from "@tools/types";

interface VariableFormProps {
  variables: readonly PromptVariable[];
  values: TemplateValues;
  locale: Locale;
  hasStyleDocs: boolean;
  flashedKey: string | null;
  onChange: (key: string, value: TemplateValue) => void;
  onResetField: (key: string) => void;
  onOpenKbForField: (key: string) => void;
  registerFieldRef: (key: string, el: HTMLElement | null) => void;
}

interface TagsFieldProps {
  variable: PromptVariable & { type: "tags" };
  items: string[];
  locale: Locale;
  inputId: string;
  onChange: (next: string[]) => void;
}

function TagsField({
  variable,
  items,
  locale,
  inputId,
  onChange,
}: TagsFieldProps) {
  const [draft, setDraft] = useState("");

  const addDraft = () => {
    const incoming = draft
      .split(/[,，、]/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    const next = [...items];
    for (const tag of incoming) {
      if (!next.includes(tag)) next.push(tag);
    }
    onChange(next);
    setDraft("");
  };

  const removeTag = (tag: string) => {
    onChange(items.filter((item) => item !== tag));
  };

  return (
    <div className="flex flex-col gap-2">
      {items.length > 0 ? (
        <div className="vk-ps-tags" role="list" aria-label={variable.label}>
          {items.map((tag) => (
            <span key={tag} role="listitem" className="vk-ps-tag">
              <span>{tag}</span>
              <button
                type="button"
                className="vk-ps-tag-remove"
                onClick={() => removeTag(tag)}
                aria-label={t(locale, "ps.removeTag", { tag })}
              >
                <X size={12} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="vk-meta">{t(locale, "ps.noTags")}</p>
      )}

      <div className="vk-ps-inline-form">
        <input
          id={inputId}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addDraft();
            }
          }}
          placeholder={t(locale, "ps.addTagPlaceholder")}
          className="vk-ps-input"
        />
        <button
          type="button"
          onClick={addDraft}
          disabled={!draft.trim()}
          className="vk-action-btn shrink-0"
        >
          <Plus size={12} strokeWidth={1.75} aria-hidden="true" />
          <span>{t(locale, "ps.addTag")}</span>
        </button>
      </div>
    </div>
  );
}

export function VariableForm({
  variables,
  values,
  locale,
  hasStyleDocs,
  flashedKey,
  onChange,
  onResetField,
  onOpenKbForField,
  registerFieldRef,
}: VariableFormProps) {
  return (
    <div className="flex flex-col">
      {variables.map((variable) => {
        const value = values[variable.key];
        const modified = isValueModified(value, variable);
        const inputId = `vk-ps-field-${variable.key}`;
        const canInjectKb =
          hasStyleDocs &&
          (variable.type === "text" || variable.type === "tags");

        return (
          <div
            key={variable.key}
            ref={(el) => registerFieldRef(variable.key, el)}
            data-modified={modified ? "true" : "false"}
            data-flash={flashedKey === variable.key ? "true" : "false"}
            className="vk-ps-field"
          >
            <div className="vk-ps-field-head">
              <div className="flex min-w-0 flex-wrap items-baseline gap-2">
                <label htmlFor={inputId} className="vk-ui-label">
                  {variable.label}
                </label>
                <span className="vk-ps-key">{`{{${variable.key}}}`}</span>
              </div>

              <div className="flex items-center gap-3">
                {canInjectKb && (
                  <button
                    type="button"
                    onClick={() => onOpenKbForField(variable.key)}
                    className="vk-action-link"
                    aria-label={t(locale, "ps.kb.openFor", {
                      label: variable.label,
                    })}
                  >
                    <BookOpen size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "ps.kb.open")}</span>
                  </button>
                )}

                {modified && (
                  <button
                    type="button"
                    onClick={() => onResetField(variable.key)}
                    className="vk-action-link"
                    aria-label={t(locale, "ps.resetFieldLabel", {
                      label: variable.label,
                    })}
                  >
                    <RotateCcw size={12} strokeWidth={1.6} aria-hidden="true" />
                    <span>{t(locale, "ps.resetField")}</span>
                  </button>
                )}
              </div>
            </div>

            {variable.type === "select" &&
              (variable.options.length <= 4 ? (
                <div
                  id={inputId}
                  role="radiogroup"
                  aria-label={variable.label}
                  className="vk-ps-seg"
                >
                  {variable.options.map((option) => {
                    const checked =
                      String(value ?? variable.default) === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        role="radio"
                        aria-checked={checked}
                        onClick={() => onChange(variable.key, option)}
                        className="vk-ps-seg-btn"
                      >
                        {option}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="vk-ps-select-wrap">
                  <select
                    id={inputId}
                    value={String(value ?? variable.default)}
                    onChange={(e) => onChange(variable.key, e.target.value)}
                    className="vk-ps-input"
                  >
                    {variable.options.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    size={14}
                    strokeWidth={1.6}
                    className="vk-ps-select-icon"
                    aria-hidden="true"
                  />
                </div>
              ))}

            {variable.type === "text" &&
              (variable.default.length > 24 ||
              variable.default.includes("\n") ||
              String(value ?? "").length > 36 ? (
                <textarea
                  id={inputId}
                  rows={2}
                  value={String(value ?? "")}
                  onChange={(e) => onChange(variable.key, e.target.value)}
                  placeholder={variable.default}
                  className="vk-ps-input"
                />
              ) : (
                <input
                  id={inputId}
                  type="text"
                  value={String(value ?? "")}
                  onChange={(e) => onChange(variable.key, e.target.value)}
                  placeholder={variable.default}
                  className="vk-ps-input"
                />
              ))}

            {variable.type === "number" &&
              (() => {
                const currentNum =
                  typeof value === "number" ? value : variable.default;
                const atMin =
                  typeof variable.min === "number" &&
                  currentNum <= variable.min;
                const atMax =
                  typeof variable.max === "number" &&
                  currentNum >= variable.max;

                return (
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="vk-ps-stepper">
                      <button
                        type="button"
                        className="vk-ps-stepper-btn"
                        disabled={atMin}
                        onClick={() =>
                          onChange(
                            variable.key,
                            clampNumber(currentNum - 1, variable),
                          )
                        }
                        aria-label={t(locale, "ps.decrease", {
                          label: variable.label,
                        })}
                      >
                        <Minus
                          size={13}
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      </button>
                      <input
                        id={inputId}
                        type="number"
                        min={variable.min}
                        max={variable.max}
                        value={currentNum}
                        onChange={(e) => {
                          const next = Number(e.target.value);
                          if (Number.isFinite(next)) {
                            onChange(variable.key, clampNumber(next, variable));
                          }
                        }}
                        className="vk-ps-input"
                      />
                      <button
                        type="button"
                        className="vk-ps-stepper-btn"
                        disabled={atMax}
                        onClick={() =>
                          onChange(
                            variable.key,
                            clampNumber(currentNum + 1, variable),
                          )
                        }
                        aria-label={t(locale, "ps.increase", {
                          label: variable.label,
                        })}
                      >
                        <Plus size={13} strokeWidth={1.75} aria-hidden="true" />
                      </button>
                    </div>

                    {typeof variable.min === "number" &&
                      typeof variable.max === "number" && (
                        <span className="vk-meta font-mono">
                          {t(locale, "ps.range", {
                            min: variable.min,
                            max: variable.max,
                          })}
                        </span>
                      )}
                  </div>
                );
              })()}

            {variable.type === "tags" && (
              <TagsField
                variable={variable}
                items={Array.isArray(value) ? value : variable.default}
                locale={locale}
                inputId={inputId}
                onChange={(next) => onChange(variable.key, next)}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}
