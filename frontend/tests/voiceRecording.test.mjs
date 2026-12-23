import test from 'node:test';
import assert from 'node:assert/strict';
import { voiceMimeType } from '../src/utils/voiceRecording.js';

test('selects a supported browser audio format with Safari mp4 fallback', () => {
  assert.equal(voiceMimeType({ isTypeSupported: value => value === 'audio/mp4' }), 'audio/mp4');
  assert.equal(voiceMimeType({ isTypeSupported: () => true }), 'audio/webm;codecs=opus');
});
test('unsupported recording does not fabricate a playable format', () => {
  assert.equal(voiceMimeType({ isTypeSupported: () => false }), null);
  assert.equal(voiceMimeType({}), null);
});
