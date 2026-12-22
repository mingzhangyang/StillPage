import { isSceneId, scenes } from '../scenes/catalog.js';
import { isLightMode } from '../design/theme.js';
import { initialPreview, reducePreview } from './preview-state.js';

/** The specimen has no storage or reader side effects. */
export function mountStyleLab(root: HTMLElement): () => void {
  let state = initialPreview;
  const title = root.querySelector<HTMLElement>('[data-scene-title]');
  const subtitle = root.querySelector<HTMLElement>('[data-scene-subtitle]');
  const buttons = [...root.querySelectorAll<HTMLButtonElement>('button[data-scene], button[data-light]')];
  function render(): void {
    root.dataset.scene = state.scene;
    root.dataset.light = state.light;
    if (title) title.textContent = scenes[state.scene].title;
    if (subtitle) subtitle.textContent = scenes[state.scene].subtitle;
    for (const button of buttons) {
      const active = button.dataset.scene === state.scene || button.dataset.light === state.light;
      button.setAttribute('aria-pressed', String(active));
    }
  }
  function onClick(event: MouseEvent): void {
    if (!(event.target instanceof Element)) return;
    const button = event.target.closest<HTMLButtonElement>('button[data-scene], button[data-light]');
    if (!button || !root.contains(button)) return;
    const scene = button.dataset.scene;
    const light = button.dataset.light;
    if (scene && isSceneId(scene)) state = reducePreview(state, { type: 'scene', value: scene });
    if (light && isLightMode(light)) state = reducePreview(state, { type: 'light', value: light });
    render();
  }
  root.addEventListener('click', onClick);
  render();
  return () => root.removeEventListener('click', onClick);
}
