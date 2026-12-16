import test from 'node:test';
import assert from 'node:assert/strict';
import { STICKERS, getSticker, stickerContent } from '../src/utils/stickers.js';

test('every sticker has a stable text payload that another account can render', () => {
  for (const sticker of STICKERS) {
    assert.equal(getSticker(stickerContent(sticker.id)), sticker);
    assert.ok(sticker.label && sticker.emoji);
  }
  assert.equal(getSticker('[sticker:unknown]'), undefined);
  assert.equal(getSticker('Xin chào'), undefined);
});
