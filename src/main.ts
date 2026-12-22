import { passages, type Passage } from './passages';

/** One passage per local calendar day; `?p=<id>` opens a specific one. */
function choosePassage(): Passage {
  const id = new URLSearchParams(location.search).get('p');
  const now = new Date();
  const day = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
  return passages.find((p) => p.id === id) ?? passages[day % passages.length];
}

function paragraph(source: string): HTMLParagraphElement {
  const p = document.createElement('p');
  source.split('_').forEach((part, i) => {
    if (i % 2 === 0) {
      p.append(part);
    } else {
      const em = document.createElement('em');
      em.textContent = part;
      p.append(em);
    }
  });
  return p;
}

const byId = (id: string) => document.getElementById(id)!;

const passage = choosePassage();
const print = document.querySelector<HTMLElement>('.print')!;
print.lang = passage.lang;
byId('book-title').textContent = passage.book;
byId('running-heading').textContent = passage.heading;
byId('folio-left').textContent = String(passage.page);
byId('folio-right').textContent = String(passage.page + 1);

if (!passage.midChapter) {
  const heading = document.createElement('h1');
  heading.textContent = passage.heading;
  byId('text').append(heading);
}
byId('text').append(...passage.paragraphs.map(paragraph));

/** A tab opened in the background waits, instead of building a room nobody sees. */
function whenVisible(): Promise<void> {
  if (!document.hidden) return Promise.resolve();
  return new Promise((resolve) =>
    document.addEventListener('visibilitychange', () => resolve(), { once: true }),
  );
}

// Without WebGL, or if the room fails to load, the page is still there to read.
whenVisible()
  .then(() => import('./room'))
  .then(({ enterRoom }) =>
    enterRoom(byId('room') as HTMLCanvasElement, print, byId('look') as HTMLButtonElement),
  )
  .catch((error: unknown) => {
    console.warn('Showing the page without the room:', error);
    document.body.classList.add('flat');
  })
  .finally(() => document.body.classList.remove('loading'));
