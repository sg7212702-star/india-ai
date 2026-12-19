const SOCIAL_ONLY_MESSAGE = /^(?:hi|hello|hey|hiya|hello there|good morning|good afternoon|good evening|namaste|namaskar|नमस्ते|नमस्कार|प्रणाम|सुप्रभात|शुभ प्रभात|धन्यवाद|thanks|thank you|thanks a lot|thx)[.!?🙏👋🙂😊\s]*$/iu;

export function isLowIntentSocialMessage(value) {
  return typeof value === 'string' && SOCIAL_ONLY_MESSAGE.test(value.trim());
}


export function buildFallbackSuggestions(userText) {
  const value = typeof userText === 'string' ? userText.trim() : '';
  if (!value || isLowIntentSocialMessage(value)) return [];

  const videoIntent = /video|reel|short|scene|story|storyboard|animation|3d|वीडियो|रील|दृश्य|सीन|कहानी|किरदार|एनिमेशन|शेर|लोमड़ी/i.test(value);
  if (videoIntent) {
    return [
      { text: 'कहानी के सभी किरदारों के consistent 3D reference prompts बनाओ', prompt: 'इस कहानी के सभी किरदारों के लिए एक जैसे चेहरे, रंग, कपड़े और proportions बनाए रखते हुए detailed 3D character reference prompts बनाओ।' },
      { text: 'हर दृश्य के लिए cinematic video prompts तैयार करो', prompt: 'इस कहानी को scene-by-scene cinematic video prompts में बदलो, सही aspect ratio, camera movement और scene continuity के साथ।' },
      { text: 'हर दृश्य के हिंदी संवाद और sound effects बेहतर करो', prompt: 'इस कहानी के हर दृश्य के लिए natural लंबे हिंदी dialogues, सही speaker lip-sync, SFX और background music लिखो।' }
    ];
  }

  const imageIntent = /image|photo|picture|चित्र|फोटो|तस्वीर|इमेज|डिजाइन|design|logo/i.test(value);
  if (imageIntent) {
    return [
      { text: 'इस आइडिया के लिए detailed image prompt बनाओ', prompt: 'मेरे इस आइडिया के लिए एक detailed, precise और high-quality image generation prompt तैयार करो।' },
      { text: 'इसी आइडिया के दूसरे visual styles दिखाओ', prompt: 'इसी आइडिया के लिए तीन अलग-अलग visual styles के prompts तैयार करो।' }
    ];
  }

  const codeIntent = /code|coding|bug|error|program|website|app|javascript|python|कोड|एरर|बग|प्रोग्राम|वेबसाइट|ऐप|एप्लीकेशन/i.test(value);
  if (codeIntent) {
    return [
      { text: 'समाधान को लागू करने के exact steps बताओ', prompt: 'इस समस्या के समाधान को लागू करने के लिए exact file-level steps और जरूरी code changes बताओ।' },
      { text: 'संभावित edge cases और tests जाँचो', prompt: 'इस समाधान के संभावित edge cases पहचानो और उनके लिए tests तैयार करो।' },
      { text: 'मौजूदा फीचर्स सुरक्षित रखने की जाँच करो', prompt: 'बताओ कि इस बदलाव को लागू करते समय मौजूदा फीचर्स और compatibility कैसे सुरक्षित रखेंगे।' }
    ];
  }

  return [
    { text: 'इस जवाब को उदाहरणों के साथ और विस्तार से समझाओ', prompt: 'इस जवाब को सरल भाषा में उदाहरणों के साथ और विस्तार से समझाओ।' },
    { text: 'अगले उपयोगी कदम बताओ', prompt: 'इस विषय में आगे बढ़ने के लिए सबसे उपयोगी अगले कदम क्रम से बताओ।' }
  ];
}
