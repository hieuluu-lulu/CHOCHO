/**
 * What has happened in the story so far. A flag, once set, stays set, and is written into saves:
 * never rename one.
 */
export const STORY_FLAGS = ['met-friends', 'met-bac-tu', 'page-found', 'page-returned'] as const;
export type StoryFlag = (typeof STORY_FLAGS)[number];
