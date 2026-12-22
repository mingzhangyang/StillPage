import type { SceneId } from '../scenes/catalog.js';
import type { LightMode } from '../design/theme.js';

export interface PreviewState {
  readonly scene: SceneId;
  readonly light: LightMode;
}
export type PreviewAction =
  | { type: 'scene'; value: SceneId }
  | { type: 'light'; value: LightMode };
export const initialPreview: PreviewState = Object.freeze({ scene: 'library', light: 'day' });
export function reducePreview(state: PreviewState, action: PreviewAction): PreviewState {
  switch (action.type) {
    case 'scene': return state.scene === action.value ? state : { ...state, scene: action.value };
    case 'light': return state.light === action.value ? state : { ...state, light: action.value };
  }
}
