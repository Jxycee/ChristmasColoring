import { cloudEnabled } from '../lib/firebase';
import { COLOR_BY_NUMBER_PAGES, type ColorByNumberPageDef } from '../data/colorByNumberPages';
import { readCbnSavedMeta } from '../lib/colorByNumber';
import { MYSTERY_MOSAIC_ITEMS, readMosaicSavedMeta, type MysteryMosaicItem } from '../lib/mysteryMosaic';
import { edition } from '../data/edition';
import { drawPaper, paperOrDefault } from '../lib/paper';
import { parseFxStrokes, renderAnimatedFxLayer } from '../lib/animatedFx';
import { resolveProject } from '../lib/storage';
import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  Download,
  HardDrive,
  LogIn,
  Paintbrush,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { ProjectCard, SavedProject } from '../types';
import {
  STOCK_COLORING_PAGES,
  findStockPageById,
  getStockPagePreviewUrl,
} from '../data/stockPages';
import { renderRasterLineArtToOverlay } from '../lib/lineArtConverter';
import { exportLocalVaultBackup, importLocalVaultBackup } from '../lib/storage';

interface GalleryViewProps {
  onOpenNumbers: (page: ColorByNumberPageDef) => void;
  onOpenMystery: (item: MysteryMosaicItem) => void;
  user: User | null;
  projects: ProjectCard[];
  syncingCloud?: boolean;
  onSyncCloudNow?: () => Promise<void>;
  onOpenProject: (project: ProjectCard) => void;
  onRenameProject: (project: ProjectCard, newTitle: string) => Promise<void>;
  onDeleteProject: (project: ProjectCard) => Promise<void>;
  onBrowseLibrary: () => void;
  onSignIn: () => void;
  onVaultRestored?: () => void;
}

function formatDate(ms: number): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(ms));
  } catch {
    return 'Saved';
  }
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Composites high-resolution PNG (2400x3200) directly from a saved project's paint layer + crisp line art.
 */
async function exportSavedProjectHighRes(
  project: SavedProject,
  format: 'png' | 'jpeg' = 'png'
): Promise<void> {
  const width = 2400;
  const height = 3200;
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return;

  drawPaper(ctx, paperOrDefault(project.paper), width, height);

  // Layer 1: Paint strokes
  if (project.paintLayerDataUrl) {
    try {
      const paintImg = await loadImage(project.paintLayerDataUrl);
      ctx.drawImage(paintImg, 0, 0, width, height);
    } catch {
      throw Error('Unreadable paint');
    }
  }

  // Export a deterministic frame of the saved effects under the line art.
  if (project.fxLayerJson) renderAnimatedFxLayer(ctx, parseFxStrokes(project.fxLayerJson), 0, width / 900);

  // Layer 2: Crisp high-resolution line art overlay
  if (project.sourceType === 'stock' && project.stockPageId) {
    const stock = findStockPageById(project.stockPageId, project.stockAsset);
    if (!stock) throw Error('Missing stock artwork');
    const lineCanvas = document.createElement('canvas');
    lineCanvas.width = width;
    lineCanvas.height = height;
    const rasterImg = await loadImage(getStockPagePreviewUrl(stock));
    renderRasterLineArtToOverlay(rasterImg, lineCanvas);
    ctx.drawImage(lineCanvas, 0, 0, width, height);
  } else if (project.sourceType === 'custom' && project.customLineArtDataUrl) {
    try {
      const customImg = await loadImage(project.customLineArtDataUrl);
      ctx.drawImage(customImg, 0, 0, width, height);
    } catch {
      throw Error('Unreadable line art');
    }
  }

  const mime = format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise<Blob>((resolve, reject) =>
    out.toBlob(value => value ? resolve(value) : reject(Error('Encoding failed')), mime, 0.95)
  );
  const dataUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${project.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-highres.${format === 'jpeg' ? 'jpg' : 'png'}`;
  document.body.appendChild(link);
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(dataUrl), 30000);
  document.body.removeChild(link);
}

export const GalleryView: React.FC<GalleryViewProps> = ({
  user,
  projects, onOpenNumbers, onOpenMystery,
  syncingCloud = false,
  onSyncCloudNow,
  onOpenProject,
  onRenameProject,
  onDeleteProject,
  onBrowseLibrary,
  onSignIn,
  onVaultRestored,
}) => {
  const unsyncedCount = useMemo(
    () => projects.filter((p) => !p.syncedToCloud).length,
    [projects]
  );
  const [vaultNotice, setVaultNotice] = useState<string>('');
  const [showVaultMenu, setShowVaultMenu] = useState(false);
  const [sortMode, setSortMode] = useState<'book' | 'recent'>('book');
  const [pendingRestore, setPendingRestore] = useState<{ text: string; count: number } | null>(null);

  useEffect(() => {
    if (!showVaultMenu) return;
    const onKey = (ev: KeyboardEvent) => { if (ev.key === 'Escape') setShowVaultMenu(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showVaultMenu]);
  const [search, setSearch] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  // Chronological coloring book page numbers (based on createdAtMs — date first edited)
  const pageNumberById = useMemo(() => {
    const ordered = [...projects].sort((a, b) => a.createdAtMs - b.createdAtMs);
    const map = new Map<string, number>();
    ordered.forEach((p, idx) => map.set(p.id, idx + 1));
    return map;
  }, [projects]);

  // Device puzzle summaries respect staged vault restores and never reveal hidden art.
  const finishedKey = JSON.stringify(['finished-v1',edition.id,user?.uid??'local']);
  const [finishedOnly,setFinishedOnly]=useState(false);
  const [finished,setFinished]=useState<Set<string>>(()=>{
    try{return new Set(JSON.parse(localStorage.getItem(finishedKey)??'[]'))}catch{return new Set()}
  });
  function mark(id:string){
    const next=new Set(finished);
    if(next.has(id))next.delete(id);else next.add(id);
    try{localStorage.setItem(finishedKey,JSON.stringify([...next]));setFinished(next)}
    catch{setVaultNotice('Could not update your finished collection. Check browser storage.')}
  }
  async function downloadProject(id:string){
    try{
      const json=await exportLocalVaultBackup(user?.uid??'local',id);
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([json],{type:'application/json'}));
      link.download='hearth-hue-drawing-'+Date.now()+'.json';
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(link.href),4000);
      setVaultNotice('Editable project requested. Use Vault → Restore from Backup under the same account to open a copy. Includes paint, animated effects and available local undo history.');
    }catch{setVaultNotice('Could not export this drawing. Check that the drawing and its page are available locally.')}
  }
  const puzzles = useMemo(() => {
    const rows: {done:boolean; image?:string; key:string; title:string; mode:string; updated:number; count:string; open:()=>void}[] = [];
    for (const page of COLOR_BY_NUMBER_PAGES) {
      const [meta] = (['standard','masterpiece'] as const)
        .map(mode=>readCbnSavedMeta(page.id,mode)).filter(m=>m && m.filledCount>0)
        .sort((a,b)=>(b?.updatedAt ?? 0)-(a?.updatedAt ?? 0));
      if (meta) rows.push({done:meta.totalCount>0 && meta.filledCount===meta.totalCount,image:page.thumbUrl,key:'cbn-'+page.id,title:page.title,mode:'Color by Number',updated:meta.updatedAt,
        count:meta.filledCount+' of '+meta.totalCount+' shapes',open:()=>onOpenNumbers(page)});
    }
    for (const item of MYSTERY_MOSAIC_ITEMS) {
      const meta=readMosaicSavedMeta(item.id);
      if (meta?.filledCount) rows.push({done:meta.completed,image:meta.completed?item.artImageUrl:undefined,key:'mosaic-'+item.id,title:meta.completed?item.secretTitle:'Mystery #'+String(item.mysteryNumber).padStart(2,'0'),
        mode:'Mystery Mosaic',updated:meta.updatedAt,count:meta.filledCount+(meta.filledCount===1?' tile':' tiles'),open:()=>onOpenMystery(item)});
    }
    return rows.sort((a,b)=>sortMode==='book'?a.updated-b.updated:b.updated-a.updated);
  },[onOpenNumbers,onOpenMystery,sortMode,projects]);
  const total=projects.length+puzzles.length;
  const matches=puzzles.filter(row=>(!finishedOnly||row.done)&&(row.title+' '+row.mode).toLowerCase().includes(search.trim().toLowerCase()));

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const sorted = projects.filter(p=>!finishedOnly||finished.has(p.id)).sort((a, b) =>
      sortMode === 'book' ? a.createdAtMs - b.createdAtMs : b.updatedAtMs - a.updatedAtMs
    );
    if (!q) return sorted;
    return sorted.filter(
      (p) =>
        p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [projects, search, sortMode,finishedOnly,finished]);

  const handleConfirmRename = async (project: ProjectCard) => {
    if (draftTitle.trim()) {
      await onRenameProject(project, draftTitle.trim());
    }
    setEditingId(null);
  };

  const handleHighResDownload = async (project: ProjectCard) => {
    setExportingId(project.id);
    try {
      await exportSavedProjectHighRes(await resolveProject(project), 'png');
    } catch {
      window.alert('Export failed. Reopen the latest project and try again.');
    } finally {
      setExportingId(null);
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#E6E2DA] dark:border-[#2C2926] mb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] tracking-tight">
            Saved Projects Gallery
          </h1>
          <p className="text-sm text-[#5C574F] dark:text-[#A39C92] mt-1.5 tabular-nums">
            {total} saved {total === 1 ? 'project' : 'projects'} · {user ? 'Check cloud status before switching devices.' : 'Guest saves stay in this browser or app.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div
            className="inline-flex rounded-xl border border-[#DFDBD2] dark:border-[#34302C] bg-white dark:bg-[#1E1D1B] p-0.5 shrink-0"
            role="group"
            aria-label="Sort gallery"
          >
            <button
              type="button"
              onClick={() => setSortMode('book')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                sortMode === 'book'
                  ? 'bg-[#1E4D3B] text-white'
                  : 'text-[#5C574F] dark:text-[#A8A196] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
              }`}
            >
              Book Order
            </button>
            <button
              type="button"
              onClick={() => setSortMode('recent')}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                sortMode === 'recent'
                  ? 'bg-[#1E4D3B] text-white'
                  : 'text-[#5C574F] dark:text-[#A8A196] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA]'
              }`}
            >
              Recent
            </button>
          </div>
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-[#7A746B] dark:text-[#8E877D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search saved artworks…"
              aria-label="Search saved artworks"
              className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#34302C] bg-white dark:bg-[#1E1D1B] text-sm text-[#1F1D1B] dark:text-[#F3F0EA] placeholder:text-[#8E877D] dark:placeholder:text-[#7A746B] focus:outline-none focus:ring-2 focus:ring-[#1E4D3B]/30 dark:focus:ring-[#74C6A3]/30 focus:border-[#1E4D3B] dark:focus:border-[#74C6A3]"
            />
          </div>
          {user && onSyncCloudNow && (
            <button
              type="button"
              disabled={syncingCloud}
              onClick={() => void onSyncCloudNow()}
              title={
                unsyncedCount > 0
                  ? `Upload ${unsyncedCount} device-only drawing${unsyncedCount === 1 ? '' : 's'} to Google Cloud`
                  : 'Re-check Cloud Sync'
              }
              className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-60 ${
                unsyncedCount > 0
                  ? 'border-[#1E4D3B] dark:border-[#74C6A3] bg-[#1E4D3B] text-white hover:bg-[#173D2E]'
                  : 'border-[#DFDBD2] dark:border-[#34302C] bg-white dark:bg-[#1E1D1B] text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825]'
              }`}
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${syncingCloud ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">
                {syncingCloud
                  ? 'Syncing…'
                  : unsyncedCount > 0
                  ? `Sync ${unsyncedCount} to Cloud`
                  : 'Cloud Synced'}
              </span>
            </button>
          )}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setShowVaultMenu((v) => !v)}
              aria-expanded={showVaultMenu}
              aria-haspopup="menu"
              title="Vault Backup & Restore"
              className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#34302C] bg-white dark:bg-[#1E1D1B] text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <HardDrive className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
              <span className="hidden sm:inline">Vault</span>
            </button>
            {showVaultMenu && (
              <>
                <div
                  className="fixed inset-0 z-20"
                  aria-hidden="true"
                  onClick={() => setShowVaultMenu(false)}
                />
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-[#DFDBD2] dark:border-[#34302C] bg-[#FAF9F7]/98 dark:bg-[#1E1D1B]/98 backdrop-blur-xl shadow-xl dark:shadow-[0_14px_36px_rgba(0,0,0,0.6)] p-1.5 z-30 space-y-1"
                >
                <button
                  type="button"
                  role="menuitem"
                  onClick={async () => {
                    setShowVaultMenu(false);
                    let json: string;
                    try {
                      json = await exportLocalVaultBackup(user?.uid ?? 'local');
                    } catch {
                      setVaultNotice('Vault unavailable. Check device storage and stock art access. No file was created.');
                      return;
                    }
                    const blob = new Blob([json], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `hearth-hue-vault-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
                    setVaultNotice('Vault download requested. Includes local history. Device puzzles are included in guest exports.');
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#EFECE5] dark:hover:bg-[#2B2926] inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4 text-[#1E4D3B] dark:text-[#74C6A3]" />
                  <span>Export vault (.json)</span>
                </button>
                <label
                  role="menuitem"
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl text-left text-xs font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] hover:bg-[#EFECE5] dark:hover:bg-[#2B2926] inline-flex items-center gap-2 cursor-pointer"
                >
                  <HardDrive className="w-4 h-4 text-[#C89132] dark:text-[#F0C16B]" />
                  <span>Restore from Backup…</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={async (e) => {
                      setShowVaultMenu(false);
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        if (file.size > 256 * 1024 * 1024) throw Error('File too large');
                        const text = await file.text();
                        const parsed = JSON.parse(text);
                        const list = Array.isArray(parsed?.projects) ? parsed.projects : Array.isArray(parsed) ? parsed : [];
                        setPendingRestore({ text, count: list.length });
                      } catch {
                        setVaultNotice('That file is not a valid '+edition.appName+' Vault backup.');
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-3 mb-4 flex-wrap">
        <button type="button" aria-pressed={finishedOnly} onClick={()=>setFinishedOnly(v=>!v)}
          className="min-h-11 px-4 rounded-full border border-current/20 aria-pressed:bg-[#194b40] aria-pressed:text-white font-semibold">
          Finished artwork ({puzzles.filter(p=>p.done).length+projects.filter(p=>finished.has(p.id)).length})
        </button>
        <span className="text-sm">{finishedOnly?'Tap Finished artwork again to see all saves.':'Completed puzzles appear here automatically. Mark drawings finished on this device.'}</span>
      </div>
      {pendingRestore && (
        <div className="mb-4 rounded-xl border border-[#C89132]/40 bg-[#FAF3E6] dark:bg-[#2E2416] px-4 py-3 text-xs text-[#5B3D24] dark:text-[#F3D8A8] flex flex-wrap items-center justify-between gap-3">
          <span>
            Ready to merge <strong>{pendingRestore.count}</strong> saved{' '}
            {pendingRestore.count === 1 ? 'artwork' : 'artworks'} from your backup into this device? Recovered copies stay on this device. Existing drawings are preserved.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingRestore(null)}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DFDBD2] dark:border-[#4A3C28] bg-white dark:bg-[#242220] font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                const payload = pendingRestore.text;
                setPendingRestore(null);
                let count: number;
                try {
                  count = await importLocalVaultBackup(payload, user?.uid ?? 'local');
                } catch {
                  onVaultRestored?.();
                  setVaultNotice('Recovery stopped. Check the file, owner, device progress and free space. Retry the same file to resume.');
                  return;
                }
                setVaultNotice(
                  count > 0
                    ? `Restored ${count} artwork${count === 1 ? '' : 's'} into your book!`
                    : 'Recovery complete. No new artwork copies were needed.'
                );
                onVaultRestored?.();
              }}
              className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-[#1E4D3B] text-white font-semibold cursor-pointer"
            >
              Confirm Restore
            </button>
          </div>
        </div>
      )}

      {vaultNotice && (
        <div className="mb-4 rounded-xl border border-[#1E4D3B]/25 dark:border-[#74C6A3]/30 bg-[#1E4D3B]/5 dark:bg-[#1E4D3B]/25 px-4 py-2.5 text-xs text-[#1E4D3B] dark:text-[#A5DFC4] flex items-center justify-between">
          <span>{vaultNotice}</span>
          <button type="button" onClick={() => setVaultNotice('')} className="font-semibold underline cursor-pointer">
            Dismiss
          </button>
        </div>
      )}

      {!user && cloudEnabled && (
        <div className="mb-8 rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] bg-white dark:bg-[#1D1C1A] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#1F1D1B] dark:text-[#F3F0EA]">
              Projects are saved on this device
            </p>
            <p className="text-xs text-[#6B655D] dark:text-[#A39C92] mt-0.5">
              Sign in with the same Google account in Safari and the Home Screen app before drawing.
              Guest drawings stay where you created them. Confirm cloud sync before switching devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onSignIn}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E4D3B] text-white text-sm font-medium hover:bg-[#173D2E] dark:hover:bg-[#256049] transition-colors inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In to Sync</span>
          </button>
        </div>
      )}

      {matches.length>0 && <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Saved puzzles">
        {matches.map(row=><button type="button" key={row.key} onClick={row.open}
          className="rounded-2xl border border-current/15 p-4 text-left cursor-pointer hover:bg-emerald-600/10">
          {row.done&&row.image&&<img src={row.image} alt="" loading="lazy" className="w-full object-contain h-44 mb-3 rounded-xl"/>}
          <span className="text-xs font-semibold">{row.mode}{row.done?' · Complete':''}</span>
          <strong className="block">{row.title}</strong>
          <span className="text-sm">{row.count} · Reopen</span>
        </button>)}
      </section>}
      {filtered.length === 0 && matches.length === 0 ? (
        <div className="bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] p-12 text-center">
          <h2 className="font-display text-2xl font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] mb-2">
            {finishedOnly ? 'No finished pictures match this view' : projects.length === 0 ? 'Your gallery is ready for its first artwork' : 'No matching projects'}
          </h2>
          <p className="text-sm text-[#5C574F] dark:text-[#A39C92] max-w-md mx-auto mb-6">
            {finishedOnly ? 'Return to all saves to mark a drawing finished or complete a puzzle.' : projects.length === 0
              ? `Open any coloring page from our ${STOCK_COLORING_PAGES.length}-page ${edition.collection} library or upload your own coloring image, then tap Save inside the studio.`
              : 'Try a different search term to locate your saved coloring page.'}
          </p>
          <button
            type="button"
            onClick={onBrowseLibrary}
            className="min-h-[48px] px-6 py-3 rounded-xl bg-[#1E4D3B] text-white text-sm font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] transition-colors cursor-pointer"
          >
            Browse Coloring Library
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((project) => {
            const isEditing = editingId === project.id;
            const isConfirmDelete = deletingId === project.id;
            const isExporting = exportingId === project.id;

            return (
              <article
                key={project.id}
                className="bg-white dark:bg-[#1D1C1A] rounded-2xl border border-[#E6E2DA] dark:border-[#302D29] overflow-hidden flex flex-col transition-all duration-150 hover:-translate-y-0.5 hover:shadow-md dark:hover:shadow-[0_12px_32px_rgba(0,0,0,0.45)] focus-within:ring-2 focus-within:ring-[#1E4D3B]/40 dark:focus-within:ring-[#74C6A3]/40"
              >
                <button
                  type="button"
                  onClick={() => onOpenProject(project)}
                  className="relative aspect-[3/4] bg-[#F5F2EC] dark:bg-[#262421] p-3 overflow-hidden cursor-pointer group"
                >
                  <span className="absolute top-3 left-3 z-10 px-2.5 py-1 rounded-full bg-[#1F1D1B]/75 backdrop-blur-xs text-[11px] font-semibold text-[#FAF9F7] tabular-nums shadow-xs">
                    Page {pageNumberById.get(project.id) ?? 1}
                  </span>
                  {project.thumbnailDataUrl ? (
                    <img
                      src={project.thumbnailDataUrl}
                      alt={project.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain rounded-lg bg-white transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  ) : (
                    <div className="w-full h-full rounded-lg bg-white dark:bg-[#2D2A27] border border-[#ECE8E0] dark:border-[#3A3631] flex items-center justify-center text-xs text-[#7A746B] dark:text-[#A39C92]">
                      Artwork Preview
                    </div>
                  )}
                </button>

                <div className="p-4 border-t border-[#F0ECE4] dark:border-[#2C2926] space-y-3 flex-1 flex flex-col justify-between">
                  <div>
                    {isEditing ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={120}
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleConfirmRename(project);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          autoFocus
                          className="flex-1 min-h-[38px] px-2.5 py-1 rounded-lg border border-[#1E4D3B] dark:border-[#74C6A3] bg-white dark:bg-[#242220] text-sm text-[#1F1D1B] dark:text-[#F3F0EA] focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void handleConfirmRename(project)}
                          aria-label="Save title"
                          className="min-w-[38px] min-h-[38px] rounded-lg bg-[#1E4D3B] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Cancel rename"
                          className="min-w-[38px] min-h-[38px] rounded-lg border border-[#DFDBD2] dark:border-[#3A3631] text-[#5C574F] dark:text-[#A8A196] flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="text-base font-semibold text-[#1F1D1B] dark:text-[#F3F0EA] truncate">
                          <span className="block text-xs">Freehand</span><span>{project.title}</span>
                        </h2>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(project.id);
                            setDraftTitle(project.title);
                          }}
                          aria-label={`Rename ${project.title}`}
                          className="p-1.5 rounded-lg text-[#7A746B] dark:text-[#A39C92] hover:text-[#1F1D1B] dark:hover:text-[#F3F0EA] hover:bg-[#F3F0EA] dark:hover:bg-[#2A2825] cursor-pointer shrink-0"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-2 text-xs text-[#6B655D] dark:text-[#A39C92] mt-1">
                      <span>{project.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{formatDate(project.updatedAtMs)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        {project.recovered ? 'Recovered copy' : project.syncedToCloud ? (
                          <>
                            <Cloud className="w-3 h-3 text-[#1E4D3B] dark:text-[#74C6A3]" />
                            Cloud
                          </>
                        ) : (
                          <>
                            <HardDrive className="w-3 h-3" />
                            Device
                          </>
                        )}
                      </span>
                    </div>
                  </div>

                  {isConfirmDelete ? (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#F0ECE4] dark:border-[#2C2926]">
                      <span className="text-xs font-medium text-[#B5384B] dark:text-[#F4909F]">
                        Delete permanently?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDeletingId(null)}
                          className="min-h-[36px] px-3 rounded-lg border border-[#DFDBD2] dark:border-[#3A3631] text-xs font-medium text-[#5C574F] dark:text-[#B5AEA4] cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await onDeleteProject(project);
                            setDeletingId(null);
                          }}
                          className="min-h-[36px] px-3 rounded-lg bg-[#B5384B] text-white text-xs font-semibold cursor-pointer"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#F0ECE4] dark:border-[#2C2926]">
                      <div className="flex flex-wrap w-full justify-between text-xs font-semibold">
                        <button type="button" className="min-h-11 px-2 underline" aria-pressed={finished.has(project.id)} onClick={()=>mark(project.id)}>{finished.has(project.id)?'Unmark finished':'Mark finished'}</button>
                        <button type="button" className="min-h-11 px-2 underline" onClick={()=>void downloadProject(project.id)}>Editable file</button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onOpenProject(project)}
                        className="flex-1 min-h-[42px] px-3 py-2 rounded-xl bg-[#1E4D3B] text-white text-xs font-semibold hover:bg-[#173D2E] dark:hover:bg-[#256049] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Paintbrush className="w-3.5 h-3.5" />
                        <span>Continue</span>
                      </button>

                      <button
                        type="button"
                        disabled={isExporting}
                        onClick={() => void handleHighResDownload(project)}
                        title="Export High-Resolution 2400x3200 PNG"
                        className="min-h-[42px] px-3 py-2 rounded-xl border border-[#DFDBD2] dark:border-[#36322E] bg-white dark:bg-[#242220] text-[#1F1D1B] dark:text-[#F3F0EA] text-xs font-medium hover:bg-[#F3F0EA] dark:hover:bg-[#2E2B28] transition-colors inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>{isExporting ? 'Exporting…' : 'HD PNG'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setDeletingId(project.id)}
                        aria-label={`Delete ${project.title}`}
                        className="min-w-[42px] min-h-[42px] rounded-xl border border-[#DFDBD2] dark:border-[#36322E] text-[#7A746B] dark:text-[#A39C92] hover:text-[#B5384B] dark:hover:text-[#F4909F] hover:border-[#B5384B]/40 flex items-center justify-center transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
};
