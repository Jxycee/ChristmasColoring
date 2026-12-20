import { useAccessibilityPrefs } from './lib/accessibility';
import { edition } from './data/edition';
import {connectState,type Conflict} from './lib/cloudState';
import {isScratchSession,pendingPuzzles} from './lib/scratchMode';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, db, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  cacheCloudProjectsLocally,
  deleteProjectHybrid,
  loadGallery, copyGuestDrawing,
  resolveProject,
  renameProjectHybrid,
  subscribeUserCloudProjects,
  syncAllLocalProjectsToCloud,
  syncUserProfileToCloud,
} from './lib/storage';
import { projectCard } from './lib/cards';
import { usePWAUpdate } from './hooks/usePWA';
import { OfflineIndicator, PWAUpdateBanner } from './components/PWAInstallButton';
import type {
  AppView,
  ColoringCategory,
  LineStyle,
  SavedProject,
  ProjectCard,
  StockColoringPage,
  StudioSession,
} from './types';
import { STOCK_COLORING_PAGES } from './data/stockPages';
import { ErrorBoundary } from './components/ErrorBoundary';
import { TopNav } from './components/TopNav';
import { HomeView } from './components/HomeView';
const LibraryView = lazy(() =>
  import('./components/LibraryView').then((m) => ({ default: m.LibraryView }))
);
const GalleryView = lazy(() =>
  import('./components/GalleryView').then((m) => ({ default: m.GalleryView }))
);
const CustomArtView = lazy(() =>
  import('./components/CustomArtView').then((m) => ({ default: m.CustomArtView }))
);
const ColoringStudio = lazy(() =>
  import('./components/ColoringStudio').then((m) => ({ default: m.ColoringStudio }))
);
const ColorByNumberView = lazy(() =>
  import('./components/ColorByNumberView').then((m) => ({ default: m.ColorByNumberView }))
);
const ColorByNumberStudio = lazy(() =>
  import('./components/ColorByNumberStudio').then((m) => ({ default: m.ColorByNumberStudio }))
);
const MysteryMosaicView = lazy(() =>
  import('./components/MysteryMosaicView').then((m) => ({ default: m.MysteryMosaicView }))
);
const MysteryMosaicStudio = lazy(() =>
  import('./components/MysteryMosaicStudio').then((m) => ({ default: m.MysteryMosaicStudio }))
);
const BrushQaRunner = lazy(() =>
  import('./components/BrushQaRunner').then((m) => ({ default: m.BrushQaRunner }))
);
import { type ColorByNumberGalleryItem } from './components/ColorByNumberView';
import { PagePreviewModal } from './components/PagePreviewModal';
import { COLOR_BY_NUMBER_PAGES, type ColorByNumberPageDef } from './data/colorByNumberPages';
import { MYSTERY_MOSAIC_ITEMS, type MysteryMosaicItem } from './lib/mysteryMosaic';
import { BookFlipTransition, type BookFlipPageItem } from './components/BookFlipTransition';
import { getStockPagePreviewUrl } from './data/stockPages';
import {
  applyResolvedThemeToDocument,
  loadThemePreference,
  resolveTheme,
  saveThemePreference,
  type ResolvedTheme,
  type ThemePreference,
} from './lib/theme';

function resolveInitialCbnTestPage(): ColorByNumberPageDef | null {
  if (typeof window === 'undefined') return null;
  const host = window.location.hostname;
  if (!import.meta.env.DEV && host !== 'localhost' && host !== '127.0.0.1') {
    return null;
  }
  const param = new URLSearchParams(window.location.search).get('cbnTest');
  if (!param) return null;
  return (
    COLOR_BY_NUMBER_PAGES.find((p) => p.id === param) ??
    COLOR_BY_NUMBER_PAGES[0] ??
    null
  );
}

function isDevBrushQaMode(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  if (!import.meta.env.DEV && host !== 'localhost' && host !== '127.0.0.1') return false;
  return new URLSearchParams(window.location.search).has('brushQa');
}

function StudioAppShell() {
  if (isDevBrushQaMode()) {
    return (
      <Suspense fallback={<div className="p-6 text-sm">Loading Brush Craftsman QA…</div>}>
        <BrushQaRunner />
      </Suspense>
    );
  }
  useAccessibilityPrefs();
  const [initialCbnTestPage] = useState<ColorByNumberPageDef | null>(() =>
    resolveInitialCbnTestPage()
  );
  const [view, showView] = useState<AppView>(() =>
    initialCbnTestPage ? 'numbers-studio' : 'home'
  );
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [drawingStatus,setDrawingStatus]=useState('');
  const [progressStatus,setProgressStatus]=useState('');
  const [conflict,setConflict]=useState<Conflict|null>(null);
  const [stateRevision,refreshState]=useState(0);
  const stateSync=useRef<ReturnType<typeof connectState>|null>(null);
  const editing=useRef(false);
  editing.current=view==='numbers-studio'||view==='mystery-studio';
  useEffect(()=>{if(!editing.current)stateSync.current?.resume()},[view]);
  const [authMessage, setAuthMessage] = useState('');
  const [syncNotice, setSyncNotice] = useState('');
  const [syncingCloud, setSyncingCloud] = useState(false);
  const { updateReady, applyUpdate } = usePWAUpdate();
  const syncInFlightRef = useRef(false);

  const [themePreference, setThemePreference] = useState<ThemePreference>(() =>
    loadThemePreference()
  );
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() =>
    resolveTheme(loadThemePreference())
  );

  // Sync resolved theme with DOM and live system color scheme changes
  useEffect(() => {
    const sync = () => {
      const nextResolved = resolveTheme(themePreference);
      setResolvedTheme(nextResolved);
      applyResolvedThemeToDocument(nextResolved);
    };
    sync();

    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return;
    }
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (themePreference === 'system') {
        sync();
      }
    };
    if (typeof media.addEventListener === 'function') {
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    }
    media.addListener(onChange);
    return () => media.removeListener(onChange);
  }, [themePreference]);

  const isDarkMode = resolvedTheme === 'dark';

  const handleToggleDarkMode = useCallback(() => {
    const nextPref: ThemePreference = isDarkMode ? 'light' : 'dark';
    setThemePreference(nextPref);
    saveThemePreference(nextPref);
  }, [isDarkMode]);

  const [localProjects, setLocalProjects] = useState<ProjectCard[]>([]);
  const [cloudProjects, setCloudProjects] = useState<SavedProject[]>([]);

  const [previewPage, setPreviewPage] = useState<StockColoringPage | null>(null);
  const [activeSession, setActiveSession] = useState<StudioSession | null>(null);
  const [activeCbnPage, setActiveCbnPage] = useState<ColorByNumberGalleryItem | null>(
    () => initialCbnTestPage
  );
  const [activeMosaic, setActiveMosaic] = useState<MysteryMosaicItem | null>(null);
  const [libraryCategory, setLibraryCategory] = useState<ColoringCategory | 'All'>('All');
  const [cbnCategory, setCbnCategory] = useState<string>('All');
  const [mosaicCategory, setMosaicCategory] = useState<string>('All');
  const [bookFlipState, setBookFlipState] = useState<{
    pagesToFlip: BookFlipPageItem[];
    targetPage: BookFlipPageItem;
    totalPagesInBook: number;
    pendingSession: StudioSession;
  } | null>(null);

  const leaveStudio = useRef<null | (() => Promise<boolean>)>(null);
  const setView = useCallback((next:AppView, id?:string) => {
    const section=next==='numbers-studio'?'numbers':next==='mystery-studio'?'mysteries':next;
    const hash='#/'+section+(id?'/'+encodeURIComponent(id):'');
    if(location.hash!==hash) history.pushState(null,'',hash);
    showView(next);
  },[]);
  const previewStock = (page:StockColoringPage) => {
    setView('library',page.id);
    setPreviewPage(page);
  };

  const handleNavigate = useCallback((nextView: AppView) => {
    if (nextView === 'library') {
      setLibraryCategory('All');
    } else if (nextView === 'numbers') {
      setCbnCategory('All');
    } else if (nextView === 'mysteries') {
      setMosaicCategory('All');
    }
    setView(nextView);
  }, []);

  const handleOpenCategory = useCallback((category: ColoringCategory) => {
    setLibraryCategory(category);
    setView('library');
  }, []);

  const handleOpenCbnCategory = useCallback((category: string) => {
    setCbnCategory(category);
    setView('numbers');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOpenMosaicCategory = useCallback((category: string) => {
    setMosaicCategory(category);
    setView('mysteries');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleOpenCbnPage = useCallback((page: ColorByNumberGalleryItem) => {
    if (pendingPuzzles().some(k => k.endsWith('_'+page.id) || k.endsWith('_'+page.id+'__mp'))) {
      setSyncNotice('Finish restoring this puzzle from the original vault in Saved Projects.');
      return;
    }
    setActiveCbnPage(page);
    setView('numbers-studio',page.id);
  }, []);

  const handleOpenMosaic = useCallback((item: MysteryMosaicItem) => {
    if (pendingPuzzles().some(k => k.endsWith('_'+item.id))) {
      setSyncNotice('Finish restoring this puzzle from the original vault in Saved Projects.');
      return;
    }
    setActiveMosaic(item);
    setView('mystery-studio',item.id);
  }, []);

  useEffect(()=>{
    if(initialCbnTestPage) return;
    let disposed=false;
    async function followLocation(){
      const target=location.hash;
      if(leaveStudio.current && !(await leaveStudio.current())){
        if(!disposed) history.replaceState(null,'','#/studio');
        return;
      }
      if(disposed || target!==location.hash)return;
      const [section,key]=target.slice(2).split('/');
      setPreviewPage(null);
      setBookFlipState(null);
      if(section==='numbers' && key){
        const page=COLOR_BY_NUMBER_PAGES.find(p=>encodeURIComponent(p.id)===key);
        if(page){handleOpenCbnPage(page);return}
      }
      if(section==='mysteries' && key){
        const item=MYSTERY_MOSAIC_ITEMS.find(p=>encodeURIComponent(p.id)===key);
        if(item){handleOpenMosaic(item);return}
      }
      if(section==='library'){
        setLibraryCategory('All');
        setPreviewPage(STOCK_COLORING_PAGES.find(p=>encodeURIComponent(p.id)===key)??null);
      }
      if(section==='numbers')setCbnCategory('All');
      if(section==='mysteries')setMosaicCategory('All');
      // Private freehand data stays out of links. Restore from Saved Projects.
      if(section==='studio')history.replaceState(null,'','#/gallery');
      showView(section==='studio'?'gallery':
        section==='gallery'||section==='custom'||section==='library'||section==='numbers'||section==='mysteries'?section:'home');
    }
    if(location.hash.startsWith('#/'))void followLocation();
    window.addEventListener('hashchange',followLocation);
    return ()=>{disposed=true;window.removeEventListener('hashchange',followLocation)};
  },[initialCbnTestPage,handleOpenCbnPage,handleOpenMosaic]);

  // Load device IndexedDB projects immediately on mount
  const refreshLocalProjects = useCallback(async () => {
    try {
      setLocalProjects(await loadGallery());
    } catch {
      setSyncNotice('Could not read this device’s artwork. The list may be incomplete.');
    }
  }, []);

  useEffect(() => {
    void refreshLocalProjects();
  }, [refreshLocalProjects]);

  const runCloudUploadSync = useCallback(
    async (targetUser: User, showFeedback = false) => {
      if (!targetUser.emailVerified || syncInFlightRef.current) return;
      syncInFlightRef.current = true;
      setSyncingCloud(true);
      try {
        const res = await syncAllLocalProjectsToCloud(targetUser);
        if (auth?.currentUser?.uid !== targetUser.uid) return;
        await refreshLocalProjects();
        if (res.failed > 0) {
          setSyncNotice('Some changes remain on this device. Check the gallery for local copies.');
        } else if (res.uploaded > 0) {
          setSyncNotice(
            `Synced ${res.uploaded} drawing${res.uploaded === 1 ? '' : 's'} to Google Cloud.`
          );
        } else if (showFeedback) {
          setSyncNotice('No pending drawing uploads. Recovered copies stay on this device.');
        }
      } catch (err) {
        console.warn('Automatic cloud sync skipped:', err);
        if (showFeedback) {
          setSyncNotice('Could not complete cloud sync right now. Local copies are safe.');
        }
      } finally {
        syncInFlightRef.current = false;
        setSyncingCloud(false);
      }
    },
    [refreshLocalProjects]
  );

  // Listen to Firebase Auth state & run two-way sync (download cloud -> cache locally, AND upload local -> cloud!)
  useEffect(() => {
    if (!auth) { setAuthLoading(false); return; }
    let unsubCloud: (() => void) | null = null;
    let initialUploadTriggeredForUid: string | null = null;

    const retryOnline = () => {
      if (auth?.currentUser) void runCloudUploadSync(auth?.currentUser);
    };
    window.addEventListener('online',retryOnline);
    let previousUid:string|null|undefined;
    const unsubAuth = onAuthStateChanged(auth, (currentUser) => {
      const uid=currentUser?.uid??null;
      if(previousUid!==undefined&&previousUid!==uid){
        if(leaveStudio.current)void leaveStudio.current();
        setBookFlipState(null);
        setActiveSession(null);
        setView('gallery');
      }
      previousUid=uid;
      setDrawingStatus(uid?'Checking cloud drawings…':'');
      stateSync.current?.close();
      stateSync.current=null;
      setConflict(null);
      setProgressStatus('');
      const changed=()=>{
        refreshState(v=>v+1);
        setThemePreference(loadThemePreference());
        window.dispatchEvent(new Event('hearth-hue-a11y-change'));
      };
      if(db && currentUser?.emailVerified && !isScratchSession()){
        stateSync.current=connectState(db,currentUser.uid,edition.id,changed,setProgressStatus,setConflict,()=>editing.current);
      }
      changed();
      setCloudProjects([]);
      setSyncNotice('');
      setUser(currentUser);
      setAuthLoading(false);

      if (unsubCloud) {
        unsubCloud();
        unsubCloud = null;
      }

      if (currentUser && !isScratchSession()) {
        void syncUserProfileToCloud(currentUser).catch((err) => {
          console.warn('Profile sync skipped:', err);
        });
        unsubCloud = subscribeUserCloudProjects(currentUser.uid, (projects) => {
          if (auth?.currentUser?.uid !== currentUser.uid) return;
          setDrawingStatus('Drawing list checked '+new Date().toLocaleTimeString());
          setCloudProjects(projects);
          // Mirror cloud artwork into local IndexedDB for seamless offline iPad access
          void cacheCloudProjectsLocally(projects).then((changed) => {
            if (changed) void refreshLocalProjects();
          }).catch(error => console.warn('Offline copy unavailable:', error));
          // Once the first cloud snapshot arrives for this user, push any unsynced local drawings up to Firestore!
          if (initialUploadTriggeredForUid !== currentUser.uid) {
            initialUploadTriggeredForUid = currentUser.uid;
            void runCloudUploadSync(currentUser, false);
          }
        },()=>{if(auth?.currentUser?.uid===currentUser.uid)setDrawingStatus('Cloud drawings unavailable. Check your connection and reload.')});
      } else {
        setCloudProjects([]);
        initialUploadTriggeredForUid = null;
      }
    });

    return () => {
      window.removeEventListener('online',retryOnline);
      stateSync.current?.close();
      unsubAuth();
      if (unsubCloud) unsubCloud();
    };
  }, [refreshLocalProjects, runCloudUploadSync]);

  const mergedProjects = useMemo(() => {
    const map = new Map<string, ProjectCard>();
    const owner = user?.uid ?? 'local';
    for (const p of localProjects) {
      if (p.ownerId === owner) map.set(p.id, p);
    }
    for (const cp of cloudProjects) {
      if (cp.ownerId === owner && !map.has(cp.id)) map.set(cp.id, cp);
    }
    return Array.from(map.values()).filter(p=>!p.pendingDelete).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [localProjects, cloudProjects, user]);

  // Chronological coloring book order (sorted by createdAtMs — date first edited)
  const chronologicalBookPages = useMemo<BookFlipPageItem[]>(() => {
    const ordered = [...mergedProjects].sort((a, b) => a.createdAtMs - b.createdAtMs);
    return ordered.map((proj, idx) => ({
      id: proj.id,
      title: proj.title,
      thumbnailUrl: proj.thumbnailDataUrl || '',
      pageNumber: idx + 1,
    }));
  }, [mergedProjects]);

  const launchStudioWithBookFlip = useCallback(
    (session: StudioSession, targetThumbnailUrl: string) => {
      const existingIdx = session.projectId
        ? chronologicalBookPages.findIndex((p) => p.id === session.projectId)
        : -1;

      if (existingIdx >= 0) {
        const target = chronologicalBookPages[existingIdx];
        setBookFlipState({
          pagesToFlip: chronologicalBookPages.slice(0, existingIdx),
          targetPage: target,
          totalPagesInBook: chronologicalBookPages.length,
          pendingSession: session,
        });
      } else {
        const nextNum = chronologicalBookPages.length + 1;
        setBookFlipState({
          pagesToFlip: chronologicalBookPages,
          targetPage: {
            id: session.projectId || `new_${Date.now()}`,
            title: session.title,
            thumbnailUrl: targetThumbnailUrl,
            pageNumber: nextNum,
          },
          totalPagesInBook: nextNum,
          pendingSession: session,
        });
      }
    },
    [chronologicalBookPages]
  );

  const handleSignIn = async () => {
    setAuthMessage('');
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthMessage('Could not complete Google Sign-In. Please allow popups and try again.');
      }
    }
  };

  const handleSignOut = async () => {
    setAuthMessage('');
    await signOutUser();
  };

  const handleStartStockPage = (page: StockColoringPage) => {
    setPreviewPage(null);
    launchStudioWithBookFlip(
      {
        title: page.title,
        category: page.category,
        sourceType: 'stock',
        stockPageId: page.id,
        stockAsset: page.imageUrl.startsWith('/art/') ? page.imageUrl : undefined,
        lineStyle: page.lineStyle,
        customLineArtDataUrl: '',
      },
      getStockPagePreviewUrl(page)
    );
  };

  const handleStartBlankCanvas = () => {
    launchStudioWithBookFlip(
      {
        title: 'Untitled Sketch',
        category: 'Freehand Sketch',
        sourceType: 'blank',
        stockPageId: '',
        lineStyle: 'standard',
        customLineArtDataUrl: '',
      },
      ''
    );
  };

  const handleStartCustomColoring = (payload: {
    title: string;
    lineStyle: LineStyle;
    transparentOverlayDataUrl: string;
    previewWhiteDataUrl: string;
  }) => {
    launchStudioWithBookFlip(
      {
        title: payload.title,
        category:
          payload.lineStyle === 'standard' ? 'Uploaded Coloring Page' : 'Custom Photo Art',
        sourceType: 'custom',
        stockPageId: '',
        lineStyle: payload.lineStyle,
        customLineArtDataUrl: payload.transparentOverlayDataUrl,
      },
      payload.previewWhiteDataUrl || payload.transparentOverlayDataUrl
    );
  };

  const handleOpenSavedProject = async (card: ProjectCard) => {
    let project: SavedProject;
    try {
      project = await resolveProject(card);
      if ((auth?.currentUser?.uid ?? 'local') !== project.ownerId) return;
    } catch {
      setSyncNotice('Artwork changed or unavailable. Check the refreshed gallery.');
      await refreshLocalProjects();
      return;
    }
    launchStudioWithBookFlip(
      {
        projectId: project.id,
        createdAtMs: project.createdAtMs,
        localRevision: project.localRevision,
        title: project.title,
        category: project.category,
        sourceType: project.sourceType,
        stockPageId: project.stockPageId,
        stockAsset: project.stockAsset ?? (project.sourceType === 'stock'
          ? STOCK_COLORING_PAGES.find(p => p.id === project.stockPageId && p.imageUrl.startsWith('/art/'))?.imageUrl
          : undefined),
        lineStyle: project.lineStyle,
        customLineArtDataUrl: project.customLineArtDataUrl,
        initialPaintLayerDataUrl: project.paintLayerDataUrl,
        initialFxLayerJson: project.fxLayerJson,
        paper: project.paper,
      },
      project.thumbnailDataUrl || project.customLineArtDataUrl || ''
    );
  };

  const handleProjectSaved = (saved: SavedProject) => {
    setLocalProjects(rows => [projectCard(saved), ...rows.filter(row => row.id !== saved.id)]);
  };

  const handleRenameProject = async (project: ProjectCard, newTitle: string) => {
    try { await renameProjectHybrid(await resolveProject(project), newTitle, user); }
    catch { setSyncNotice('Rename stopped. Check the latest copy and retry.'); }
    await refreshLocalProjects();
  };

  const handleDeleteProject = async (project: ProjectCard) => {
    try { await deleteProjectHybrid(await resolveProject(project), user); }
    catch { setSyncNotice('Delete stopped. Check the latest copy and retry.'); }
    await refreshLocalProjects();
  };

  if(authLoading && !isScratchSession())return <div role="status">Opening your library…</div>;
  // Fullscreen Tap-to-Color by Number Studio
  if (view === 'numbers-studio' && activeCbnPage) {
    return (
      <Suspense
        fallback={
          <div className="h-[100dvh] w-full flex items-center justify-center bg-[#FAF9F7] dark:bg-[#141312] text-sm text-[#6B655D] dark:text-[#A39C92]">
            Preparing Color-by-Number Studio…
          </div>
        }
      >
        <ColorByNumberStudio key={activeCbnPage.id}
          page={activeCbnPage}
          isDarkMode={isDarkMode}
          onToggleDarkMode={handleToggleDarkMode}
          onExit={() => setView('numbers')}
        />
      </Suspense>
    );
  }

  // Fullscreen Zero-Spoiler Mystery Pixel Mosaic Studio
  if (view === 'mystery-studio' && activeMosaic) {
    return (
      <Suspense
        fallback={
          <div className="h-[100dvh] w-full flex items-center justify-center bg-[#0C0C0F] text-sm text-[#A8A39A]">
            Preparing Mystery Mosaic Grid…
          </div>
        }
      >
        <MysteryMosaicStudio key={activeMosaic.id}
          item={activeMosaic}
          isDarkMode={isDarkMode}
          onToggleDarkMode={handleToggleDarkMode}
          onExit={() => setView('mysteries')}
        />
      </Suspense>
    );
  }

  // Fullscreen distraction-free Coloring Studio
  if (view === 'studio' && activeSession) {
    return (
      <Suspense
        fallback={
          <div className="h-[100dvh] w-full flex items-center justify-center bg-[#FAF9F7] dark:bg-[#141312] text-sm text-[#6B655D] dark:text-[#A39C92]">
            Opening Studio…
          </div>
        }
      >
        <ColoringStudio leaveStudio={leaveStudio}
          session={activeSession}
          user={user}
          isDarkMode={isDarkMode}
          onToggleDarkMode={handleToggleDarkMode}
          onExit={() => {
            setView('home');
            void refreshLocalProjects();
          }}
          onCloudSettled={refreshLocalProjects}
          onProjectSaved={handleProjectSaved}
        />
      </Suspense>
    );
  }

  return (
    <div className="reading-room min-h-screen bg-[#F3EDE2] dark:bg-[#161513] text-[#1F1C18] dark:text-[#F2ECE2] flex flex-col transition-colors">
      <TopNav
        activeView={view}
        onNavigate={handleNavigate}
        user={user}
        authLoading={authLoading}
        isDarkMode={isDarkMode}
        onToggleDarkMode={handleToggleDarkMode}
        onSignIn={() => void handleSignIn()}
        onSignOut={() => void handleSignOut()}
      />

      {pendingPuzzles().length > 0 && (
        <div role="alert" className="mx-auto max-w-4xl px-4 py-3 text-sm text-amber-900 dark:text-amber-200">
          Puzzle recovery was interrupted. In Saved Projects, open Vault and restore the same guest file to finish.
        </div>
      )}
      {authMessage && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div className="rounded-xl border border-[#B5384B]/30 dark:border-[#E57384]/35 bg-[#B5384B]/5 dark:bg-[#B5384B]/15 px-4 py-3 text-xs text-[#B5384B] dark:text-[#F4A5B0] flex items-center justify-between">
            <span>{authMessage}</span>
            <button
              type="button"
              onClick={() => setAuthMessage('')}
              className="font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {user && view==='gallery' && <section className="max-w-7xl mx-auto w-full px-6 pt-4 text-sm">
        <p role="status">{drawingStatus} · {progressStatus} · {mergedProjects.filter(p=>!p.syncedToCloud).length} drawings only on this device</p>
        {user.emailVerified && pendingPuzzles().length===0 && <button className="underline py-2" onClick={()=>{
          if(!window.confirm('Copy guest puzzles from this browser into '+user.email+'? Existing account progress will be skipped.'))return;
          try{
            if(auth?.currentUser?.uid!==user.uid||!stateSync.current)return;
            const count=stateSync.current.importGuest();
            setSyncNotice('Copied '+count+' guest puzzles. Check progress sync before switching devices.');
          }catch{setSyncNotice('Check connection and available space, then retry copying guest puzzles.')}
        }}>Copy guest puzzles</button>}
        {user.emailVerified && localProjects.some(p=>p.ownerId==='local'&&!p.pendingDelete)&&
        <details className="my-2"><summary>Copy a guest drawing to this account</summary>
        {localProjects.filter(p=>p.ownerId==='local'&&!p.pendingDelete).map(card=>
          <button className="block p-3 underline" key={card.id} onClick={async()=>{
            if(!window.confirm('Copy '+card.title+' to '+user.email+' and upload it? The guest original will stay here.'))return;
            try{
              if(auth?.currentUser?.uid!==user.uid)return;
              await copyGuestDrawing(card,user.uid);
              if(auth?.currentUser?.uid!==user.uid)return;
              await refreshLocalProjects();
              await runCloudUploadSync(user);
            }catch{setSyncNotice('Copy interrupted. Check Saved Projects before trying again.')}
          }}>Copy {card.title}</button>)}</details>}
      </section>}
      {conflict&&<div role="alert" className="mx-auto p-4">
        Two devices changed {conflict.id}. Choose which version to keep on both.
        <button className="p-3 underline" onClick={()=>conflict.choose(false)}>Keep this device</button>
        <button className="p-3 underline" onClick={()=>conflict.choose(true)}>Use cloud version</button>
      </div>}
      {syncNotice && (
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-4">
          <div className="rounded-xl border border-[#1E4D3B]/25 dark:border-[#74C6A3]/30 bg-[#1E4D3B]/8 dark:bg-[#1E4D3B]/25 px-4 py-2.5 text-xs text-[#1E4D3B] dark:text-[#A5DFC4] flex items-center justify-between">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={() => setSyncNotice('')}
              className="font-semibold underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <div className="flex-1" key={stateRevision}>
        {view === 'home' && (
          <HomeView
            user={user}
            recentProjects={mergedProjects}
            totalSavedCount={mergedProjects.length}
            onNavigate={handleNavigate}
            onOpenCategory={handleOpenCategory}
            onOpenCbnCategory={handleOpenCbnCategory}
            onOpenCbnPage={handleOpenCbnPage}
            onOpenMosaicCategory={handleOpenMosaicCategory}
            onOpenMosaic={handleOpenMosaic}
            onOpenProject={handleOpenSavedProject}
            onPreviewStockPage={previewStock}
            onStartStockPage={handleStartStockPage}
            onStartBlankCanvas={handleStartBlankCanvas}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
          />
        )}

        <Suspense
          fallback={
            <div className="max-w-6xl mx-auto px-4 py-12 text-center text-sm text-[#6B655D] dark:text-[#A39C92]">
              Loading…
            </div>
          }
        >
          {view === 'library' && (
          <LibraryView
            initialCategory={libraryCategory}
            onPreviewPage={previewStock}
            onQuickColorPage={handleStartStockPage}
          />
        )}

        {view === 'numbers' && (
          <ColorByNumberView
            initialCategory={cbnCategory}
            onStartColorByNumber={handleOpenCbnPage}
          />
        )}

        {view === 'mysteries' && (
          <MysteryMosaicView
            initialCategory={mosaicCategory}
            onOpenMosaic={handleOpenMosaic}
          />
        )}

        {view === 'gallery' && (
          <GalleryView
            onOpenNumbers={handleOpenCbnPage}
            onOpenMystery={handleOpenMosaic}
            user={user}
            projects={mergedProjects}
            syncingCloud={syncingCloud}
            onSyncCloudNow={async () => {
              if (user) {
                stateSync.current?.resume();
                await runCloudUploadSync(user, true);
              }
            }}
            onOpenProject={handleOpenSavedProject}
            onRenameProject={handleRenameProject}
            onDeleteProject={handleDeleteProject}
            onBrowseLibrary={() => handleNavigate('library')}
            onSignIn={() => void handleSignIn()}
            onVaultRestored={refreshLocalProjects}
          />
        )}

        {view === 'custom' && (
          <CustomArtView onStartCustomColoring={handleStartCustomColoring} />
        )}
        </Suspense>
      </div>

      <footer className="border-t border-[#E3DACB] dark:border-[#2C2824] py-6 px-4 sm:px-6 lg:px-8 mt-10">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#7A746B] dark:text-[#9E978C]">
          <span>{edition.appName} Coloring Studio · {edition.collection} Collection</span>
          <span>
            Apple Pencil Pressure &amp; Tilt Supported · {STOCK_COLORING_PAGES.length} Hand-Inked
            Pages · {COLOR_BY_NUMBER_PAGES.length} Color-by-Number · {MYSTERY_MOSAIC_ITEMS.length}{' '}
            Mystery Mosaics
          </span>
        </div>
      </footer>

      <PagePreviewModal
        page={previewPage}
        onClose={() => {setPreviewPage(null);history.replaceState(null,'','#/library')}}
        onStartColoring={handleStartStockPage}
      />

      {bookFlipState && (
        <BookFlipTransition
          pagesToFlip={bookFlipState.pagesToFlip}
          targetPage={bookFlipState.targetPage}
          totalPagesInBook={bookFlipState.totalPagesInBook}
          savedPagesCount={chronologicalBookPages.length}
          onComplete={() => {
            const pending = bookFlipState.pendingSession;
            setBookFlipState(null);
            setActiveSession(pending);
            setView('studio');
          }}
        />
      )}
      <OfflineIndicator />
      <PWAUpdateBanner visible={updateReady} onRefresh={() => void applyUpdate()} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <StudioAppShell />
    </ErrorBoundary>
  );
}
