import { type Ambience, type Sound, SOUNDS, type Time } from './ambience';

const NAMES: Record<Sound, string> = { rain: '细雨', fire: '炉火', clock: '钟摆', waves: '海浪', breeze: '海风', gulls: '鸟与虫', brook: '溪流', birds: '林中鸟鸣', leaves: '风过树梢', wind: '山风', pines: '松涛', chimes: '檐角风铃', pages: '翻书声' };
export const heard = ({ on, sounds }: Ambience) => (on ? `声音：${sounds.map((s) => NAMES[s]).join('、')}` : '声音已关');

/** The panel for light and sound. `light` and `sound`: what the reader likes has changed. */
export function setUpMood(panel: HTMLDialogElement, button: HTMLButtonElement, ambience: Ambience, light: () => void, sound: () => void) {
  const form = panel.querySelector('form')!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const show = () => {
    (form.elements.namedItem('time') as RadioNodeList).value = ambience.time;
    field('lamp').checked = ambience.lamp;
    field('sound').checked = ambience.on;
    field('volume').value = String(ambience.volume);
    for (const s of SOUNDS) field(s).checked = ambience.sounds.includes(s);
  };
  const open = () => {
    if (panel.open) return;
    show();
    panel.showModal();
  };
  button.addEventListener('click', open);
  // The room stays in view behind the panel; a click on it is a wish to go on.
  panel.addEventListener('click', (e) => {
    const { left, right, top, bottom } = panel.getBoundingClientRect();
    if (e.target === panel && (e.clientX < left || e.clientX > right || e.clientY < top || e.clientY > bottom)) panel.close();
  });
  form.addEventListener('input', (e) => {
    const { name, value, checked, valueAsNumber } = e.target as HTMLInputElement;
    if (name === 'time') ambience.time = value as Time;
    else if (name === 'lamp') ambience.lamp = checked;
    else if (name === 'sound') ambience.play(checked);
    else if (name === 'volume') ambience.volume = valueAsNumber;
    else ambience.choose(name as Sound, checked);
    ambience.save();
    show();
    if (name === 'time' || name === 'lamp') light();
    else sound();
  });
  return { open };
}
