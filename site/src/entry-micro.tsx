import { StrictMode } from "react";
import { createRoot, type Root } from "react-dom/client";
import microStyles from "./index.css?inline";
import { App } from "./App";
import type { VisualKitProps, VisualKitTheme } from "./types/contract";

export type {
  VisualKitMode,
  VisualKitProps,
  VisualKitTheme,
} from "./types/contract";

export interface MountOptions {
  /** Use Shadow DOM to isolate styles from the host application (default: true). */
  shadowDom?: boolean;
}

interface MountedInstance {
  root: Root;
  wrapper?: HTMLDivElement;
}

const PROPERTY_STYLE_ID = "visual-kit-tw-properties";
const LIGHT_DOM_STYLE_ID = "visual-kit-styles";
const instances = new WeakMap<HTMLElement, MountedInstance>();

function ensureDocumentProperties(cssText: string): void {
  if (
    typeof document === "undefined" ||
    document.getElementById(PROPERTY_STYLE_ID)
  ) {
    return;
  }

  const propertyRules = cssText.match(/@property\s+[^{]+\{[^}]*\}/g);
  if (!propertyRules || propertyRules.length === 0) {
    return;
  }

  const style = document.createElement("style");
  style.id = PROPERTY_STYLE_ID;
  style.textContent = propertyRules.join("\n");
  document.head.appendChild(style);
}

function ensureLightDomStyles(cssText: string): void {
  if (
    typeof document === "undefined" ||
    document.getElementById(LIGHT_DOM_STYLE_ID)
  ) {
    return;
  }

  const style = document.createElement("style");
  style.id = LIGHT_DOM_STYLE_ID;
  style.textContent = cssText;
  document.head.appendChild(style);
}

function createShadowMountTarget(host: HTMLElement): HTMLDivElement {
  ensureDocumentProperties(microStyles);

  const shadowRoot = host.shadowRoot ?? host.attachShadow({ mode: "open" });
  shadowRoot.replaceChildren();

  const style = document.createElement("style");
  style.textContent = microStyles;

  const target = document.createElement("div");
  target.dataset.visualKitApp = "";

  shadowRoot.append(style, target);
  return target;
}

function renderApp(root: Root, props: VisualKitProps): void {
  const resolvedProps: VisualKitProps = {
    ...props,
    mode: props.mode ?? "embedded",
  };

  root.render(
    <StrictMode>
      <App {...resolvedProps} />
    </StrictMode>,
  );
}

export function mount(
  container: HTMLElement,
  props: VisualKitProps = {},
  options: MountOptions = {},
): void {
  let instance = instances.get(container);

  if (!instance) {
    const useShadowDom = options.shadowDom ?? true;

    if (useShadowDom) {
      const wrapper = document.createElement("div");
      wrapper.dataset.visualKitHost = "";
      container.appendChild(wrapper);
      const target = createShadowMountTarget(wrapper);
      instance = { root: createRoot(target), wrapper };
    } else {
      ensureLightDomStyles(microStyles);
      instance = { root: createRoot(container) };
    }

    instances.set(container, instance);
  }

  renderApp(instance.root, props);
}

export function unmount(container: HTMLElement): void {
  const instance = instances.get(container);
  if (!instance) {
    return;
  }

  instance.root.unmount();
  instance.wrapper?.remove();
  instances.delete(container);
}

function normalizeTheme(raw: string | null): VisualKitTheme | undefined {
  if (raw === "light" || raw === "dark") {
    return raw;
  }
  return undefined;
}

export class VisualKitElement extends HTMLElement {
  private root: Root | null = null;
  private _onTopicChange?: (topicId: string) => void;
  private _onApplyPreset?: (preset: Record<string, unknown>) => void;

  static get observedAttributes(): string[] {
    return ["asset-base-url", "active-topic", "theme"];
  }

  get assetBaseUrl(): string | undefined {
    return this.getAttribute("asset-base-url") ?? undefined;
  }

  set assetBaseUrl(value: string | undefined) {
    if (value == null) {
      this.removeAttribute("asset-base-url");
    } else {
      this.setAttribute("asset-base-url", value);
    }
  }

  get activeTopic(): string | undefined {
    return this.getAttribute("active-topic") ?? undefined;
  }

  set activeTopic(value: string | undefined) {
    if (value == null) {
      this.removeAttribute("active-topic");
    } else {
      this.setAttribute("active-topic", value);
    }
  }

  get theme(): VisualKitTheme | undefined {
    return normalizeTheme(this.getAttribute("theme"));
  }

  set theme(value: VisualKitTheme | undefined) {
    if (value == null) {
      this.removeAttribute("theme");
    } else {
      this.setAttribute("theme", value);
    }
  }

  get onTopicChange(): ((topicId: string) => void) | undefined {
    return this._onTopicChange;
  }

  set onTopicChange(fn: ((topicId: string) => void) | undefined) {
    this._onTopicChange = fn;
    if (this.isConnected && this.root) {
      this.render();
    }
  }

  get onApplyPreset(): ((preset: Record<string, unknown>) => void) | undefined {
    return this._onApplyPreset;
  }

  set onApplyPreset(
    fn: ((preset: Record<string, unknown>) => void) | undefined,
  ) {
    this._onApplyPreset = fn;
    if (this.isConnected && this.root) {
      this.render();
    }
  }

  connectedCallback(): void {
    if (!this.root) {
      const target = createShadowMountTarget(this);
      this.root = createRoot(target);
    }
    this.render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected && this.root) {
      this.render();
    }
  }

  disconnectedCallback(): void {
    this.root?.unmount();
    this.root = null;
  }

  private handleTopicChange = (topicId: string): void => {
    this._onTopicChange?.(topicId);
    this.dispatchEvent(
      new CustomEvent("vk-topic-change", {
        detail: { topicId },
        bubbles: true,
        composed: true,
      }),
    );
  };

  private handleApplyPreset = (preset: Record<string, unknown>): void => {
    this._onApplyPreset?.(preset);
    this.dispatchEvent(
      new CustomEvent("vk-apply-preset", {
        detail: preset,
        bubbles: true,
        composed: true,
      }),
    );
  };

  private render(): void {
    if (!this.root) {
      return;
    }

    renderApp(this.root, {
      mode: "embedded",
      theme: this.theme,
      assetBaseUrl: this.assetBaseUrl,
      activeTopic: this.activeTopic,
      onTopicChange: this.handleTopicChange,
      onApplyPreset: this.handleApplyPreset,
    });
  }
}

if (
  typeof customElements !== "undefined" &&
  !customElements.get("visual-kit-app")
) {
  customElements.define("visual-kit-app", VisualKitElement);
}
