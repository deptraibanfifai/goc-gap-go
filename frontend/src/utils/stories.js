export const MAX_STORY_IMAGES = 10;
export const MAX_STORY_IMAGE_BYTES = 8 * 1024 * 1024;

export function validateStoryFiles(files) {
  if (!files.length) return 'Chọn ít nhất một ảnh.';
  if (files.length > MAX_STORY_IMAGES) return 'Mỗi tin được đăng tối đa 10 ảnh.';
  if (files.some(file => !['image/png', 'image/jpeg', 'image/webp'].includes(file.type)))
    return 'Chỉ hỗ trợ ảnh PNG, JPG hoặc WebP.';
  if (files.some(file => file.size > MAX_STORY_IMAGE_BYTES))
    return 'Mỗi ảnh có dung lượng tối đa 8 MB.';
  return '';
}

export function groupStories(stories) {
  const groups = new Map();
  for (const story of stories) {
    const group = groups.get(story.userId) || { userId: story.userId, stories: [] };
    group.stories.push(story);
    groups.set(story.userId, group);
  }
  return [...groups.values()].sort((a, b) =>
    Date.parse(b.stories.at(-1).createdAt) - Date.parse(a.stories.at(-1).createdAt));
}
