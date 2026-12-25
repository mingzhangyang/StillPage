import { type Desk, ownId, SHELF } from './desk';
import { type Lang, lang, tr } from './i18n';
import { type Notebook, readFile, readNotes, type Source } from './notebooks';

interface Room { readonly free: boolean; restock: (read: boolean) => Promise<void>; say: (text: string, ms?: number) => void; /** What the shelf for the reader's own books is called from here. */ readonly shelf: string }

const PASTED = tr('粘贴的内容', 'Pasted text');

/** One of something in English, or several: `3 books`. */
const several = (n: number, what: string) => `${n} ${what}${n === 1 ? '' : 's'}`;

export const countOf = (marks: Notebook['marks'], into: Lang = lang) => {
  const lines = marks.filter((m) => m.text).length;
  const thoughts = marks.filter((m) => m.note).length;
  const zh = into === 'zh';
  const marked = lines ? (zh ? `${lines} 条划线` : several(lines, 'highlight')) : (zh ? '还没有划线' : 'No highlights yet');
  return [lines || !thoughts ? marked : '', thoughts ? (zh ? `${thoughts} 条想法` : several(thoughts, 'thought')) : ''].filter(Boolean).join(' · ');
};

/** The panel through which highlights from 微信读书 become books on the reader's own shelf. */
export function setUpPanel(panel: HTMLDialogElement, button: HTMLButtonElement, desk: Desk, room: Room): void {
  const get = <T extends HTMLElement>(what: string) => panel.querySelector<T>(what)!;
  const paste = get<HTMLTextAreaElement>('textarea');
  const picker = get<HTMLInputElement>('input[type=file]');
  const verdict = get('.verdict');
  const shelve = get<HTMLButtonElement>('.shelve');
  const clear = get<HTMLButtonElement>('.clear');
  let files: Source[] = [];
  let ready: Notebook[] = [];

  const review = () => {
    const typed = paste.value.trim() ? [{ name: PASTED, text: paste.value }] : [];
    const { books, lost } = readNotes([...files, ...typed]);
    ready = books;
    get('ul').replaceChildren(...books.map((b) => {
      const row = document.createElement('li');
      const name = document.createElement('b');
      const count = document.createElement('span');
      name.textContent = /[一-鿿]/.test(b.book) ? `《${b.book}》` : b.book;
      count.textContent = countOf(b.marks);
      row.append(name, count);
      return row;
    }));
    const where = lost.map((n) => (n === PASTED ? tr(n, 'the pasted text') : `“${n}”`));
    verdict.textContent = lost.length
      ? tr(`没有在${where.join('、')}里找到书。请放入从微信读书复制的完整笔记，开头要带书名。`, `No book found in ${where.join(', ')}. Use the complete notes copied from WeRead, beginning with the title of the book.`)
      : '';
    shelve.disabled = !books.length;
    const n = books.length;
    shelve.textContent = n ? tr(`把 ${n} 本书放上书架`, `Shelve ${several(n, 'book')}`) : tr('放上书架', 'Shelve');
    clear.hidden = !desk.mine.length;
    clear.textContent = tr('移走我的书', 'Remove my books');
    clear.dataset.sure = '';
  };
  const add = async (list: Iterable<File>) => {
    const more = await Promise.all([...list].map(async (f) => ({ name: f.name, text: f.size < 2e7 ? await readFile(f) : '' })));
    files = [...files.filter((f) => !more.some((m) => m.name === f.name)), ...more];
    review();
  };
  const open = () => {
    if (!room.free || panel.open) return;
    files = [];
    paste.value = '';
    picker.value = '';
    review();
    get('.lasting').textContent = desk.lasting
      ? tr('内容只保存在这个浏览器里，不会上传。', 'Everything stays in this browser. Nothing is uploaded.')
      : tr('内容只在这个页面里处理，不会上传。这里不能保存，刷新后需要重新放入。', 'Everything stays on this page. Nothing is uploaded, and nothing can be saved here: after a reload you will have to add it again.');
    panel.showModal();
  };

  button.addEventListener('click', open);
  paste.addEventListener('input', review);
  picker.addEventListener('change', () => void add(picker.files ?? []));
  get('.choose').addEventListener('click', () => picker.click());
  get('.close').addEventListener('click', () => panel.close());
  addEventListener('dragover', (e) => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    open();
  });
  addEventListener('drop', (e) => {
    if (!e.dataTransfer?.files.length) return;
    e.preventDefault();
    if (panel.open) void add(e.dataTransfer.files);
  });

  shelve.addEventListener('click', async () => {
    if (!ready.length || !room.free) return;
    // The notebook opens at the one marked most; all of them wait on the shelf.
    const best = ready.reduce((a, b) => (b.marks.length > a.marks.length ? b : a));
    const n = ready.length;
    const { left, saved } = desk.shelve(ready, ownId(best));
    panel.close();
    await room.restock(best.marks.length > 0 && !!desk.own(ownId(best)));
    const books = `${several(n, 'book')} ${n === 1 ? 'is' : 'are'} now`;
    if (left) room.say(tr(`书格最多放 ${SHELF} 本，有 ${left} 本没有放下`, `The shelf holds ${SHELF} books; ${several(left, 'book')} did not fit`), 7000);
    else if (desk.lasting && !saved) room.say(tr('书已放好，但内容太多，浏览器没能保存，刷新后需要重新放入', 'Shelved, but too much for this browser to save: after a reload you will have to add them again'), 7000);
    else if (best.marks.length) room.say(tr(`${n} 本书已放到${room.shelf}，划线和想法抄在这本笔记本里`, `${books} in ${room.shelf}; your highlights and thoughts are in this notebook`), 8000);
    else room.say(tr(`${n} 本书已放到${room.shelf}的“我的书”`, `${books} under “My books” in ${room.shelf}`), 8000);
  });
  clear.addEventListener('click', async () => {
    if (!clear.dataset.sure) {
      clear.dataset.sure = '1';
      const n = desk.mine.length;
      clear.textContent = tr(`确定移走全部 ${n} 本？`, n === 1 ? 'Really remove it?' : `Really remove all ${n}?`);
      return;
    }
    if (!room.free) return;
    desk.clear();
    panel.close();
    await room.restock(false);
    room.say(tr('已移走你的书，这个浏览器里的划线和想法也一并删除了', 'Your books are gone, and with them the highlights and thoughts kept in this browser'));
  });
}
