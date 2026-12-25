import { type Desk, ownId, SHELF } from './desk';
import { type Notebook, readFile, readNotes, type Source } from './notebooks';

interface Room { readonly free: boolean; restock: (read: boolean) => Promise<void>; say: (text: string, ms?: number) => void; /** What the shelf for the reader's own books is called from here. */ readonly shelf: string }

const PASTED = '粘贴的内容';

export const countOf = (marks: Notebook['marks']) => {
  const lines = marks.filter((m) => m.text).length;
  const thoughts = marks.filter((m) => m.note).length;
  return [lines || !thoughts ? (lines ? `${lines} 条划线` : '还没有划线') : '', thoughts ? `${thoughts} 条想法` : ''].filter(Boolean).join(' · ');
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
    verdict.textContent = lost.length
      ? `没有在${lost.map((n) => (n === PASTED ? n : `“${n}”`)).join('、')}里找到书。请放入从微信读书复制的完整笔记，开头要带书名。`
      : '';
    shelve.disabled = !books.length;
    shelve.textContent = books.length ? `把 ${books.length} 本书放上书架` : '放上书架';
    clear.hidden = !desk.mine.length;
    clear.textContent = '移走我的书';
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
      ? '内容只保存在这个浏览器里，不会上传。'
      : '内容只在这个页面里处理，不会上传。这里不能保存，刷新后需要重新放入。';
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
    if (left) room.say(`书格最多放 ${SHELF} 本，有 ${left} 本没有放下`, 7000);
    else if (desk.lasting && !saved) room.say('书已放好，但内容太多，浏览器没能保存，刷新后需要重新放入', 7000);
    else room.say(best.marks.length ? `${n} 本书已放到${room.shelf}，划线和想法抄在这本笔记本里` : `${n} 本书已放到${room.shelf}的“我的书”`, 8000);
  });
  clear.addEventListener('click', async () => {
    if (!clear.dataset.sure) {
      clear.dataset.sure = '1';
      clear.textContent = `确定移走全部 ${desk.mine.length} 本？`;
      return;
    }
    if (!room.free) return;
    desk.clear();
    panel.close();
    await room.restock(false);
    room.say('已移走你的书，这个浏览器里的划线和想法也一并删除了');
  });
}
