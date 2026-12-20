import {readSetting,writeSetting} from '../lib/accountState';
import React, { useMemo, useRef, useState } from 'react';
import { ImagePlus, X, RotateCcw, Check } from 'lucide-react';
import { CategoryPlate } from './CategoryPlate';
import { Lamp, Plate } from './NookArt';
import { edition } from '../data/edition';
import { COLOR_BY_NUMBER_PAGES } from '../data/colorByNumberPages';
import { MYSTERY_MOSAIC_ITEMS, readMosaicPreviewUrl, readMosaicSavedMeta } from '../lib/mysteryMosaic';
import { readCbnSavedMeta } from '../lib/colorByNumber';
import type { ProjectCard } from '../types';

type Volume = {
  id: string;
  title: string;
  kind: number;
  open: () => void;
  count: number;
};
type Drawing = { id: string; name: string; image: string };
type Props = { owner: string; projects: ProjectCard[]; volumes: Volume[]; categories: Volume[][] };
function drawings(projects: ProjectCard[], wanted: Set<string> | null) {
  const list: Drawing[] = projects
    .filter((p) => p.thumbnailDataUrl && (!wanted || wanted.has('draw/' + p.id)))
    .map((p) => ({ id: 'draw/' + p.id, name: p.title, image: p.thumbnailDataUrl }));
  for (const page of COLOR_BY_NUMBER_PAGES) {
    if (wanted && !wanted.has('paint/' + page.id)) continue;
    if (
      (['standard', 'masterpiece'] as const).some((mode) => {
        const meta = readCbnSavedMeta(page.id, mode);
        return meta && meta.totalCount > 0 && meta.filledCount === meta.totalCount;
      })
    )
      list.push({ id: 'paint/' + page.id, name: page.title, image: page.artImageUrl });
  }
  for (const item of MYSTERY_MOSAIC_ITEMS) {
    if (wanted && !wanted.has('tile/' + item.id)) continue;
    const meta = readMosaicSavedMeta(item.id);
    if (meta && meta.totalCount > 0 && meta.filledCount === meta.totalCount)
      list.push({
        id: 'tile/' + item.id,
        name: item.secretTitle,
        image: readMosaicPreviewUrl(item.id) || item.artImageUrl,
      });
  }
  return list;
}
export function Bookshop({ owner, projects, volumes, categories }: Props) {
  const storageKey = JSON.stringify(['book-jackets-v1', edition.id, owner]);
  const [covers, setCovers] = useState<Record<string, string>>(() => {
    try {
      const data = JSON.parse(readSetting(storageKey) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch {
      return {};
    }
  });

  const [tab, setTab] = useState(() => Math.max(0, categories.findIndex(group => group.length)));
  const [target, setTarget] = useState<Volume | null>(null);
  const choices = useMemo(
    () => drawings(projects, target ? null : new Set(Object.values(covers))),
    [projects, target, covers],
  );
  const [error, setError] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  function choose(art?: Drawing) {
    if (!target) return;
    const next = { ...covers };
    if (art) next[target.id] = art.id;
    else delete next[target.id];
    try {
      writeSetting(storageKey, JSON.stringify(next));
      setCovers(next);
      dialog.current?.close();
    } catch {
      setError('Could not save this cover on this device. Check available storage and try again.');
    }
  }
  function volume(book: Volume, category: boolean) {
    const custom = choices.find((d) => d.id === covers[book.id]);

    const noun = ['page', 'puzzle', 'secret'][book.kind];
    return (
      <div className={'bound volume-' + book.kind} key={book.id}>
        <button
          type="button"
          className={'jacket' + (custom ? ' pictured' : '')}
          onClick={book.open}
          aria-label={'Open ' + book.title}
        >
          {category ? <CategoryPlate title={book.title} kind={book.kind} /> : <Plate kind={book.kind} />}
          {custom && (
            <img
              key={custom.image}
              src={custom.image}
              alt=""
              onError={(event) => {
                event.currentTarget.hidden = true;
              }}
            />
          )}
          <span className="foil">
            <span>{book.title}</span>
          </span>
          <span className="jacket-note">
            {book.count} {noun}
            {book.count === 1 ? '' : 's'}
          </span>
        </button>
        <button
          type="button"
          className="cover-change"
          title={'Change cover of ' + book.title}
          aria-label={'Change cover of ' + book.title}
          onClick={() => {
            setTarget(book);
            setError('');
            dialog.current?.showModal();
          }}
        >
          <ImagePlus size={16} />
        </button>
      </div>
    );
  }
  return (
    <>
      <section className="nook" aria-label="The Coloring Bookshop">
        <header>
          <span className="nook-kicker">{edition.dedication}</span>
          <h1>The Coloring Bookshop</h1>
        </header>
        <div className="walnut">
          <Lamp />
          <div className="reading-stack" aria-hidden="true">
            <div className="tea">✦</div>
            <i />
            <i />
            <i />
          </div>
          <div className="volumes">{volumes.map((book) => volume(book, false))}</div>
        </div>
      </section>
      {categories.some(group => group.length) && <section className="shelf-catalog" aria-label="Category books">
        <div className="shelf-heading">
          <h2>Browse the shelves</h2>
          <div>
            {volumes.map((v, i) => categories[i].length > 0 && (
              <button type="button" key={v.id} aria-pressed={tab === i} onClick={() => setTab(i)}>
                {['Freehand', 'By number', 'Mysteries'][i]}
              </button>
            ))}
          </div>
        </div>
        <div className="little-books">{categories[tab].map((book) => volume(book, true))}</div>
      </section>}
      <dialog
        ref={dialog}
        className="cover-dialog"
        aria-labelledby="cover-heading"
        onClose={() => setTarget(null)}
      >
        <button
          className="float-right p-3"
          aria-label="Close cover picker"
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        <h2 id="cover-heading">Cover for {target?.title}</h2>
        <p>
          Choose a saved drawing or completed puzzle. The title stays on top. Your choice follows the
          artwork. Guest choices stay in this browser.
        </p>
        {error && <p role="alert">{error}</p>}
        {target && (
          <div className="cover-options">
            <button type="button" onClick={() => choose()}>
              <RotateCcw />
              Original cover
            </button>
            {choices.map((d) => (
              <button
                type="button"
                key={d.id}
                onClick={() => choose(d)}
                aria-pressed={covers[target.id] === d.id}
              >
                <img src={d.image} alt="" loading="lazy" />
                {covers[target.id] === d.id && <Check size={16} />}
                {d.name}
              </button>
            ))}
          </div>
        )}
        {target && !choices.length && <p>Save a drawing or finish a puzzle to add your first cover.</p>}
      </dialog>
    </>
  );
}
