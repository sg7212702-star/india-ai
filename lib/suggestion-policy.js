const SOCIAL_ONLY_MESSAGE = /^(?:hi|hello|hey|hiya|hello there|good morning|good afternoon|good evening|namaste|namaskar|नमस्ते|नमस्कार|प्रणाम|सुप्रभात|शुभ प्रभात|धन्यवाद|thanks|thank you|thanks a lot|thx)[.!?🙏👋🙂😊\s]*$/iu;

export function isLowIntentSocialMessage(value) {
  return typeof value === 'string' && SOCIAL_ONLY_MESSAGE.test(value.trim());
}
