import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ExternalLink, FileText, Menu, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import {
  defaultNavigation,
  homeSectionOptions,
  navPanelColors,
  normalizeSlug,
  sanitizeCustomPage,
  sanitizeNavigation,
  type CustomPublicPage,
  type NavMenuItem,
  type NavTargetType,
} from '@/lib/public-site-navigation';

type Props = {
  open: boolean;
  initialTab: 'menu' | 'pages';
  initialMenuId?: string | null;
  initialPageSlug?: string | null;
  navigation: NavMenuItem[];
  hasCustomNavigation: boolean;
  pages: Record<string, CustomPublicPage>;
  busy: boolean;
  onClose: () => void;
  onSaveNavigation: (navigation: NavMenuItem[] | null) => Promise<boolean>;
  onSavePage: (page: CustomPublicPage) => Promise<boolean>;
  onDeletePage: (slug: string) => Promise<boolean>;
};

type PendingLinkAssign =
  | { kind: 'menu'; menuIndex: number }
  | { kind: 'link'; menuIndex: number; groupIndex: number; linkIndex: number }
  | null;

const cloneNavigation = (items: NavMenuItem[]): NavMenuItem[] =>
  items.map(menu => ({
    ...menu,
    groups: menu.groups.map(group => ({
      ...group,
      links: group.links.map(link => ({ ...link })),
    })),
  }));

const emptyPage = (slug = ''): CustomPublicPage => ({
  slug,
  eyebrow: 'LifeGen Youth Welfare',
  title: '',
  subtitle: '',
  body: '',
  ctaLabel: 'Start your check-in',
  ctaTargetType: 'section',
  ctaTarget: '#check-in',
  heroColor: 'bg-[#153c34]',
});

function DestinationPicker({
  targetType,
  target,
  pages,
  onChange,
  onCreatePage,
  onEditPage,
}: {
  targetType: NavTargetType;
  target: string;
  pages: CustomPublicPage[];
  onChange: (nextType: NavTargetType, nextTarget: string) => void;
  onCreatePage: () => void;
  onEditPage: (slug: string) => void;
}) {
  return (
    <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
      <select
        aria-label="Destination type"
        value={targetType}
        onChange={event => {
          const nextType = event.currentTarget.value as NavTargetType;
          if (nextType === 'section') onChange('section', '#testimony-title');
          else if (nextType === 'page') onChange('page', pages[0]?.slug ?? '');
          else onChange('url', 'https://');
        }}
        className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
      >
        <option value="section">Home section</option>
        <option value="page">Custom page</option>
        <option value="url">Web link / path</option>
      </select>

      {targetType === 'section' && (
        <select
          aria-label="Home page section"
          value={homeSectionOptions.some(opt => opt.value === target) ? target : '#top'}
          onChange={event => onChange('section', event.currentTarget.value)}
          className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
        >
          {homeSectionOptions.map(opt => (
            <option key={opt.value} value={opt.value}>{opt.label} ({opt.value})</option>
          ))}
        </select>
      )}

      {targetType === 'page' && (
        <div className="flex flex-wrap items-center gap-1.5">
          {pages.length > 0 ? (
            <select
              aria-label="Custom page"
              value={pages.some(p => p.slug === target) ? target : pages[0].slug}
              onChange={event => onChange('page', event.currentTarget.value)}
              className="h-9 min-w-[10rem] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
            >
              {pages.map(page => (
                <option key={page.slug} value={page.slug}>{page.title} (/page/{page.slug})</option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-slate-500">No custom pages yet.</span>
          )}
          {pages.some(p => p.slug === target) && (
            <button
              type="button"
              onClick={() => onEditPage(target)}
              className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Edit page
            </button>
          )}
          <button
            type="button"
            onClick={onCreatePage}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
          >
            <Plus size={13} aria-hidden="true" /> New page
          </button>
        </div>
      )}

      {targetType === 'url' && (
        <input
          type="text"
          aria-label="Custom URL or path"
          value={target}
          onChange={event => onChange('url', event.currentTarget.value)}
          placeholder="https://example.com or /check-in"
          className="h-9 rounded-lg border border-slate-300 px-2.5 text-xs text-slate-800"
        />
      )}
    </div>
  );
}

export function PublicNavigationEditorDialog({
  open,
  initialTab,
  initialMenuId,
  initialPageSlug,
  navigation,
  hasCustomNavigation,
  pages,
  busy,
  onClose,
  onSaveNavigation,
  onSavePage,
  onDeletePage,
}: Props) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<'menu' | 'pages'>(initialTab);
  const [draftNav, setDraftNav] = useState<NavMenuItem[]>(() => cloneNavigation(navigation));
  const [activeMenuIndex, setActiveMenuIndex] = useState(0);
  const [editingPage, setEditingPage] = useState<CustomPublicPage | null>(null);
  const [isNewPage, setIsNewPage] = useState(false);
  const [slugTouched, setSlugTouched] = useState(false);
  const [pendingAssign, setPendingAssign] = useState<PendingLinkAssign>(null);
  const [error, setError] = useState('');

  const pageList = Object.values(pages).sort((a, b) => a.title.localeCompare(b.title));

  useEffect(() => {
    if (!open) return;
    setError('');
    setPendingAssign(null);
    const cloned = cloneNavigation(navigation);
    setDraftNav(cloned);
    setTab(initialTab);

    if (initialMenuId) {
      const idx = cloned.findIndex(item => item.id === initialMenuId);
      setActiveMenuIndex(idx >= 0 ? idx : 0);
    } else {
      setActiveMenuIndex(0);
    }

    if (initialTab === 'pages' && initialPageSlug) {
      const existing = pages[initialPageSlug];
      if (existing) {
        setEditingPage({ ...existing });
        setIsNewPage(false);
        setSlugTouched(true);
      } else {
        setEditingPage({
          ...emptyPage(normalizeSlug(initialPageSlug)),
          title: initialPageSlug.replace(/-/g, ' ').replace(/\b\w/g, char => char.toUpperCase()),
        });
        setIsNewPage(true);
        setSlugTouched(true);
      }
    } else {
      setEditingPage(null);
      setIsNewPage(false);
      setSlugTouched(false);
    }
  }, [open, initialTab, initialMenuId, initialPageSlug, navigation, pages]);

  const activeMenu = draftNav[activeMenuIndex] ?? draftNav[0];

  function updateMenu(index: number, updater: (menu: NavMenuItem) => NavMenuItem) {
    setDraftNav(prev => prev.map((item, i) => (i === index ? updater(item) : item)));
  }

  function moveMenu(index: number, delta: -1 | 1) {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= draftNav.length) return;
    setDraftNav(prev => {
      const copy = [...prev];
      const [moved] = copy.splice(index, 1);
      copy.splice(nextIndex, 0, moved);
      return copy;
    });
    setActiveMenuIndex(nextIndex);
  }

  function addMenu() {
    if (draftNav.length >= 6) return;
    const id = `menu-${Date.now().toString(36)}`;
    const color = navPanelColors[draftNav.length % navPanelColors.length].value;
    const nextItem: NavMenuItem = {
      id,
      title: 'New menu',
      panel: color,
      mode: 'dropdown',
      groups: [
        {
          id: `${id}-g1`,
          links: [{ id: `${id}-l1`, label: 'Overview', targetType: 'section', target: '#top' }],
        },
      ],
    };
    setDraftNav(prev => [...prev, nextItem]);
    setActiveMenuIndex(draftNav.length);
  }

  function deleteMenu(index: number) {
    if (draftNav.length <= 1) return;
    setDraftNav(prev => prev.filter((_, i) => i !== index));
    setActiveMenuIndex(prev => Math.max(0, Math.min(prev, draftNav.length - 2)));
  }

  function startNewPage(assign: PendingLinkAssign = null) {
    setError('');
    setPendingAssign(assign);
    setEditingPage(emptyPage());
    setIsNewPage(true);
    setSlugTouched(false);
    setTab('pages');
  }

  function startEditPage(slug: string) {
    const found = pages[slug];
    if (!found) return;
    setError('');
    setPendingAssign(null);
    setEditingPage({ ...found });
    setIsNewPage(false);
    setSlugTouched(true);
    setTab('pages');
  }

  async function handlePublishNav() {
    setError('');
    const clean = sanitizeNavigation(draftNav);
    if (!clean) {
      setError('Every menu needs a title and at least one valid link or destination (URLs must start with https:// or /).');
      return;
    }
    const ok = await onSaveNavigation(clean);
    if (ok) onClose();
  }

  async function handleResetNav() {
    setError('');
    const ok = await onSaveNavigation(null);
    if (ok) {
      setDraftNav(cloneNavigation(defaultNavigation));
      setActiveMenuIndex(0);
      onClose();
    }
  }

  async function handleSavePage() {
    if (!editingPage) return;
    setError('');
    const clean = sanitizeCustomPage(editingPage);
    if (!clean) {
      setError('Enter a page title, a valid URL slug (letters, numbers, hyphens), and page content.');
      return;
    }
    const ok = await onSavePage(clean);
    if (!ok) return;

    if (pendingAssign) {
      if (pendingAssign.kind === 'menu') {
        updateMenu(pendingAssign.menuIndex, menu => ({
          ...menu,
          mode: 'link',
          targetType: 'page',
          target: clean.slug,
        }));
      } else {
        updateMenu(pendingAssign.menuIndex, menu => ({
          ...menu,
          groups: menu.groups.map((group, gi) => gi !== pendingAssign.groupIndex ? group : {
            ...group,
            links: group.links.map((link, li) => li !== pendingAssign.linkIndex ? link : {
              ...link,
              targetType: 'page',
              target: clean.slug,
            }),
          }),
        }));
      }
      setPendingAssign(null);
      setEditingPage(null);
      setTab('menu');
      return;
    }

    setEditingPage(null);
  }

  return (
    <Dialog open={open} onOpenChange={nextOpen => { if (!nextOpen && !busy) onClose(); }}>
      <DialogContent className="grid max-h-[88dvh] w-[calc(100vw-1.5rem)] grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <div className="border-b border-slate-200 px-5 pb-4 pt-5 sm:px-6">
          <DialogTitle>Edit website menu &amp; pages</DialogTitle>
          <DialogDescription className="mt-1">
            Customize top navigation items, choose which section, custom page, or URL opens when clicked, and create custom pages.
          </DialogDescription>
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => { setError(''); setTab('menu'); }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                tab === 'menu' ? 'bg-violet-700 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Menu size={15} aria-hidden="true" /> Navigation menu
            </button>
            <button
              type="button"
              onClick={() => { setError(''); setTab('pages'); }}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-semibold transition ${
                tab === 'pages' ? 'bg-violet-700 text-white' : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <FileText size={15} aria-hidden="true" /> Custom pages ({pageList.length})
            </button>
          </div>
        </div>

        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {tab === 'menu' && activeMenu && (
            <div className="grid gap-5">
              {/* Top-level menu item tabs */}
              <div>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Top menu items ({draftNav.length}/6)</p>
                  {draftNav.length < 6 && (
                    <button
                      type="button"
                      onClick={addMenu}
                      className="inline-flex items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                    >
                      <Plus size={14} aria-hidden="true" /> Add menu item
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {draftNav.map((menu, index) => (
                    <button
                      key={menu.id}
                      type="button"
                      onClick={() => setActiveMenuIndex(index)}
                      className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold uppercase tracking-wide transition ${
                        index === activeMenuIndex
                          ? 'border-violet-700 bg-violet-50 text-violet-900 ring-1 ring-violet-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span
                        className="inline-block size-2.5 rounded-full"
                        style={{ backgroundColor: navPanelColors.find(c => c.value === menu.panel)?.hex ?? '#6a0172' }}
                        aria-hidden="true"
                      />
                      {menu.title || 'Untitled'}
                    </button>
                  ))}
                </div>
              </div>

              {/* Selected menu settings */}
              <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3">
                  <span className="text-sm font-bold text-slate-800">Menu settings</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={activeMenuIndex === 0}
                      onClick={() => moveMenu(activeMenuIndex, -1)}
                      title="Move menu left"
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowLeft size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={activeMenuIndex === draftNav.length - 1}
                      onClick={() => moveMenu(activeMenuIndex, 1)}
                      title="Move menu right"
                      className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                    >
                      <ArrowRight size={14} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      disabled={draftNav.length <= 1}
                      onClick={() => deleteMenu(activeMenuIndex)}
                      title="Remove this menu item"
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                    >
                      <Trash2 size={13} aria-hidden="true" /> Remove
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-semibold text-slate-700">
                    Menu title
                    <input
                      type="text"
                      maxLength={40}
                      value={activeMenu.title}
                      onChange={event => {
                        const value = event.currentTarget.value;
                        updateMenu(activeMenuIndex, menu => ({ ...menu, title: value }));
                      }}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
                    />
                  </label>

                  <div className="grid gap-1 text-xs font-semibold text-slate-700">
                    When clicked
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => updateMenu(activeMenuIndex, menu => ({
                          ...menu,
                          mode: 'dropdown',
                          groups: menu.groups.length > 0 ? menu.groups : [{
                            id: `${menu.id}-g1`,
                            links: [{ id: `${menu.id}-l1`, label: menu.title || 'Link', targetType: 'section', target: '#top' }],
                          }],
                        }))}
                        className={`h-9 rounded-lg border text-xs font-semibold ${
                          activeMenu.mode === 'dropdown'
                            ? 'border-violet-700 bg-violet-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Open dropdown
                      </button>
                      <button
                        type="button"
                        onClick={() => updateMenu(activeMenuIndex, menu => ({
                          ...menu,
                          mode: 'link',
                          targetType: menu.targetType ?? 'section',
                          target: menu.target ?? '#top',
                        }))}
                        className={`h-9 rounded-lg border text-xs font-semibold ${
                          activeMenu.mode === 'link'
                            ? 'border-violet-700 bg-violet-700 text-white'
                            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Go directly to page
                      </button>
                    </div>
                  </div>
                </div>

                {activeMenu.mode === 'link' ? (
                  <div className="grid gap-1.5 rounded-lg border border-slate-200 bg-white p-3">
                    <span className="text-xs font-semibold text-slate-700">Destination when &ldquo;{activeMenu.title || 'menu'}&rdquo; is clicked</span>
                    <DestinationPicker
                      targetType={activeMenu.targetType ?? 'section'}
                      target={activeMenu.target ?? '#top'}
                      pages={pageList}
                      onChange={(nextType, nextTarget) => updateMenu(activeMenuIndex, menu => ({
                        ...menu,
                        targetType: nextType,
                        target: nextTarget,
                      }))}
                      onCreatePage={() => startNewPage({ kind: 'menu', menuIndex: activeMenuIndex })}
                      onEditPage={startEditPage}
                    />
                  </div>
                ) : (
                  <>
                    <div className="grid gap-1.5">
                      <span className="text-xs font-semibold text-slate-700">Dropdown background color</span>
                      <div className="flex flex-wrap gap-2">
                        {navPanelColors.map(color => (
                          <button
                            key={color.value}
                            type="button"
                            onClick={() => updateMenu(activeMenuIndex, menu => ({ ...menu, panel: color.value }))}
                            className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                              activeMenu.panel === color.value
                                ? 'border-violet-700 bg-violet-50 text-violet-900 ring-1 ring-violet-700'
                                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <span className="size-3.5 rounded-full" style={{ backgroundColor: color.hex }} aria-hidden="true" />
                            {color.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Dropdown groups & links */}
                    <div className="grid gap-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold uppercase tracking-wider text-slate-500">Dropdown links</span>
                        {activeMenu.groups.length < 3 && (
                          <button
                            type="button"
                            onClick={() => updateMenu(activeMenuIndex, menu => ({
                              ...menu,
                              groups: [
                                ...menu.groups,
                                {
                                  id: `${menu.id}-g-${Date.now().toString(36)}`,
                                  heading: 'New column',
                                  links: [{ id: `l-${Date.now().toString(36)}`, label: 'New link', targetType: 'section', target: '#top' }],
                                },
                              ],
                            }))}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Plus size={13} aria-hidden="true" /> Add column
                          </button>
                        )}
                      </div>

                      {activeMenu.groups.map((group, groupIndex) => (
                        <div key={group.id} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <input
                              type="text"
                              maxLength={48}
                              value={group.heading ?? ''}
                              placeholder="Optional column heading (leave blank for none)"
                              onChange={event => {
                                const heading = event.currentTarget.value;
                                updateMenu(activeMenuIndex, menu => ({
                                  ...menu,
                                  groups: menu.groups.map((g, gi) => gi !== groupIndex ? g : { ...g, heading }),
                                }));
                              }}
                              className="h-8 min-w-[14rem] flex-1 rounded-lg border border-slate-200 px-2.5 text-xs font-semibold text-slate-700"
                            />
                            {activeMenu.groups.length > 1 && (
                              <button
                                type="button"
                                onClick={() => updateMenu(activeMenuIndex, menu => ({
                                  ...menu,
                                  groups: menu.groups.filter((_, gi) => gi !== groupIndex),
                                }))}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                              >
                                <Trash2 size={12} aria-hidden="true" /> Remove column
                              </button>
                            )}
                          </div>

                          <div className="grid gap-2.5">
                            {group.links.map((link, linkIndex) => (
                              <div key={link.id} className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50/70 p-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    type="text"
                                    maxLength={50}
                                    value={link.label}
                                    placeholder="Link label"
                                    onChange={event => {
                                      const label = event.currentTarget.value;
                                      updateMenu(activeMenuIndex, menu => ({
                                        ...menu,
                                        groups: menu.groups.map((g, gi) => gi !== groupIndex ? g : {
                                          ...g,
                                          links: g.links.map((l, li) => li !== linkIndex ? l : { ...l, label }),
                                        }),
                                      }));
                                    }}
                                    className="h-9 min-w-[10rem] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-medium text-slate-900"
                                  />
                                  <div className="flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={linkIndex === 0}
                                      title="Move link up"
                                      onClick={() => updateMenu(activeMenuIndex, menu => ({
                                        ...menu,
                                        groups: menu.groups.map((g, gi) => {
                                          if (gi !== groupIndex) return g;
                                          const copy = [...g.links];
                                          const [moved] = copy.splice(linkIndex, 1);
                                          copy.splice(linkIndex - 1, 0, moved);
                                          return { ...g, links: copy };
                                        }),
                                      }))}
                                      className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                                    >
                                      <ArrowUp size={13} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={linkIndex === group.links.length - 1}
                                      title="Move link down"
                                      onClick={() => updateMenu(activeMenuIndex, menu => ({
                                        ...menu,
                                        groups: menu.groups.map((g, gi) => {
                                          if (gi !== groupIndex) return g;
                                          const copy = [...g.links];
                                          const [moved] = copy.splice(linkIndex, 1);
                                          copy.splice(linkIndex + 1, 0, moved);
                                          return { ...g, links: copy };
                                        }),
                                      }))}
                                      className="inline-flex size-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                                    >
                                      <ArrowDown size={13} aria-hidden="true" />
                                    </button>
                                    <button
                                      type="button"
                                      disabled={group.links.length <= 1}
                                      title="Remove link"
                                      onClick={() => updateMenu(activeMenuIndex, menu => ({
                                        ...menu,
                                        groups: menu.groups.map((g, gi) => gi !== groupIndex ? g : {
                                          ...g,
                                          links: g.links.filter((_, li) => li !== linkIndex),
                                        }),
                                      }))}
                                      className="inline-flex size-8 items-center justify-center rounded-lg border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                                    >
                                      <Trash2 size={13} aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                                <DestinationPicker
                                  targetType={link.targetType}
                                  target={link.target}
                                  pages={pageList}
                                  onChange={(nextType, nextTarget) => updateMenu(activeMenuIndex, menu => ({
                                    ...menu,
                                    groups: menu.groups.map((g, gi) => gi !== groupIndex ? g : {
                                      ...g,
                                      links: g.links.map((l, li) => li !== linkIndex ? l : {
                                        ...l,
                                        targetType: nextType,
                                        target: nextTarget,
                                      }),
                                    }),
                                  }))}
                                  onCreatePage={() => startNewPage({ kind: 'link', menuIndex: activeMenuIndex, groupIndex, linkIndex })}
                                  onEditPage={startEditPage}
                                />
                              </div>
                            ))}
                          </div>

                          {group.links.length < 8 && (
                            <button
                              type="button"
                              onClick={() => updateMenu(activeMenuIndex, menu => ({
                                ...menu,
                                groups: menu.groups.map((g, gi) => gi !== groupIndex ? g : {
                                  ...g,
                                  links: [
                                    ...g.links,
                                    { id: `l-${Date.now().toString(36)}`, label: 'New link', targetType: 'section', target: '#top' },
                                  ],
                                }),
                              }))}
                              className="inline-flex w-fit items-center gap-1 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                            >
                              <Plus size={13} aria-hidden="true" /> Add link
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {tab === 'pages' && !editingPage && (
            <div className="grid gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm text-slate-600">
                  Create custom pages you can link directly from your top navigation menu.
                </p>
                <button
                  type="button"
                  onClick={() => startNewPage(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-violet-800"
                >
                  <Plus size={14} aria-hidden="true" /> Create new page
                </button>
              </div>

              {pageList.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                  <p className="text-sm font-semibold text-slate-800">No custom pages yet</p>
                  <p className="mt-1 text-xs text-slate-600">
                    Click &ldquo;Create new page&rdquo; to build a custom page (for example: Events, About LifeGen, or FAQs) and link it from the menu.
                  </p>
                </div>
              ) : (
                <div className="grid gap-2.5">
                  {pageList.map(page => (
                    <div key={page.slug} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-block size-3 rounded-full"
                            style={{ backgroundColor: navPanelColors.find(c => c.value === page.heroColor)?.hex ?? '#153c34' }}
                            aria-hidden="true"
                          />
                          <p className="truncate text-sm font-bold text-slate-900">{page.title}</p>
                        </div>
                        <p className="mt-0.5 text-xs text-slate-500">/page/{page.slug}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => { onClose(); navigate(`/page/${page.slug}`); }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink size={13} aria-hidden="true" /> Open
                        </button>
                        <button
                          type="button"
                          onClick={() => startEditPage(page.slug)}
                          className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onDeletePage(page.slug)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                        >
                          <Trash2 size={13} aria-hidden="true" /> Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'pages' && editingPage && (
            <div className="grid gap-4">
              <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
                <p className="text-sm font-bold text-slate-900">
                  {isNewPage ? 'Create custom page' : `Edit page: /page/${editingPage.slug}`}
                </p>
                <button
                  type="button"
                  onClick={() => { setEditingPage(null); setPendingAssign(null); setError(''); }}
                  className="text-xs font-semibold text-slate-600 hover:text-slate-900"
                >
                  Back to pages list
                </button>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                  Page title *
                  <input
                    type="text"
                    maxLength={120}
                    value={editingPage.title}
                    placeholder="e.g. Upcoming Youth Events"
                    onChange={event => {
                      const title = event.currentTarget.value;
                      setEditingPage(prev => prev ? {
                        ...prev,
                        title,
                        slug: isNewPage && !slugTouched ? normalizeSlug(title) : prev.slug,
                      } : prev);
                    }}
                    className="h-9 rounded-lg border border-slate-300 px-3 text-sm font-medium text-slate-900"
                  />
                </label>

                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                  Page web address (slug) *
                  <div className="flex items-center rounded-lg border border-slate-300 bg-slate-50 px-2.5">
                    <span className="text-xs text-slate-500">/page/</span>
                    <input
                      type="text"
                      maxLength={49}
                      disabled={!isNewPage}
                      value={editingPage.slug}
                      placeholder="youth-events"
                      onChange={event => {
                        setSlugTouched(true);
                        const slug = normalizeSlug(event.currentTarget.value);
                        setEditingPage(prev => prev ? { ...prev, slug } : prev);
                      }}
                      className="h-9 w-full bg-transparent px-1 text-sm font-medium text-slate-900 focus:outline-none disabled:text-slate-500"
                    />
                  </div>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                  Eyebrow label
                  <input
                    type="text"
                    maxLength={60}
                    value={editingPage.eyebrow}
                    onChange={event => {
                      const eyebrow = event.currentTarget.value;
                      setEditingPage(prev => prev ? { ...prev, eyebrow } : prev);
                    }}
                    className="h-9 rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                  />
                </label>

                <div className="grid gap-1 text-xs font-semibold text-slate-700">
                  Banner color
                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {navPanelColors.map(color => (
                      <button
                        key={color.value}
                        type="button"
                        title={color.label}
                        onClick={() => setEditingPage(prev => prev ? { ...prev, heroColor: color.value } : prev)}
                        className={`size-7 rounded-full ${
                          editingPage.heroColor === color.value ? 'ring-2 ring-violet-700 ring-offset-2' : ''
                        }`}
                        style={{ backgroundColor: color.hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Short intro / subtitle
                <input
                  type="text"
                  maxLength={320}
                  value={editingPage.subtitle}
                  placeholder="A quick summary shown right below the page title."
                  onChange={event => {
                    const subtitle = event.currentTarget.value;
                    setEditingPage(prev => prev ? { ...prev, subtitle } : prev);
                  }}
                  className="h-9 rounded-lg border border-slate-300 px-3 text-sm text-slate-900"
                />
              </label>

              <label className="grid gap-1 text-xs font-semibold text-slate-700">
                Page content *
                <textarea
                  rows={7}
                  maxLength={12000}
                  value={editingPage.body}
                  placeholder={'Write your page content here.\n\n## Section Heading\nSeparate paragraphs with a blank line.\n- Start a line with "- " for bullet points.'}
                  onChange={event => {
                    const body = event.currentTarget.value;
                    setEditingPage(prev => prev ? { ...prev, body } : prev);
                  }}
                  className="rounded-lg border border-slate-300 p-3 text-sm leading-relaxed text-slate-900"
                />
                <span className="text-[11px] font-normal text-slate-500">
                  Tip: Use blank lines for paragraphs, &ldquo;## Heading&rdquo; for section titles, and &ldquo;- Item&rdquo; for bullet points. You can also add a banner photo directly on the page after saving.
                </span>
              </label>

              <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                  Optional button text (leave blank to hide button)
                  <input
                    type="text"
                    maxLength={60}
                    value={editingPage.ctaLabel}
                    placeholder="e.g. Start your check-in"
                    onChange={event => {
                      const ctaLabel = event.currentTarget.value;
                      setEditingPage(prev => prev ? { ...prev, ctaLabel } : prev);
                    }}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
                {editingPage.ctaLabel.trim() && (
                  <DestinationPicker
                    targetType={editingPage.ctaTargetType}
                    target={editingPage.ctaTarget}
                    pages={pageList.filter(p => p.slug !== editingPage.slug)}
                    onChange={(nextType, nextTarget) => setEditingPage(prev => prev ? {
                      ...prev,
                      ctaTargetType: nextType,
                      ctaTarget: nextTarget,
                    } : prev)}
                    onCreatePage={() => startNewPage(null)}
                    onEditPage={startEditPage}
                  />
                )}
              </div>
            </div>
          )}

          {error && <p role="alert" className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p>}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50/70 px-6 py-4">
          {tab === 'menu' ? (
            <>
              <div>
                {hasCustomNavigation && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleResetNav()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <RotateCcw size={14} aria-hidden="true" /> Restore default menu
                  </button>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button type="button" disabled={busy} onClick={onClose} className="rounded-lg border bg-white px-4 py-2 text-sm">Cancel</button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handlePublishNav()}
                  className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                >
                  {busy ? 'Publishing…' : 'Publish menu'}
                </button>
              </div>
            </>
          ) : editingPage ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => { setEditingPage(null); setPendingAssign(null); setError(''); }}
                className="rounded-lg border bg-white px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleSavePage()}
                className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
              >
                {busy ? 'Saving…' : pendingAssign ? 'Save page & link to menu' : 'Save & publish page'}
              </button>
            </>
          ) : (
            <div className="ml-auto">
              <button type="button" onClick={onClose} className="rounded-lg border bg-white px-4 py-2 text-sm">Close</button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
