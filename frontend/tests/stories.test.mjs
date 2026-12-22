import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupStories, validateStoryFiles } from '../src/utils/stories.js';

test('story groups are ordered by each friend’s newest story while preserving their story order', () => {
  const groups = groupStories([
    { userId: 1, createdAt: '2026-01-01T10:00:00', id: 1 },
    { userId: 2, createdAt: '2026-01-01T11:00:00', id: 2 },
    { userId: 1, createdAt: '2026-01-01T12:00:00', id: 3 },
  ]);

  assert.deepEqual(groups.map(group => group.userId), [1, 2]);
  assert.deepEqual(groups[0].stories.map(story => story.id), [1, 3]);
});

test('story uploads require supported images and enforce count and per-image size limits', () => {
  const file = (type, size) => ({ type, size });
  assert.equal(validateStoryFiles([]), 'Chọn ít nhất một ảnh.');
  assert.equal(validateStoryFiles([file('image/gif', 10)]), 'Chỉ hỗ trợ ảnh PNG, JPG hoặc WebP.');
  assert.equal(validateStoryFiles([file('image/jpeg', 8 * 1024 * 1024 + 1)]), 'Mỗi ảnh có dung lượng tối đa 8 MB.');
  assert.equal(validateStoryFiles(Array.from({ length: 11 }, () => file('image/webp', 10))),
    'Mỗi tin được đăng tối đa 10 ảnh.');
  assert.equal(validateStoryFiles([file('image/png', 10), file('image/webp', 20)]), '');
});
