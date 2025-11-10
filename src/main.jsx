import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./index.css";
import { parseStylesSrc } from "./utils/constants.js";
import i18n, { initI18n } from "./i18n.js";
import {
  DEFAULT_FEEDBACK_OPTIONS,
  DEFAULT_TYPOGRAPHY_OPTIONS,
  FEEDBACK_I18N,
  FEEDBACK_FA_IR,
} from "./feedback/constants.js";
import packageJson from "../package.json" assert { type: "json" };

class WidgetEventBus {
  constructor() {
    this.listeners = new Map();
  }

  on(event, handler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    const handlers = this.listeners.get(event);
    handlers.add(handler);
    return () => this.off(event, handler);
  }

  off(event, handler) {
    const handlers = this.listeners.get(event);
    if (!handlers) return;
    handlers.delete(handler);
    if (handlers.size === 0) {
      this.listeners.delete(event);
    }
  }

  emit(event, payload) {
    const handlers = this.listeners.get(event);
    if (!handlers) return;
    handlers.forEach((handler) => {
      try {
        handler(payload);
      } catch (error) {
        console.error("AnythingLLM Embed: listener error", error);
      }
    });
  }
}

const currentScript = typeof document !== "undefined" ? document.currentScript : null;
const scriptSettings = Object.assign({}, currentScript?.dataset || {});

const defaultOptions = {
  feedback: { ...DEFAULT_FEEDBACK_OPTIONS },
  typography: { ...DEFAULT_TYPOGRAPHY_OPTIONS },
  i18n: { ...FEEDBACK_I18N },
};

const widgetVersion = packageJson.version;

export const embedderSettings = {
  settings: scriptSettings,
  stylesSrc: parseStylesSrc(currentScript?.src),
  USER_STYLES: {
    msgBg: scriptSettings?.userBgColor ?? "#3DBEF5",
    base: `allm-text-white allm-rounded-t-[18px] allm-rounded-bl-[18px] allm-rounded-br-[4px] allm-mx-[20px]`,
  },
  ASSISTANT_STYLES: {
    msgBg: scriptSettings?.assistantBgColor ?? "#FFFFFF",
    base: `allm-text-[#222628] allm-rounded-t-[18px] allm-rounded-br-[18px] allm-rounded-bl-[4px] allm-mr-[37px] allm-ml-[9px]`,
  },
  options: defaultOptions,
  events: new WidgetEventBus(),
  widgetVersion,
};

let appElement = null;
let root = null;
let i18nInitialized = false;

function ensureRoot() {
  if (appElement) return root;
  appElement = document.createElement("div");
  document.body.appendChild(appElement);
  root = ReactDOM.createRoot(appElement);
  return root;
}

function applyStyleOverrides(settings = {}) {
  embedderSettings.USER_STYLES = {
    ...embedderSettings.USER_STYLES,
    msgBg: settings?.userBgColor ?? embedderSettings.USER_STYLES.msgBg,
  };

  embedderSettings.ASSISTANT_STYLES = {
    ...embedderSettings.ASSISTANT_STYLES,
    msgBg:
      settings?.assistantBgColor ?? embedderSettings.ASSISTANT_STYLES.msgBg,
  };
}

function prepareI18n(settings) {
  if (!i18nInitialized) {
    initI18n(settings);
    i18nInitialized = true;
    return;
  }

  if (settings?.language) {
    i18n.changeLanguage(settings.language);
  }
}

function mergeWidgetOptions(options = {}) {
  const {
    feedback,
    typography,
    i18n: i18nOverrides,
    ...restSettings
  } = options;

  const mergedSettings = {
    ...embedderSettings.settings,
    ...restSettings,
  };

  const mergedFeedback = {
    ...DEFAULT_FEEDBACK_OPTIONS,
    ...feedback,
  };

  if (
    mergedFeedback.feedbackEnabled !== false &&
    !mergedFeedback.feedbackWebhookUrl
  ) {
    console.warn(
      "AnythingLLM Embed Feedback: feedbackWebhookUrl is required when feedback is enabled. Feedback UI disabled."
    );
    mergedFeedback.feedbackEnabled = false;
  }

  const mergedTypography = {
    ...DEFAULT_TYPOGRAPHY_OPTIONS,
    ...typography,
  };

  const mergedI18n = {
    ...FEEDBACK_I18N,
    ...i18nOverrides,
  };

  return {
    settings: mergedSettings,
    feedback: mergedFeedback,
    typography: mergedTypography,
    i18n: mergedI18n,
  };
}

export function createChatWidget(options = {}) {
  const merged = mergeWidgetOptions({ ...scriptSettings, ...options });

  embedderSettings.settings = merged.settings;
  embedderSettings.options = {
    feedback: merged.feedback,
    typography: merged.typography,
    i18n: merged.i18n,
  };
  embedderSettings.stylesSrc =
    embedderSettings.stylesSrc || parseStylesSrc(currentScript?.src);

  applyStyleOverrides(embedderSettings.settings);
  prepareI18n(embedderSettings.settings);

  const widgetRoot = ensureRoot();
  widgetRoot.render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );

  const api = {
    on: (event, handler) => embedderSettings.events.on(event, handler),
    off: (event, handler) => embedderSettings.events.off(event, handler),
    emit: (event, payload) => embedderSettings.events.emit(event, payload),
  };

  return api;
}

if (currentScript && scriptSettings.embedId && scriptSettings.baseApiUrl) {
  createChatWidget(scriptSettings);
}

if (typeof window !== "undefined") {
  window.AnythingLLMEmbed = {
    createChatWidget,
    FEEDBACK_I18N,
    FEEDBACK_FA_IR,
  };
}
