export const DEFAULT_FEEDBACK_OPTIONS = {
  feedbackEnabled: true,
  feedbackWebhookUrl: undefined,
  feedbackRequireRating: false,
  feedbackMaxLength: 500,
  feedbackIncludeTranscript: true,
};

export const DEFAULT_TYPOGRAPHY_OPTIONS = {
  rtl: false,
  useVazirmatnForRTL: true,
  fontFamily: undefined,
  lineHeight: undefined,
};

export const FEEDBACK_I18N = {
  leaveFeedback: "Feedback",
  feedbackPlaceholder: "Tell us what worked or what could be better…",
  submit: "Submit",
  cancel: "Cancel",
  sending: "Sending…",
  saved: "Thanks! Feedback saved.",
  error: "Something went wrong. Please try again.",
  ratingRequired: "Please pick 👍 or 👎.",
  emptyFeedback: "Add a comment or pick a rating.",
  throttled: "Please wait a moment before sending more feedback.",
};

export const FEEDBACK_FA_IR = {
  leaveFeedback: "ثبت بازخورد",
  feedbackPlaceholder: "نظرتان را بنویسید…",
  submit: "ارسال",
  cancel: "انصراف",
  sending: "در حال ارسال…",
  saved: "متشکرم! بازخورد ذخیره شد.",
  error: "خطایی رخ داد. دوباره تلاش کنید.",
  ratingRequired: "لطفاً 👍 یا 👎 را انتخاب کنید.",
  emptyFeedback: "یک نظر بنویسید یا امتیاز بدهید.",
  throttled: "لطفاً کمی صبر کنید و سپس دوباره تلاش کنید.",
};
