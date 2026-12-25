import { type Ambience, type Sound, SOUNDS, type Time } from './ambience';
import { type Lang, lang, PAGE, tr } from './i18n';

export const heard = ({ on, sounds }: Ambience) => {
  const names = sounds.map((s) => PAGE[s]![tr(0, 1)]);
  return on ? tr(`声音：${names.join('、')}`, `Sound: ${names.join(', ')}`) : tr('声音已关', 'Sound off');
};

/** The panel for light and sound. `light` and `sound`: what the reader likes has changed; `speak`: they read another language. */
export function setUpMood(panel: HTMLDialogElement, button: HTMLButtonElement, ambience: Ambience, light: () => void, sound: () => void, speak: (lang: Lang) => void) {
  const form = panel.querySelector('form')!;
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
  const show = () => {
    (form.elements.namedItem('time') as RadioNodeList).value = ambience.time;
    field('lamp').checked = ambience.lamp;
    field('sound').checked = ambience.on;
    field('volume').value = String(ambience.volume);
    for (const s of SOUNDS) field(s).checked = ambience.sounds.includes(s);
    (form.elements.namedItem('lang') as RadioNodeList).value = lang;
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
    if (name === 'lang') { speak(value as Lang); return; }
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
