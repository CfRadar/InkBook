import { Suspense, lazy, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  ChevronRight,
  HelpCircle,
  Lock,
  LogOut,
  Moon,
  PanelLeft,
  PanelRight,
  Printer,
  Search,
  Share2,
  Sun,
  Trash2,
  Unlock,
} from 'lucide-react';
import { useLogout, useMe } from '../features/auth/auth-api';
import { HierarchySidebar } from '../features/hierarchy/HierarchySidebar';
import {
  useCreateTopic,
  useCreateUnit,
  useSettings,
  useTree,
  useUpdateSettings,
} from '../features/hierarchy/hierarchy-api';
import { NotesPageView } from '../features/notes-page/NotesPageView';
import { UnitStudyView } from '../features/notes-page/UnitStudyView';
import { QAPanel } from '../features/qa-panel/QAPanel';
import { PYQPageView } from '../features/pyq/PYQPageView';
import { ShareModal } from '../features/sharing/ShareModal';
import { useSharedTree } from '../features/sharing/sharing-api';
import { TrashModal } from '../features/sharing/TrashModal';
import { SearchModal } from '../features/search/SearchModal';
import { ShortcutsModal } from '../components/ui/ShortcutsModal';
import { CalendarModal } from '../features/calendar/CalendarModal';
import { StudyTimer } from '../features/timer/StudyTimer';
import { YouTubeFloatingPlayer } from '../features/images/YouTubeFloatingPlayer';

const PrintExportModal = lazy(() => import('../features/sharing/PrintExportModal'));
import { FormattingBar } from '../features/notes-page/FormattingBar';
import { useUIStore } from './ui-store';
import type { UserSettings } from '../types';

export function NotebookShell({ isSharedRoute = false }: { isSharedRoute?: boolean }) {
  const { ownerId, subjectId, unitId, topicId } = useParams<{
    ownerId?: string;
    subjectId?: string;
    unitId?: string;
    topicId?: string;
  }>();
  const activeEditor = useUIStore((s) => s.activeEditor);

  const navigate = useNavigate();
  const { data: user } = useMe();
  const { data: tree } = useTree();
  const { data: sharedGroups = [] } = useSharedTree();
  const { data: settings } = useSettings();
  const updateSettings = useUpdateSettings();
  const createUnit = useCreateUnit();
  const createTopic = useCreateTopic();
  const logout = useLogout();
  const [quickCreating, setQuickCreating] = useState(false);

  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false,
  );
  const [leftOpen, setLeftOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [rightOpen, setRightOpen] = useState(
    typeof window !== 'undefined' ? window.innerWidth >= 768 : false,
  );
  const studyLocked = useUIStore((s) => s.studyLocked);
  const toggleStudyLock = useUIStore((s) => s.toggleStudyLock);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const onChange = (e: MediaQueryListEvent) => {
      setIsMobile(e.matches);
      if (e.matches) {
        setLeftOpen(false);
        setRightOpen(false);
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Auto-close left drawer on mobile when a topic is opened
  useEffect(() => {
    if (isMobile && topicId) {
      setLeftOpen(false);
    }
  }, [isMobile, topicId]);
  const [qaExpanded, setQaExpanded] = useState(false);
  const [leftWidth, setLeftWidth] = useState(340);
  const [rightWidth, setRightWidth] = useState(340);

  const [searchOpen, setSearchOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [trashOpen, setTrashOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const [unitStudyMode, setUnitStudyMode] = useState(false);

  useEffect(() => {
    setUnitStudyMode(false);
  }, [topicId, unitId]);

  const handleToggleTheme = () => {
    const nextTheme = settings?.theme === 'night' ? 'day' : 'night';
    if (nextTheme === 'night') {
      document.documentElement.setAttribute('data-theme', 'night');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    updateSettings.mutate({ theme: nextTheme });
  };

  // Sync saved widths, theme, and handwriting font
  useEffect(() => {
    if (settings?.theme === 'night') {
      document.documentElement.setAttribute('data-theme', 'night');
    } else {
      document.documentElement.removeAttribute('data-theme');
    }
    if (settings?.sidebarWidths) {
      setLeftWidth(settings.sidebarWidths.left);
      setRightWidth(settings.sidebarWidths.right);
    }
    if (settings?.fontFamily) {
      document.documentElement.style.setProperty(
        '--font-hand',
        `'${settings.fontFamily}', cursive`,
      );
    }
  }, [settings]);

  // Restore last opened topic on root visit
  useEffect(() => {
    if (!isSharedRoute && !subjectId && !unitId && !topicId && settings?.lastTopicId && tree) {
      const found = tree.topics.find((t) => t.id === settings.lastTopicId);
      if (found) {
        navigate(`/s/${found.subjectId}/u/${found.unitId}/t/${found.id}`, { replace: true });
      }
    }
  }, [isSharedRoute, subjectId, unitId, topicId, settings?.lastTopicId, tree, navigate]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key === '\\') {
        e.preventDefault();
        if (e.shiftKey) setRightOpen((v) => !v);
        else setLeftOpen((v) => !v);
      } else if (e.ctrlKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      } else if (e.key === '?' && !e.ctrlKey && !e.metaKey) {
        const target = e.target as HTMLElement | null;
        if (
          !target?.closest('.ProseMirror') &&
          target?.tagName !== 'INPUT' &&
          target?.tagName !== 'TEXTAREA'
        ) {
          e.preventDefault();
          setShortcutsOpen((v) => !v);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeSharedGroup = isSharedRoute
    ? sharedGroups.find(
        (g) =>
          (ownerId && g.owner.id === ownerId) ||
          (topicId && g.topics.some((t) => t.id === topicId)),
      )
    : undefined;

  const currentSubject = isSharedRoute
    ? activeSharedGroup?.subjects.find((s) => s.id === subjectId)
    : tree?.subjects.find((s) => s.id === subjectId);
  const currentUnit = isSharedRoute
    ? activeSharedGroup?.units.find((u) => u.id === unitId)
    : tree?.units.find((u) => u.id === unitId);
  const currentTopic = isSharedRoute
    ? activeSharedGroup?.topics.find((t) => t.id === topicId)
    : tree?.topics.find((t) => t.id === topicId);

  const startResize = (side: 'left' | 'right') => {
    let latestLeft = leftWidth;
    let latestRight = rightWidth;
    const onMove = (e: MouseEvent) => {
      if (side === 'left') {
        latestLeft = Math.min(540, Math.max(220, e.clientX));
        setLeftWidth(latestLeft);
      } else {
        latestRight = Math.min(560, Math.max(240, window.innerWidth - e.clientX));
        setRightWidth(latestRight);
      }
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      updateSettings.mutate({
        sidebarWidths: { left: latestLeft, right: latestRight },
      });
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const handleLogout = async () => {
    await logout.mutateAsync();
    navigate('/login', { replace: true });
  };

  return (
    <div className="inkbook-app-shell h-screen flex flex-col bg-paper text-ink-black overflow-hidden">
      {/* Top Bar */}
      <header className="h-12 shrink-0 border-b border-[var(--border-soft)] bg-[#f4ede0]/95 backdrop-blur-sm shadow-[0_1px_4px_rgba(45,34,24,0.05)] px-2 sm:px-3 flex items-center justify-between gap-2 overflow-hidden">
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 sm:shrink sm:min-w-0">
          <button
            type="button"
            onClick={() => setLeftOpen((v) => !v)}
            title="Toggle left sidebar (Ctrl+\)"
            aria-label="Toggle left sidebar"
            className="rounded p-1.5 text-neutral-700 hover:bg-black/5 shrink-0"
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <Link to="/" className="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <BookOpen className="h-4 w-4 text-ink-blue" />
            <span className="ink-text text-xl sm:text-2xl font-bold text-ink-blue leading-none">
              InkBook
            </span>
          </Link>

          {/* Breadcrumb */}
          <nav
            aria-label="Breadcrumb"
            className="hidden sm:flex items-center gap-1 ml-2 font-ui text-xs text-neutral-600 truncate"
          >
            {isSharedRoute && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                <span className="rounded bg-[#d6e6fa] px-1.5 py-0.5 text-[10px] font-bold text-ink-blue">
                  Shared
                </span>
              </>
            )}
            {currentSubject && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                <Link
                  to={
                    isSharedRoute && (ownerId || activeSharedGroup?.owner.id)
                      ? `/shared/${ownerId ?? activeSharedGroup?.owner.id}/s/${currentSubject.id}`
                      : `/s/${currentSubject.id}`
                  }
                  className="hover:underline truncate"
                >
                  {currentSubject.name}
                </Link>
              </>
            )}
            {currentUnit && currentSubject && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                <Link
                  to={
                    isSharedRoute && (ownerId || activeSharedGroup?.owner.id)
                      ? `/shared/${ownerId ?? activeSharedGroup?.owner.id}/s/${currentSubject.id}/u/${currentUnit.id}`
                      : `/s/${currentSubject.id}/u/${currentUnit.id}`
                  }
                  className="hover:underline truncate"
                >
                  {currentUnit.name}
                </Link>
              </>
            )}
            {currentTopic && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-neutral-400 shrink-0" />
                <span className="font-semibold text-ink-black truncate">{currentTopic.name}</span>
              </>
            )}
          </nav>
        </div>

        <div className="flex items-center gap-1 sm:gap-1.5 min-w-0 overflow-x-auto no-scrollbar py-1">
          <button
            type="button"
            onClick={handleToggleTheme}
            title={settings?.theme === 'night' ? 'Switch to Day paper' : 'Switch to Night paper'}
            aria-label="Toggle theme"
            className="shrink-0 inline-flex items-center rounded-md border border-[var(--border-soft)] bg-white/70 p-1.5 text-neutral-700 hover:bg-white transition-all duration-300 active:scale-90"
          >
            {settings?.theme === 'night' ? (
              <Sun className="h-3.5 w-3.5 text-amber-400 transition-transform duration-300 rotate-0" />
            ) : (
              <Moon className="h-3.5 w-3.5 transition-transform duration-300 -rotate-12" />
            )}
          </button>

          {currentUnit && currentSubject && (
            <button
              type="button"
              onClick={() => setUnitStudyMode((v) => !v)}
              title="View entire unit on one continuous study page"
              className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-2 py-1 font-ui text-xs font-medium transition-colors ${
                unitStudyMode
                  ? 'border-ink-blue/50 bg-[#d6e6fa] text-ink-blue'
                  : 'border-[var(--border-soft)] bg-white/70 text-neutral-700 hover:bg-white'
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Study Unit</span>
            </button>
          )}

          <button
            type="button"
            onClick={toggleStudyLock}
            title={studyLocked ? 'Unlock editing' : 'Lock notes for reading (prevent misclicks)'}
            aria-label={studyLocked ? 'Unlock notes' : 'Lock notes for reading'}
            className={`shrink-0 inline-flex items-center gap-1 rounded-md border px-2 py-1 font-ui text-xs font-semibold transition-colors ${
              studyLocked
                ? 'border-amber-400 bg-amber-100 text-amber-900'
                : 'border-[var(--border-soft)] bg-white/70 text-neutral-700 hover:bg-white'
            }`}
          >
            {studyLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
            <span className="hidden sm:inline">{studyLocked ? 'Locked' : 'Lock'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            title="Search (Ctrl+K)"
            className="shrink-0 inline-flex items-center gap-1.5 rounded-md border border-[var(--border-soft)] bg-white/70 px-2.5 py-1 font-ui text-xs text-neutral-600 hover:bg-white"
          >
            <Search className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Search</span>
            <kbd className="hidden lg:inline rounded bg-black/5 px-1 text-[10px]">Ctrl+K</kbd>
          </button>

          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            title="Study Calendar & Schedule"
            className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white/70 px-2 py-1 font-ui text-xs font-medium text-neutral-700 hover:bg-white"
          >
            <Calendar className="h-3.5 w-3.5 text-ink-blue" />
            <span className="hidden md:inline">Calendar</span>
          </button>

          <StudyTimer />

          {!isSharedRoute && (
            <button
              type="button"
              onClick={() => setShareOpen(true)}
              title="Share notes"
              className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white/70 px-2.5 py-1 font-ui text-xs font-medium text-ink-blue hover:bg-white"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Share</span>
            </button>
          )}

          <select
            aria-label="Handwriting font"
            value={settings?.fontFamily ?? 'Kalam'}
            onChange={(e) =>
              updateSettings.mutate({
                fontFamily: e.target.value as UserSettings['fontFamily'],
              })
            }
            className="hidden lg:block rounded-md border border-[var(--border-soft)] bg-white/70 px-2 py-1 font-ui text-xs text-neutral-700"
          >
            <option value="Kalam">Kalam</option>
            <option value="Patrick Hand">Patrick Hand</option>
            <option value="Caveat">Caveat</option>
          </select>

          <button
            type="button"
            onClick={() => setPrintOpen(true)}
            title="Export / Print PDF (Topic, Unit, or Book)"
            aria-label="Print or export PDF"
            className="shrink-0 rounded p-1.5 text-neutral-700 hover:bg-black/5"
          >
            <Printer className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setTrashOpen(true)}
            title="Trash"
            aria-label="Open trash"
            className="shrink-0 rounded p-1.5 text-neutral-700 hover:bg-black/5"
          >
            <Trash2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            title="Keyboard shortcuts (?)"
            aria-label="Keyboard shortcuts"
            className="hidden sm:inline-flex rounded p-1.5 text-neutral-700 hover:bg-black/5 shrink-0"
          >
            <HelpCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setRightOpen((v) => !v)}
            title="Toggle Q&A panel (Ctrl+Shift+\)"
            aria-label="Toggle right Q&A panel"
            className="shrink-0 rounded p-1.5 text-neutral-700 hover:bg-black/5"
          >
            <PanelRight className="h-4 w-4" />
          </button>

          <span className="hidden xl:inline font-ui text-xs text-neutral-600 ml-1 shrink-0">
            {user?.username}
          </span>

          <button
            type="button"
            onClick={handleLogout}
            disabled={logout.isPending}
            className="shrink-0 inline-flex items-center gap-1 rounded-md border border-[var(--border-soft)] bg-white/70 px-2 py-1 font-ui text-xs font-medium text-neutral-700 hover:bg-white transition-colors"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {!isSharedRoute && !studyLocked && currentTopic && (
        <FormattingBar editor={activeEditor} />
      )}

      {/* 3-Column Workspace (slide-over drawers on mobile) */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Mobile backdrop */}
        {isMobile && (leftOpen || rightOpen) && (
          <div
            onClick={() => {
              setLeftOpen(false);
              setRightOpen(false);
            }}
            className="fixed inset-0 top-12 z-30 bg-black/35 backdrop-blur-[2px]"
          />
        )}

        {/* Left Layered Hierarchy */}
        {leftOpen && (
          <>
            <aside
              style={isMobile ? undefined : { width: leftWidth }}
              className={
                isMobile
                  ? 'fixed top-12 bottom-0 left-0 z-40 w-[86vw] max-w-[340px] border-r border-[var(--border-soft)] shadow-2xl overflow-hidden'
                  : 'shrink-0 h-full border-r border-[var(--border-soft)] overflow-hidden'
              }
            >
              <HierarchySidebar
                ownerId={ownerId}
                subjectId={subjectId}
                unitId={unitId}
                topicId={topicId}
                isSharedRoute={isSharedRoute}
              />
            </aside>
            {!isMobile && (
              <div
                onMouseDown={() => startResize('left')}
                className="w-1 cursor-col-resize bg-transparent hover:bg-ink-blue/30 transition-colors shrink-0"
              />
            )}
          </>
        )}

        {/* Centre Notes / PYQ Area */}
        <main className="flex-1 min-w-0 h-full overflow-y-auto bg-paper relative">
          {unitStudyMode && currentUnit && currentSubject ? (
            <UnitStudyView
              subjectId={currentSubject.id}
              unitId={currentUnit.id}
              unitName={currentUnit.name}
              topics={(isSharedRoute
                ? activeSharedGroup?.topics ?? []
                : tree?.topics ?? []
              ).filter((t) => t.unitId === currentUnit.id)}
              isSharedRoute={isSharedRoute}
              sharedOwnerId={ownerId ?? activeSharedGroup?.owner.id}
              onExitStudy={() => setUnitStudyMode(false)}
            />
          ) : currentTopic ? (
            qaExpanded && currentTopic.type === 'NOTES' ? (
              <div className="h-full bg-[#f7f2e8]">
                <QAPanel
                  topicId={currentTopic.id}
                  isSharedRoute={isSharedRoute}
                  expanded
                  onToggleExpand={() => setQaExpanded(false)}
                />
              </div>
            ) : currentTopic.type === 'NOTES' ? (
              <NotesPageView
                topicId={currentTopic.id}
                topicName={currentTopic.name}
                isSharedRoute={isSharedRoute}
              />
            ) : (
              <PYQPageView
                topicId={currentTopic.id}
                topicName={currentTopic.name}
                isSharedRoute={isSharedRoute}
              />
            )
          ) : (
            <div className="h-full flex items-center justify-center p-8">
              <div className="max-w-md text-center rounded-xl border border-[var(--border-soft)] bg-paper/90 p-7 shadow-[var(--shadow-paper)] space-y-4">
                <div>
                  <h2 className="ink-text text-3xl font-bold text-ink-blue mb-2">
                    Pick or create a Topic
                  </h2>
                  <p className="font-ui text-sm text-neutral-600">
                    Use the stacked index tabs on the left to add a Subject → Unit → Topic.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {currentUnit && (
                    <button
                      type="button"
                      onClick={() => setUnitStudyMode(true)}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-ink-blue/40 bg-[#d6e6fa] px-4 py-2 font-ui text-xs font-semibold text-ink-blue shadow-sm hover:opacity-90"
                    >
                      <BookOpen className="h-3.5 w-3.5" />
                      Study Whole Unit
                    </button>
                  )}
                  {!isSharedRoute && (unitId || subjectId) && (
                    <button
                      type="button"
                      disabled={quickCreating}
                      onClick={async () => {
                        if (quickCreating) return;
                        setQuickCreating(true);
                        try {
                          if (unitId && subjectId) {
                            const existing = tree?.topics.find((t) => t.unitId === unitId);
                            if (existing) {
                              navigate(`/s/${subjectId}/u/${unitId}/t/${existing.id}`);
                              return;
                            }
                            const created = await createTopic.mutateAsync({
                              unitId,
                              name: 'General Notes',
                              type: 'NOTES',
                            });
                            updateSettings.mutate({ lastTopicId: created.topic.id });
                            navigate(`/s/${subjectId}/u/${unitId}/t/${created.topic.id}`);
                          } else if (subjectId) {
                            const existingTopic = tree?.topics.find((t) => t.subjectId === subjectId);
                            if (existingTopic) {
                              navigate(
                                `/s/${subjectId}/u/${existingTopic.unitId}/t/${existingTopic.id}`,
                              );
                              return;
                            }
                            let targetUnitId = tree?.units.find((u) => u.subjectId === subjectId)?.id;
                            if (!targetUnitId) {
                              const createdUnit = await createUnit.mutateAsync({
                                subjectId,
                                name: 'General',
                              });
                              targetUnitId = createdUnit.unit.id;
                            }
                            const createdTopic = await createTopic.mutateAsync({
                              unitId: targetUnitId,
                              name: 'Notes',
                              type: 'NOTES',
                            });
                            updateSettings.mutate({ lastTopicId: createdTopic.topic.id });
                            navigate(
                              `/s/${subjectId}/u/${targetUnitId}/t/${createdTopic.topic.id}`,
                            );
                          }
                        } finally {
                          setQuickCreating(false);
                        }
                      }}
                      className="inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--cover-bg)] px-4 py-2 font-ui text-xs font-semibold text-white shadow-sm hover:opacity-95 disabled:opacity-60"
                    >
                      {quickCreating
                        ? 'Opening notes...'
                        : unitId
                          ? 'Write Notes in this Unit'
                          : 'Write Notes in this Subject'}
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>

        {/* Right Q&A Panel */}
        {rightOpen && !qaExpanded && (
          <>
            {!isMobile && (
              <div
                onMouseDown={() => startResize('right')}
                className="w-1 cursor-col-resize bg-transparent hover:bg-ink-blue/30 transition-colors shrink-0"
              />
            )}
            <aside
              style={isMobile ? undefined : { width: rightWidth }}
              className={
                isMobile
                  ? 'fixed top-12 bottom-0 right-0 z-40 w-[90vw] max-w-[360px] border-l border-[var(--border-soft)] bg-[#f7f2e8] shadow-2xl overflow-hidden'
                  : 'shrink-0 h-full border-l border-[var(--border-soft)] bg-[#f7f2e8] overflow-hidden'
              }
            >
              {currentTopic ? (
                <QAPanel
                  topicId={currentTopic.id}
                  isPYQ={currentTopic.type === 'PYQ'}
                  isSharedRoute={isSharedRoute}
                  onToggleExpand={() => setQaExpanded(true)}
                />
              ) : (
                <div className="p-4">
                  <h2 className="font-ui text-xs font-bold uppercase tracking-wider text-neutral-600 mb-3">
                    Topic Q&amp;A
                  </h2>
                  <p className="font-ui text-xs text-neutral-500">
                    Open a topic to view its Q&amp;A.
                  </p>
                </div>
              )}
            </aside>
          </>
        )}
      </div>

      {/* Modals */}
      {searchOpen && <SearchModal onClose={() => setSearchOpen(false)} />}
      {shareOpen && (
        <ShareModal
          currentSubjectId={subjectId}
          currentUnitId={unitId}
          currentTopicId={topicId}
          onClose={() => setShareOpen(false)}
        />
      )}
      {trashOpen && <TrashModal onClose={() => setTrashOpen(false)} />}
      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}
      {calendarOpen && <CalendarModal onClose={() => setCalendarOpen(false)} />}
      {printOpen && (
        <Suspense fallback={null}>
          <PrintExportModal
            initialSubjectId={subjectId}
            initialUnitId={unitId}
            initialTopicId={topicId}
            isSharedRoute={isSharedRoute}
            sharedOwnerId={ownerId}
            onClose={() => setPrintOpen(false)}
          />
        </Suspense>
      )}
      <YouTubeFloatingPlayer />
    </div>
  );
}
