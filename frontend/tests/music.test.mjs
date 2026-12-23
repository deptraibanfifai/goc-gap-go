import test from 'node:test';
import assert from 'node:assert/strict';
import { parseMusicLink, parseMusicMessage } from '../src/utils/music.js';

test('YouTube variants share the same canonical URL', () => {
  const canonical = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
  for (const value of [
    canonical, 'https://youtu.be/dQw4w9WgXcQ?si=tracking',
    'https://music.youtube.com/watch?v=dQw4w9WgXcQ&list=playlist',
    'https://youtube.com/shorts/dQw4w9WgXcQ',
    'https://www.youtube.com/live/dQw4w9WgXcQ',
  ]) assert.deepEqual(parseMusicLink(value), { provider: 'YouTube', url: canonical });
});

test('Spotify accepts track links and drops tracking and locale', () => {
  assert.deepEqual(parseMusicLink('https://open.spotify.com/intl-vi/track/4uLU6hMCjMI75M1A2tKUQC?si=abc'), {
    provider: 'Spotify', url: 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC',
  });
});

test('untrusted hosts, credentials, bad IDs and other resources stay plain text', () => {
  for (const value of [
    '', null, {}, 'javascript:alert(1)', 'http://youtu.be/dQw4w9WgXcQ',
    'https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ',
    'https://evil.test/?url=https://youtu.be/dQw4w9WgXcQ',
    'https://name:password@youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com:8443/watch?v=dQw4w9WgXcQ',
    'https://youtu.be/', 'https://youtube.com/watch?v=short',
    'https://open.spotify.com/playlist/4uLU6hMCjMI75M1A2tKUQC',
    'https://youtu.be/dQw4w9WgXcQ\nextra',
  ]) assert.equal(parseMusicLink(value), null);
});

test('message cards preserve personal notes and old text remains readable', () => {
  assert.deepEqual(parseMusicMessage('https://youtu.be/dQw4w9WgXcQ\nNghe bài này nhé!\n☀️'), {
    provider: 'YouTube', url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    note: 'Nghe bài này nhé!\n☀️',
  });
  assert.equal(parseMusicMessage('Đây là tin nhắn cũ'), null);
  assert.equal(parseMusicMessage('Mình thích https://youtu.be/dQw4w9WgXcQ'), null);
});
