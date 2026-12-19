import test from 'node:test';
import assert from 'node:assert/strict';
import { buildCreativeClarification, buildFallbackSuggestions, isLowIntentSocialMessage } from '../lib/suggestion-policy.js';

test('suppresses suggestions for standalone English greetings', () => {
  for (const message of ['Hello 👋', 'hi', 'Hey!', 'Good morning']) {
    assert.equal(isLowIntentSocialMessage(message), true, message);
  }
});

test('suppresses suggestions for standalone Hindi greetings and thanks', () => {
  for (const message of ['नमस्ते', 'नमस्कार 🙏', 'धन्यवाद', 'Thank you!']) {
    assert.equal(isLowIntentSocialMessage(message), true, message);
  }
});

test('keeps suggestions eligible when a greeting includes a real request', () => {
  for (const message of ['Hello, explain this error', 'Hi, make a short video prompt', 'नमस्ते, मेरी मदद करो']) {
    assert.equal(isLowIntentSocialMessage(message), false, message);
  }
});

test('does not classify unrelated short replies as greetings', () => {
  for (const message of ['yes', 'okay', 'continue', 'thanks, now explain the code']) {
    assert.equal(isLowIntentSocialMessage(message), false, message);
  }
});


test('provides relevant fallback suggestions for video story requests', () => {
  const suggestions = buildFallbackSuggestions('मुझे एक शानदार 3D शेर और लोमड़ी की कहानी का वीडियो बनाना है।');
  assert.equal(suggestions.length, 3);
  assert.match(suggestions[0].prompt, /किरदारों/);
  assert.match(suggestions[1].prompt, /scene-by-scene/);
  assert.match(suggestions[2].prompt, /हिंदी dialogues/);
});

test('provides relevant fallback suggestions for image and coding requests', () => {
  assert.equal(buildFallbackSuggestions('एक फोटो बनाओ').length, 2);
  assert.equal(buildFallbackSuggestions('मेरी वेबसाइट में JavaScript error है').length, 3);
});

test('does not create fallback suggestions for social-only messages', () => {
  assert.deepEqual(buildFallbackSuggestions('Hello 👋'), []);
});


test('asks for story direction before generating a broad 3D animal video prompt', () => {
  const clarification = buildCreativeClarification('मुझे एक शानदार 3D शेर और लोमड़ी की कहानी का वीडियो बनाना है।');
  assert.ok(clarification);
  assert.match(clarification.text, /कहानी किस तरह की होनी चाहिए/);
  assert.equal(clarification.suggestions.length, 4);
  assert.match(clarification.suggestions[0].prompt, /एक्शन और रोमांच/);
});

test('does not interrupt a specific story request or an explicit prompt request', () => {
  assert.equal(buildCreativeClarification('मुझे शेर और लोमड़ी की एक्शन कहानी का वीडियो बनाना है।'), null);
  assert.equal(buildCreativeClarification('शेर और लोमड़ी की कहानी का पूरा वीडियो प्रॉम्प्ट लिखो।'), null);
  assert.equal(buildCreativeClarification('Hello 👋'), null);
});
