/** Content-relative, not tied to a viewport or visual page number. */
export interface ReadingAnchor {
  readonly bookId: string;
  readonly contentVersion: string;
  readonly chapterId: string;
  readonly blockId: string;
  readonly offset: number;
}
export const viewModes = ['immersive', 'focus', 'accessible'] as const;
export type ViewMode = typeof viewModes[number];
