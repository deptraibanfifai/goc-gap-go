import { test } from 'node:test';
import assert from 'node:assert/strict';
import { googleOriginIssue, callOriginIssue, validGoogleClientId } from '../src/utils/originReadiness.js';
const location = url => new URL(url);
test('Google local tests accept localhost and loopback origins', () => {
  assert.equal(googleOriginIssue(location('http://localhost:5174')), '');
  assert.equal(googleOriginIssue(location('http://127.0.0.1:5174')), '');
});
test('Google rejects raw LAN IP even with HTTPS, with an actionable explanation', () => {
  assert.match(googleOriginIssue(location('http://192.168.1.170:5174')), /IP LAN/);
  assert.match(googleOriginIssue(location('https://192.168.1.170:5174')), /IP LAN/);
});
test('a proper HTTPS hostname is eligible but plain HTTP is not', () => {
  assert.equal(googleOriginIssue(location('https://example.com')), '');
  assert.match(googleOriginIssue(location('http://example.com')), /HTTPS/);
});
test('call diagnostics distinguish secure contexts from unsupported LAN HTTP', () => {
  assert.equal(callOriginIssue(location('http://localhost:5174'), true), '');
  assert.match(callOriginIssue(location('http://192.168.1.170:5174'), false), /localhost:5174/);
});
test('Google client validation catches missing, padded and malformed configuration', () => {
  assert.equal(validGoogleClientId(' 123-demo.apps.googleusercontent.com '), true);
  assert.equal(validGoogleClientId('paste-your-key-here'), false);
  assert.equal(validGoogleClientId(undefined), false);
});
