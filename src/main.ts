import { passages, type Passage } from './passages';
import { drawPages, drawProps } from './desk';
import { drawShelves } from './shelves';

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
document.querySelector<HTMLElement>('.book')!.lang = passage.lang;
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

document.querySelector('.shelves')!.innerHTML = drawShelves();
document.querySelector('.props')!.innerHTML = drawProps();
document.querySelector('.pages')!.innerHTML = drawPages();
