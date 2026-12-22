export const sceneIds = ['library', 'seaside'] as const;
export type SceneId = typeof sceneIds[number];
export const scenes = {
  library: { title: 'The Library', subtitle: 'Walnut · brass · quiet light' },
  seaside: { title: 'The Seaside', subtitle: 'Linen · pale oak · salt air' },
} satisfies Record<SceneId, { title: string; subtitle: string }>;
export function isSceneId(value: string): value is SceneId {
  return sceneIds.some(id => id === value);
}
