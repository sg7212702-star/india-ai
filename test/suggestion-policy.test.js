import test from 'node:test';
import assert from 'node:assert/strict';
import { isLowIntentSocialMessage } from '../lib/suggestion-policy.js';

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
