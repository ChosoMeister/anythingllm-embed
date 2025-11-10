import { embedderSettings } from "@/main";
import { FEEDBACK_I18N } from "./constants";

let lastSubmissionAt = 0;

function applyTranslations(root, translations) {
  const textNodes = root.querySelectorAll("[data-i18n]");
  textNodes.forEach((node) => {
    const key = node.getAttribute("data-i18n");
    if (key && translations[key]) {
      node.textContent = translations[key];
    }
  });

  const placeholderNodes = root.querySelectorAll(
    "[data-i18n-placeholder]"
  );
  placeholderNodes.forEach((node) => {
    const key = node.getAttribute("data-i18n-placeholder");
    if (key && translations[key]) {
      node.setAttribute("placeholder", translations[key]);
    }
  });
}

function randomId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `id-${Math.random().toString(36).slice(2, 10)}`;
}

function sanitizeId(value = "") {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-");
}

function buildPayload({
  rating,
  comment,
  messageId,
  previousUserMessage,
  assistantMessage,
  includeTranscript,
}) {
  const payload = {
    rating: rating || "",
    comment: comment?.trim() || undefined,
    messageId,
    sentAt: new Date().toISOString(),
    widgetVersion: embedderSettings.widgetVersion,
  };

  if (includeTranscript) {
    payload.previousUserMessage = previousUserMessage || undefined;
    payload.assistantMessage = assistantMessage || undefined;
  }

  if (embedderSettings.settings?.workspaceId) {
    payload.workspaceId = embedderSettings.settings.workspaceId;
  }

  if (embedderSettings.settings?.userId) {
    payload.userId = embedderSettings.settings.userId;
  }

  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) {
      delete payload[key];
    }
  });

  return payload;
}

export function attachFeedbackUI({
  mount,
  options,
  messageId,
  assistantMessage,
  previousUserMessage,
}) {
  const feedbackOptions = options?.feedback;
  const translations = {
    ...FEEDBACK_I18N,
    ...(options?.i18n || {}),
  };

  if (!mount) return () => {};
  if (!feedbackOptions || feedbackOptions.feedbackEnabled === false) {
    return () => {};
  }

  if (!feedbackOptions.feedbackWebhookUrl) {
    console.warn(
      "AnythingLLM Embed Feedback: feedbackWebhookUrl is required when feedback is enabled."
    );
    return () => {};
  }

  const maxLength = feedbackOptions.feedbackMaxLength ?? 500;
  const safeMessageId = sanitizeId(messageId || randomId());
  const ratingName = `rating-${safeMessageId}`;

  const container = document.createElement("div");
  container.className = "allm-feedback";
  container.innerHTML = `
    <button class="allm-feedback__btn" type="button" aria-expanded="false">
      📝 <span data-i18n="leaveFeedback">Feedback</span>
    </button>
    <div class="allm-feedback__panel" hidden>
      <div class="allm-feedback__row">
        <label class="allm-feedback__rating">
          <input type="radio" name="${ratingName}" value="up">
          <span>👍</span>
        </label>
        <label class="allm-feedback__rating">
          <input type="radio" name="${ratingName}" value="down">
          <span>👎</span>
        </label>
      </div>
      <textarea class="allm-feedback__text" maxlength="${maxLength}" placeholder="..." data-i18n-placeholder="feedbackPlaceholder"></textarea>
      <div class="allm-feedback__actions">
        <button class="allm-feedback__submit" type="button" data-i18n="submit">Submit</button>
        <button class="allm-feedback__cancel" type="button" data-i18n="cancel">Cancel</button>
      </div>
      <div class="allm-feedback__status" role="status" aria-live="polite"></div>
    </div>
  `;

  applyTranslations(container, translations);

  const toggleButton = container.querySelector(".allm-feedback__btn");
  const panel = container.querySelector(".allm-feedback__panel");
  const submitButton = container.querySelector(".allm-feedback__submit");
  const cancelButton = container.querySelector(".allm-feedback__cancel");
  const statusElement = container.querySelector(".allm-feedback__status");
  const textarea = container.querySelector(".allm-feedback__text");
  const ratingInputs = container.querySelectorAll("input[type=\"radio\"]");

  const closePanel = () => {
    panel.setAttribute("hidden", "");
    toggleButton.setAttribute("aria-expanded", "false");
  };

  const openPanel = () => {
    panel.removeAttribute("hidden");
    toggleButton.setAttribute("aria-expanded", "true");
  };

  const resetForm = () => {
    ratingInputs.forEach((input) => {
      input.checked = false;
    });
    textarea.value = "";
  };

  const setStatus = (text, variant = "info") => {
    statusElement.textContent = text || "";
    statusElement.dataset.state = variant;
  };

  const handleToggle = () => {
    if (panel.hasAttribute("hidden")) {
      openPanel();
    } else {
      closePanel();
    }
  };

  toggleButton.addEventListener("click", handleToggle);

  const handleCancel = () => {
    resetForm();
    setStatus("");
    closePanel();
  };

  cancelButton.addEventListener("click", handleCancel);

  const validateForm = () => {
    const selected = Array.from(ratingInputs).find((input) => input.checked);
    const comment = textarea.value.trim();

    if (feedbackOptions.feedbackRequireRating && !selected) {
      setStatus(translations.ratingRequired, "error");
      return null;
    }

    if (!selected && comment.length === 0) {
      setStatus(translations.emptyFeedback, "error");
      return null;
    }

    return {
      rating: selected?.value,
      comment,
    };
  };

  const handleSubmit = async () => {
    const formData = validateForm();
    if (!formData) return;

    if (Date.now() - lastSubmissionAt < 3000) {
      setStatus(translations.throttled || translations.error, "error");
      return;
    }

    lastSubmissionAt = Date.now();
    setStatus(translations.sending, "info");
    submitButton.disabled = true;
    toggleButton.disabled = true;

    const payload = buildPayload({
      rating: formData.rating,
      comment: formData.comment,
      messageId,
      previousUserMessage,
      assistantMessage,
      includeTranscript:
        feedbackOptions.feedbackIncludeTranscript !== false,
    });

    try {
      const response = await fetch(feedbackOptions.feedbackWebhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        throw new Error(`Request failed with status ${response.status}`);
      }

      embedderSettings.events.emit("feedback:submitted", payload);
      setStatus(translations.saved, "success");

      setTimeout(() => {
        closePanel();
        resetForm();
        setStatus("");
      }, 1500);
    } catch (error) {
      embedderSettings.events.emit("feedback:error", error);
      setStatus(translations.error, "error");
    } finally {
      submitButton.disabled = false;
      toggleButton.disabled = false;
    }
  };

  submitButton.addEventListener("click", handleSubmit);

  mount.appendChild(container);

  return () => {
    submitButton.removeEventListener("click", handleSubmit);
    cancelButton.removeEventListener("click", handleCancel);
    toggleButton.removeEventListener("click", handleToggle);
    if (container.parentElement === mount) {
      mount.removeChild(container);
    }
  };
}
