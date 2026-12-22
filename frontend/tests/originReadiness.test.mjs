import { test } from 'node:test';
import assert from 'node:assert/strict';
import { googleOriginIssue, callOriginIssue, validGoogleClientId } from '../src/utils/originReadiness.js';
import { backendResourceUrl } from '../src/services/backendConfig.js';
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
test('backend media paths resolve against the configured backend origin', () => {
  const origin = 'https://backend.example';
  assert.equal(backendResourceUrl('/api/community/media/image.png', origin),
    'https://backend.example/api/community/media/image.png');
  assert.equal(backendResourceUrl('https://cdn.example/image.png', origin),
    'https://cdn.example/image.png');
  assert.equal(backendResourceUrl('/api/community/media/image.png', ''),
    '/api/community/media/image.png');
});
