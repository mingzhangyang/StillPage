/*
 * The two languages of the interface. Every module keeps its own words, both ways, where
 * it uses them; only those of index.html are here. The books are in the language they
 * are in, whatever is chosen.
 */

export type Lang = 'zh' | 'en';

const KEY = 'stillpage-lang';
const isLang = (value: unknown): value is Lang => value === 'zh' || value === 'en';

/**
 * What the address asks for, else what was chosen here before, else whichever of the two
 * comes first among the browser's languages; English for everybody else.
 */
export function resolve(asked: string | null, kept: string | null, preferred: readonly string[]): Lang {
  if (isLang(asked)) return asked;
  if (isLang(kept)) return kept;
  for (const tag of preferred) {
    const [primary] = tag.toLowerCase().split('-');
    if (isLang(primary)) return primary;
  }
  return 'en';
}

const kept = (): string | null => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null; // some browsers forbid even asking
  }
};

/** Settled once for each visit; outside a page, as in tests, Chinese. */
export const lang: Lang = typeof document === 'undefined' ? 'zh' : resolve(new URLSearchParams(location.search).get('lang'), kept(), navigator.languages);
/** For the `lang` attribute. */
export const tagOf = (l: Lang) => (l === 'zh' ? 'zh-CN' : 'en');
/** The one of the two that is read here. */
export const tr = <T>(zh: T, en: T): T => (lang === 'zh' ? zh : en);

/** Choose for the visits to come; false if this browser keeps nothing. */
export function keepLang(next: Lang): boolean {
  try {
    localStorage.setItem(KEY, next);
    return true;
  } catch {
    return false;
  }
}

/** The words of index.html, which holds the Chinese ones to begin with. */
export const PAGE: Record<string, readonly [zh: string, en: string]> = {
  title: ['StillPage · 静页', 'StillPage'],
  sources: ['文本来源', 'Text sources'],
  'page-back': ['上一页', 'Previous page'],
  'page-on': ['下一页', 'Next page'],
  held: ['手里的东西', 'In your hands'],
  bring: ['带回桌上', 'Bring to the desk'],
  back: ['放回书架', 'Put it back'],
  mine: ['放入我的书', 'Add my books'],
  elsewhere: ['去海边', 'To the shore'],
  mood: ['光线与声音', 'Light & sound'],
  look: ['抬头', 'Look up'],
  shelf: ['可以拿起的书', 'Books within reach'],
  time: ['时间', 'Time of day'],
  auto: ['跟随当地时间', 'Follow local time'],
  dawn: ['清晨', 'Dawn'],
  day: ['白天', 'Day'],
  dusk: ['黄昏', 'Dusk'],
  night: ['夜晚', 'Night'],
  'lamp-hall': ['台灯', 'Desk lamp'],
  'lamp-shore': ['提灯', 'Lantern'],
  'lamp-woods': ['马灯', 'Hurricane lamp'],
  'lamp-summit': ['风灯', 'Storm lantern'],
  sound: ['声音', 'Sound'],
  heard: ['听到什么', 'What you hear'],
  rain: ['细雨', 'Soft rain'],
  fire: ['炉火', 'Fireplace'],
  clock: ['钟摆', 'Clock'],
  waves: ['海浪', 'Waves'],
  breeze: ['海风', 'Sea breeze'],
  gulls: ['鸟与虫', 'Birds & insects'],
  brook: ['溪流', 'Brook'],
  birds: ['林中鸟鸣', 'Birdsong'],
  leaves: ['风过树梢', 'Wind in the trees'],
  wind: ['山风', 'Mountain wind'],
  pines: ['松涛', 'Wind in the pines'],
  chimes: ['檐角风铃', 'Wind chimes'],
  pages: ['翻书声', 'Page turns'],
  volume: ['音量', 'Volume'],
  both: ['每日的书也选英文书', 'Daily books in Chinese, too'],
  quiet: ['每次打开都从安静开始。', 'Every visit begins in silence.'],
  done: ['完成', 'Done'],
  'import-title': ['把你读过的书放上书架', 'Shelve the books you have read'],
  'import-about': ['书会放上你自己的书架，划线和想法会抄进桌上的笔记本。', 'They go onto a shelf of your own, and your highlights and thoughts are copied into a notebook on the desk.'],
  'import-how': [
    '在微信读书里打开一本书的笔记，把全部笔记复制或导出，粘贴到这里，可以一次贴多本。也可以选择 txt、md 或 json 文件。还没有划线的在读书，每行写一个《书名》和作者就行。',
    'In WeRead (微信读书), open a book’s notes, copy or export them all, and paste them here; several books at once is fine. You can also choose txt, md or json files. For books without highlights, write one 《title》 and its author on each line.',
  ],
  paste: ['微信读书笔记', 'WeRead notes'],
  'paste-example': ['《书名》\n作者\n12个笔记\n\n◆ 你的划线……', '《Title》\nAuthor\n12个笔记\n\n◆ A line you highlighted…'],
  choose: ['选择文件', 'Choose files'],
  found: ['认出的书', 'Books found'],
  shelve: ['放上书架', 'Shelve'],
  cancel: ['取消', 'Cancel'],
  clear: ['移走我的书', 'Remove my books'],
};

/** Where an element says which words it takes: as its text, or as an attribute. */
const PLACES = [['data-t', null], ['data-t-label', 'aria-label'], ['data-t-placeholder', 'placeholder']] as const;

/** Put index.html into the language of this visit. */
export function translate(): void {
  document.documentElement.lang = tagOf(lang);
  const at = lang === 'zh' ? 0 : 1;
  for (const [data, attribute] of PLACES) {
    for (const el of document.querySelectorAll(`[${data}]`)) {
      const words = PAGE[el.getAttribute(data)!]![at];
      if (attribute) el.setAttribute(attribute, words);
      else el.textContent = words;
    }
  }
}
