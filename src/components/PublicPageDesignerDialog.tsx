import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowUp,
  Bold,
  Copy,
  Eye,
  Heading2,
  Image as ImageIcon,
  Italic,
  List,
  ListOrdered,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { CustomPageHomeSection } from '@/components/PublicCustomPageSection';
import { preparePublicImage } from '@/lib/public-image-prepare';
import {
  blockUsesImage,
  blockUsesText,
  createPageBlock,
  homeSectionOptions,
  normalizeSlug,
  pageBlockPhotoKey,
  pageSectionThemes,
  sanitizeCustomPage,
  type CustomPublicPage,
  type NavTargetType,
  type PageBlockAlign,
  type PageBlockImageSize,
  type PageBlockLayout,
  type PageContentBlock,
  type PageSectionTheme,
} from '@/lib/public-site-navigation';

type Props = {
  open: boolean;
  initialPage: CustomPublicPage | null;
  initialSlug?: string | null;
  defaultShowOnHome?: boolean;
  existingPages: Record<string, CustomPublicPage>;
  existingImages: Record<string, string>;
  busy: boolean;
  saveButtonLabel?: string;
  onClose: () => void;
  onSave: (page: CustomPublicPage, stagedImages: Record<string, string | null>) => Promise<boolean>;
};

const layoutChoices: ReadonlyArray<{
  value: PageBlockLayout;
  label: string;
  shortLabel: string;
}> = [
  { value: 'image-left', label: 'Photo left + text', shortLabel: 'Left' },
  { value: 'image-right', label: 'Text + photo right', shortLabel: 'Right' },
  { value: 'image-top', label: 'Photo top + text', shortLabel: 'Top' },
  { value: 'image-bottom', label: 'Text + photo bottom', shortLabel: 'Bottom' },
  { value: 'text-only', label: 'Text only', shortLabel: 'Text' },
  { value: 'image-only', label: 'Photo only', shortLabel: 'Photo' },
];

const imageSizeChoices: ReadonlyArray<{ value: PageBlockImageSize; label: string }> = [
  { value: 'small', label: 'Small' },
  { value: 'medium', label: 'Medium' },
  { value: 'large', label: 'Large' },
];

function LayoutMiniIcon({ layout, active }: { layout: PageBlockLayout; active: boolean }) {
  const imgCls = active ? 'bg-violet-600' : 'bg-slate-400';
  const txtCls = active ? 'bg-violet-300' : 'bg-slate-300';

  if (layout === 'image-left') {
    return (
      <span aria-hidden="true" className="grid h-4 w-6 grid-cols-2 gap-0.5 rounded-[2px] border border-current/25 p-0.5">
        <span className={`rounded-[1px] ${imgCls}`} />
        <span className="flex flex-col justify-center gap-0.5">
          <span className={`h-0.5 w-full rounded ${txtCls}`} />
          <span className={`h-0.5 w-4/5 rounded ${txtCls}`} />
        </span>
      </span>
    );
  }
  if (layout === 'image-right') {
    return (
      <span aria-hidden="true" className="grid h-4 w-6 grid-cols-2 gap-0.5 rounded-[2px] border border-current/25 p-0.5">
        <span className="flex flex-col justify-center gap-0.5">
          <span className={`h-0.5 w-full rounded ${txtCls}`} />
          <span className={`h-0.5 w-4/5 rounded ${txtCls}`} />
        </span>
        <span className={`rounded-[1px] ${imgCls}`} />
      </span>
    );
  }
  if (layout === 'image-top') {
    return (
      <span aria-hidden="true" className="flex h-4 w-6 flex-col gap-0.5 rounded-[2px] border border-current/25 p-0.5">
        <span className={`h-1.5 w-full rounded-[1px] ${imgCls}`} />
        <span className={`h-0.5 w-full rounded ${txtCls}`} />
      </span>
    );
  }
  if (layout === 'image-bottom') {
    return (
      <span aria-hidden="true" className="flex h-4 w-6 flex-col gap-0.5 rounded-[2px] border border-current/25 p-0.5">
        <span className={`h-0.5 w-full rounded ${txtCls}`} />
        <span className={`h-1.5 w-full rounded-[1px] ${imgCls}`} />
      </span>
    );
  }
  if (layout === 'image-only') {
    return (
      <span aria-hidden="true" className="grid h-4 w-6 place-items-center rounded-[2px] border border-current/25 p-0.5">
        <span className={`size-full rounded-[1px] ${imgCls}`} />
      </span>
    );
  }
  return (
    <span aria-hidden="true" className="flex h-4 w-6 flex-col justify-center gap-0.5 rounded-[2px] border border-current/25 p-0.5">
      <span className={`h-0.5 w-full rounded ${txtCls}`} />
      <span className={`h-0.5 w-full rounded ${txtCls}`} />
      <span className={`h-0.5 w-3/4 rounded ${txtCls}`} />
    </span>
  );
}

function makeFreshPage(initialSlug: string | null | undefined, showOnHome: boolean, nextOrder: number): CustomPublicPage {
  const cleanSlug = initialSlug ? normalizeSlug(initialSlug) : '';
  const titleFromSlug = cleanSlug
    ? cleanSlug.replace(/-/g, ' ').replace(/\b\w/g, char => char.toUpperCase())
    : '';
  return {
    slug: cleanSlug,
    eyebrow: 'LifeGen Youth Welfare',
    title: titleFromSlug,
    subtitle: '',
    body: '',
    blocks: [createPageBlock('image-left')],
    showOnHome,
    homeOrder: nextOrder,
    sectionTheme: 'white',
    ctaLabel: '',
    ctaTargetType: 'section',
    ctaTarget: '#check-in',
    heroColor: 'bg-[#153c34]',
  };
}

function themeToHeroColor(theme: PageSectionTheme): string {
  switch (theme) {
    case 'purple': return 'bg-[#6a0172]';
    case 'teal': return 'bg-[#14566c]';
    case 'terracotta': return 'bg-[#a83e20]';
    case 'navy': return 'bg-[#101b21]';
    default: return 'bg-[#153c34]';
  }
}

export function PublicPageDesignerDialog({
  open,
  initialPage,
  initialSlug,
  defaultShowOnHome = true,
  existingPages,
  existingImages,
  busy,
  saveButtonLabel,
  onClose,
  onSave,
}: Props) {
  const [draft, setDraft] = useState<CustomPublicPage>(() => makeFreshPage(initialSlug, defaultShowOnHome, 1));
  const [isNew, setIsNew] = useState(true);
  const [slugTouched, setSlugTouched] = useState(false);
  const [mobilePane, setMobilePane] = useState<'edit' | 'preview'>('edit');
  // Map of block.id -> data URL (new upload) or null (explicitly removed)
  const [blockDraftPhotos, setBlockDraftPhotos] = useState<Record<string, string | null>>({});
  const [preparingBlockId, setPreparingBlockId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const textareaRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const fileInputs = useRef<Record<string, HTMLInputElement | null>>({});

  const otherPages = useMemo(
    () => Object.values(existingPages).filter(p => p.slug !== draft.slug).sort((a, b) => a.title.localeCompare(b.title)),
    [existingPages, draft.slug],
  );

  useEffect(() => {
    if (!open) return;
    setError('');
    setMobilePane('edit');
    setBlockDraftPhotos({});
    setPreparingBlockId(null);

    if (initialPage) {
      const blocks: PageContentBlock[] = initialPage.blocks.length > 0
        ? initialPage.blocks.map(block => ({ ...block }))
        : initialPage.body.trim()
          ? [{
              id: 'b1',
              layout: 'text-only',
              heading: '',
              text: initialPage.body,
              textAlign: 'left',
              imageSize: 'medium',
            }]
          : [createPageBlock('image-left')];
      setDraft({ ...initialPage, blocks });
      setIsNew(false);
      setSlugTouched(true);
    } else {
      const maxOrder = Object.values(existingPages).reduce((max, item) => Math.max(max, item.homeOrder), 0);
      setDraft(makeFreshPage(initialSlug, defaultShowOnHome, maxOrder + 1));
      setIsNew(true);
      setSlugTouched(Boolean(initialSlug));
    }
  }, [open, initialPage, initialSlug, defaultShowOnHome, existingPages]);

  const previewSlug = draft.slug || 'preview-page';

  // Combine saved images + unsaved local uploads so live preview updates immediately
  const previewImageMap = useMemo(() => {
    const merged: Record<string, string> = { ...existingImages };
    for (const block of draft.blocks) {
      const targetKey = pageBlockPhotoKey(previewSlug, block.id);
      const localChange = blockDraftPhotos[block.id];
      if (localChange === null) {
        delete merged[targetKey];
        if (block.imageKey) delete merged[block.imageKey];
      } else if (typeof localChange === 'string') {
        merged[targetKey] = localChange;
      } else if (block.imageKey && existingImages[block.imageKey]) {
        merged[targetKey] = existingImages[block.imageKey];
      }
    }
    return merged;
  }, [existingImages, draft.blocks, blockDraftPhotos, previewSlug]);

  const previewPage: CustomPublicPage = useMemo(() => ({
    ...draft,
    slug: previewSlug,
    blocks: draft.blocks.map(block => {
      const key = pageBlockPhotoKey(previewSlug, block.id);
      const hasPhoto = Boolean(previewImageMap[key]);
      return {
        ...block,
        imageKey: hasPhoto ? key : undefined,
      };
    }),
  }), [draft, previewSlug, previewImageMap]);

  function updateBlock(blockId: string, updater: (block: PageContentBlock) => PageContentBlock) {
    setDraft(prev => ({
      ...prev,
      blocks: prev.blocks.map(block => (block.id === blockId ? updater(block) : block)),
    }));
  }

  function addBlock(layout: PageBlockLayout) {
    if (draft.blocks.length >= 16) {
      setError('You can add up to 16 content blocks on one page.');
      return;
    }
    setError('');
    setDraft(prev => ({
      ...prev,
      blocks: [...prev.blocks, createPageBlock(layout)],
    }));
  }

  function moveBlock(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= draft.blocks.length) return;
    setDraft(prev => {
      const copy = [...prev.blocks];
      const [moved] = copy.splice(index, 1);
      copy.splice(target, 0, moved);
      return { ...prev, blocks: copy };
    });
  }

  function duplicateBlock(index: number) {
    if (draft.blocks.length >= 16) return;
    const source = draft.blocks[index];
    const clone: PageContentBlock = {
      ...source,
      id: createPageBlock(source.layout).id,
      imageKey: undefined,
    };
    const existingPhoto = getBlockPhotoSrc(source);
    if (existingPhoto) {
      setBlockDraftPhotos(prev => ({ ...prev, [clone.id]: existingPhoto }));
    }
    setDraft(prev => {
      const copy = [...prev.blocks];
      copy.splice(index + 1, 0, clone);
      return { ...prev, blocks: copy };
    });
  }

  function removeBlock(blockId: string) {
    setDraft(prev => ({
      ...prev,
      blocks: prev.blocks.filter(block => block.id !== blockId),
    }));
    setBlockDraftPhotos(prev => ({ ...prev, [blockId]: null }));
  }

  function getBlockPhotoSrc(block: PageContentBlock): string | null {
    if (block.id in blockDraftPhotos) return blockDraftPhotos[block.id];
    if (block.imageKey && existingImages[block.imageKey]) return existingImages[block.imageKey];
    return null;
  }

  async function handleChooseBlockPhoto(blockId: string, file: File) {
    if (preparingBlockId || busy) return;
    setError('');
    setPreparingBlockId(blockId);
    try {
      const encoded = await preparePublicImage(file, 1400, false);
      setBlockDraftPhotos(prev => ({ ...prev, [blockId]: encoded }));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not prepare this photo.');
    } finally {
      setPreparingBlockId(null);
    }
  }

  function applyTextFormat(
    blockId: string,
    kind: 'bold' | 'italic' | 'heading' | 'bullet' | 'numbered',
  ) {
    const block = draft.blocks.find(item => item.id === blockId);
    if (!block) return;
    const textarea = textareaRefs.current[blockId];
    const start = textarea?.selectionStart ?? block.text.length;
    const end = textarea?.selectionEnd ?? block.text.length;
    const before = block.text.slice(0, start);
    const selected = block.text.slice(start, end);
    const after = block.text.slice(end);

    let insertion = '';
    if (kind === 'bold') {
      insertion = `**${selected || 'bold text'}**`;
    } else if (kind === 'italic') {
      insertion = `*${selected || 'italic text'}*`;
    } else if (kind === 'heading') {
      const prefix = before && !before.endsWith('\n') ? '\n\n' : '';
      insertion = `${prefix}## ${selected || 'Section title'}\n`;
    } else if (kind === 'bullet') {
      const lines = (selected || 'List item').split('\n').map(line => (line.startsWith('- ') ? line : `- ${line}`));
      const prefix = before && !before.endsWith('\n') ? '\n' : '';
      insertion = `${prefix}${lines.join('\n')}`;
    } else {
      const lines = (selected || 'First item').split('\n').map((line, i) => `${i + 1}. ${line.replace(/^\d+\.\s+/, '')}`);
      const prefix = before && !before.endsWith('\n') ? '\n' : '';
      insertion = `${prefix}${lines.join('\n')}`;
    }

    const nextText = `${before}${insertion}${after}`;
    updateBlock(blockId, item => ({ ...item, text: nextText }));
    window.requestAnimationFrame(() => {
      if (!textarea) return;
      textarea.focus();
      const cursor = before.length + insertion.length;
      textarea.setSelectionRange(cursor, cursor);
    });
  }

  async function handleSubmit() {
    if (busy || preparingBlockId) return;
    setError('');

    const finalSlug = normalizeSlug(draft.slug || draft.title);
    if (!finalSlug) {
      setError('Enter a page title first so we can generate a page address.');
      return;
    }

    const stagedImages: Record<string, string | null> = {};
    const finalBlocks: PageContentBlock[] = draft.blocks.map(block => {
      const key = pageBlockPhotoKey(finalSlug, block.id);
      const localChange = blockDraftPhotos[block.id];
      if (localChange === null) {
        if (block.imageKey) stagedImages[block.imageKey] = null;
        stagedImages[key] = null;
        return { ...block, imageKey: undefined };
      }
      if (typeof localChange === 'string') {
        stagedImages[key] = localChange;
        return { ...block, imageKey: key };
      }
      if (block.imageKey && existingImages[block.imageKey]) {
        if (block.imageKey !== key) {
          stagedImages[key] = existingImages[block.imageKey];
          return { ...block, imageKey: key };
        }
        return block;
      }
      return { ...block, imageKey: undefined };
    });

    // Also clean up removed blocks that previously had saved images
    if (initialPage) {
      const survivingIds = new Set(finalBlocks.map(b => b.id));
      for (const oldBlock of initialPage.blocks) {
        if (!survivingIds.has(oldBlock.id) && oldBlock.imageKey) {
          stagedImages[oldBlock.imageKey] = null;
        }
      }
    }

    const candidate: CustomPublicPage = {
      ...draft,
      slug: finalSlug,
      blocks: finalBlocks,
      body: finalBlocks.map(b => [b.heading, b.text].filter(Boolean).join('\n')).filter(Boolean).join('\n\n'),
      heroColor: themeToHeroColor(draft.sectionTheme),
    };

    const clean = sanitizeCustomPage(candidate);
    if (!clean) {
      setError('Enter a page title and add at least one text or photo block before saving.');
      return;
    }

    const ok = await onSave(clean, stagedImages);
    if (ok) onClose();
  }

  return (
    <Dialog open={open} onOpenChange={nextOpen => { if (!nextOpen && !busy && !preparingBlockId) onClose(); }}>
      <DialogContent className="grid max-h-[92dvh] w-[calc(100vw-1rem)] max-w-6xl grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden p-0">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div>
            <DialogTitle className="text-lg font-bold text-slate-900">
              {isNew ? 'Design new public page' : `Design page: ${draft.title || draft.slug}`}
            </DialogTitle>
            <DialogDescription className="mt-0.5 text-xs sm:text-sm">
              Place photos on the left, right, top, or bottom of your text — just like a document editor.
            </DialogDescription>
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 p-1 lg:hidden">
            <button
              type="button"
              onClick={() => setMobilePane('edit')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                mobilePane === 'edit' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Pencil size={13} aria-hidden="true" /> Editor
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('preview')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                mobilePane === 'preview' ? 'bg-white text-violet-800 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Eye size={13} aria-hidden="true" /> Live preview
            </button>
          </div>
        </div>

        {/* Main Split Workspace */}
        <div className="grid min-h-0 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
          {/* Left: Editor controls */}
          <div className={`min-h-0 overflow-y-auto overscroll-contain border-r border-slate-200 bg-slate-50/60 p-4 sm:p-5 ${mobilePane === 'preview' ? 'hidden lg:block' : 'block'}`}>
            <div className="grid gap-5">
              {/* Page basics */}
              <div className="grid gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Page details &amp; placement</p>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-900">
                    <input
                      type="checkbox"
                      checked={draft.showOnHome}
                      onChange={event => {
                        const checked = event.currentTarget.checked;
                        setDraft(prev => ({ ...prev, showOnHome: checked }));
                      }}
                      className="size-4 accent-violet-700"
                    />
                    Show on homepage (above &ldquo;At LifeGen…&rdquo;)
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-semibold text-slate-700">
                    Page title *
                    <input
                      type="text"
                      maxLength={120}
                      value={draft.title}
                      placeholder="e.g. Youth Camp 2026"
                      onChange={event => {
                        const title = event.currentTarget.value;
                        setDraft(prev => ({
                          ...prev,
                          title,
                          slug: isNew && !slugTouched ? normalizeSlug(title) : prev.slug,
                        }));
                      }}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900"
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-semibold text-slate-700">
                    Page web address (slug) *
                    <div className="flex items-center rounded-lg border border-slate-300 bg-slate-50 px-2.5">
                      <span className="text-xs text-slate-500">/page/</span>
                      <input
                        type="text"
                        maxLength={49}
                        disabled={!isNew}
                        value={draft.slug}
                        placeholder="youth-camp-2026"
                        onChange={event => {
                          setSlugTouched(true);
                          const slug = normalizeSlug(event.currentTarget.value);
                          setDraft(prev => ({ ...prev, slug }));
                        }}
                        className="h-9 w-full bg-transparent px-1 text-sm font-medium text-slate-900 focus:outline-none disabled:text-slate-500"
                      />
                    </div>
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="grid gap-1 text-xs font-semibold text-slate-700">
                    Small label above title (eyebrow)
                    <input
                      type="text"
                      maxLength={60}
                      value={draft.eyebrow}
                      placeholder="LifeGen Youth Welfare"
                      onChange={event => {
                        const eyebrow = event.currentTarget.value;
                        setDraft(prev => ({ ...prev, eyebrow }));
                      }}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    />
                  </label>

                  <label className="grid gap-1 text-xs font-semibold text-slate-700">
                    Short intro / subtitle
                    <input
                      type="text"
                      maxLength={320}
                      value={draft.subtitle}
                      placeholder="Short summary below the page title"
                      onChange={event => {
                        const subtitle = event.currentTarget.value;
                        setDraft(prev => ({ ...prev, subtitle }));
                      }}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    />
                  </label>
                </div>

                <div className="grid gap-1.5">
                  <span className="text-xs font-semibold text-slate-700">Page background color</span>
                  <div className="flex flex-wrap gap-1.5">
                    {pageSectionThemes.map(theme => (
                      <button
                        key={theme.value}
                        type="button"
                        onClick={() => setDraft(prev => ({ ...prev, sectionTheme: theme.value }))}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                          draft.sectionTheme === theme.value
                            ? 'border-violet-700 bg-violet-50 text-violet-900 ring-1 ring-violet-700'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <span
                          className="size-3.5 rounded-full border border-slate-300"
                          style={{ backgroundColor: theme.hex }}
                          aria-hidden="true"
                        />
                        {theme.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Word-style content blocks */}
              <div className="grid gap-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Page content blocks ({draft.blocks.length}/16)
                  </p>
                  <span className="text-[11px] text-slate-500">Choose photo placement &amp; format text like Word</span>
                </div>

                {draft.blocks.map((block, index) => {
                  const photoSrc = getBlockPhotoSrc(block);
                  const usesImg = blockUsesImage(block.layout);
                  const usesTxt = blockUsesText(block.layout);

                  return (
                    <div key={block.id} className="grid gap-3.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                      {/* Block top bar */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <span className="text-xs font-bold text-slate-700">Block {index + 1}</span>
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={index === 0}
                            onClick={() => moveBlock(index, -1)}
                            title="Move block up"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          >
                            <ArrowUp size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={index === draft.blocks.length - 1}
                            onClick={() => moveBlock(index, 1)}
                            title="Move block down"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          >
                            <ArrowDown size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={draft.blocks.length >= 16}
                            onClick={() => duplicateBlock(index)}
                            title="Duplicate block"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                          >
                            <Copy size={13} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            disabled={draft.blocks.length <= 1}
                            onClick={() => removeBlock(block.id)}
                            title="Delete block"
                            className="inline-flex size-7 items-center justify-center rounded-md border border-rose-200 bg-white text-rose-700 hover:bg-rose-50 disabled:opacity-40"
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </div>
                      </div>

                      {/* Image position switcher */}
                      <div className="grid gap-1.5">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Layout (where photo sits)</span>
                        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                          {layoutChoices.map(choice => {
                            const active = block.layout === choice.value;
                            return (
                              <button
                                key={choice.value}
                                type="button"
                                title={choice.label}
                                onClick={() => updateBlock(block.id, item => ({ ...item, layout: choice.value }))}
                                className={`flex flex-col items-center gap-1 rounded-lg border px-2 py-1.5 text-[11px] font-semibold transition ${
                                  active
                                    ? 'border-violet-700 bg-violet-50 text-violet-900 ring-1 ring-violet-700'
                                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <LayoutMiniIcon layout={choice.value} active={active} />
                                {choice.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Photo upload controls */}
                      {usesImg && (
                        <div className="grid gap-2.5 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                          <div className="flex flex-wrap items-center gap-3">
                            {photoSrc ? (
                              <img
                                src={photoSrc}
                                alt={block.imageAlt || 'Uploaded preview'}
                                className="h-16 w-24 shrink-0 rounded-lg border border-slate-200 object-cover"
                              />
                            ) : (
                              <div className="grid h-16 w-24 shrink-0 place-items-center rounded-lg border border-dashed border-slate-300 bg-white text-slate-400">
                                <ImageIcon size={20} aria-hidden="true" />
                              </div>
                            )}
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <input
                                  ref={node => { fileInputs.current[block.id] = node; }}
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  className="hidden"
                                  onChange={event => {
                                    const file = event.currentTarget.files?.[0];
                                    event.currentTarget.value = '';
                                    if (file) void handleChooseBlockPhoto(block.id, file);
                                  }}
                                />
                                <button
                                  type="button"
                                  disabled={busy || Boolean(preparingBlockId)}
                                  onClick={() => fileInputs.current[block.id]?.click()}
                                  className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-3 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50"
                                >
                                  <Upload size={13} aria-hidden="true" />
                                  {preparingBlockId === block.id ? 'Preparing…' : photoSrc ? 'Change photo' : 'Add photo'}
                                </button>
                                {photoSrc && (
                                  <button
                                    type="button"
                                    onClick={() => setBlockDraftPhotos(prev => ({ ...prev, [block.id]: null }))}
                                    className="rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                  >
                                    Remove photo
                                  </button>
                                )}
                              </div>

                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-[11px] font-semibold text-slate-500">Photo size:</span>
                                {imageSizeChoices.map(size => (
                                  <button
                                    key={size.value}
                                    type="button"
                                    onClick={() => updateBlock(block.id, item => ({ ...item, imageSize: size.value }))}
                                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                      block.imageSize === size.value
                                        ? 'border-violet-700 bg-violet-700 text-white'
                                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-100'
                                    }`}
                                  >
                                    {size.label}
                                  </button>
                                ))}
                              </div>
                            </div>
                          </div>

                          <input
                            type="text"
                            maxLength={220}
                            value={block.imageCaption ?? ''}
                            placeholder="Optional photo caption (shown under the photo)"
                            onChange={event => {
                              const imageCaption = event.currentTarget.value;
                              updateBlock(block.id, item => ({ ...item, imageCaption }));
                            }}
                            className="h-8 rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-800"
                          />
                        </div>
                      )}

                      {/* Word-style text editor */}
                      {usesTxt && (
                        <div className="grid gap-2">
                          <input
                            type="text"
                            maxLength={140}
                            value={block.heading}
                            placeholder="Optional block heading (e.g. What to expect)"
                            onChange={event => {
                              const heading = event.currentTarget.value;
                              updateBlock(block.id, item => ({ ...item, heading }));
                            }}
                            className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                          />

                          {/* Word-like formatting toolbar */}
                          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-t-lg border border-b-0 border-slate-300 bg-slate-100/90 px-2 py-1.5">
                            <div className="flex flex-wrap items-center gap-1">
                              <button
                                type="button"
                                title="Bold (**text**)"
                                onClick={() => applyTextFormat(block.id, 'bold')}
                                className="inline-flex size-7 items-center justify-center rounded border border-transparent text-slate-700 hover:border-slate-300 hover:bg-white"
                              >
                                <Bold size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Italic (*text*)"
                                onClick={() => applyTextFormat(block.id, 'italic')}
                                className="inline-flex size-7 items-center justify-center rounded border border-transparent text-slate-700 hover:border-slate-300 hover:bg-white"
                              >
                                <Italic size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Subheading (## Title)"
                                onClick={() => applyTextFormat(block.id, 'heading')}
                                className="inline-flex size-7 items-center justify-center rounded border border-transparent text-slate-700 hover:border-slate-300 hover:bg-white"
                              >
                                <Heading2 size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Bullet list"
                                onClick={() => applyTextFormat(block.id, 'bullet')}
                                className="inline-flex size-7 items-center justify-center rounded border border-transparent text-slate-700 hover:border-slate-300 hover:bg-white"
                              >
                                <List size={14} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                title="Numbered list"
                                onClick={() => applyTextFormat(block.id, 'numbered')}
                                className="inline-flex size-7 items-center justify-center rounded border border-transparent text-slate-700 hover:border-slate-300 hover:bg-white"
                              >
                                <ListOrdered size={14} aria-hidden="true" />
                              </button>
                            </div>

                            <div className="flex items-center gap-1 border-l border-slate-300 pl-2">
                              {([
                                { align: 'left', icon: AlignLeft, label: 'Align left' },
                                { align: 'center', icon: AlignCenter, label: 'Align center' },
                                { align: 'right', icon: AlignRight, label: 'Align right' },
                              ] as const).map(({ align, icon: Icon, label }) => (
                                <button
                                  key={align}
                                  type="button"
                                  title={label}
                                  onClick={() => updateBlock(block.id, item => ({ ...item, textAlign: align as PageBlockAlign }))}
                                  className={`inline-flex size-7 items-center justify-center rounded ${
                                    block.textAlign === align
                                      ? 'bg-violet-700 text-white'
                                      : 'text-slate-700 hover:bg-white'
                                  }`}
                                >
                                  <Icon size={14} aria-hidden="true" />
                                </button>
                              ))}
                            </div>
                          </div>

                          <textarea
                            ref={node => { textareaRefs.current[block.id] = node; }}
                            rows={5}
                            maxLength={6000}
                            value={block.text}
                            placeholder="Write your text here. Highlight text and click B, I, or list buttons above to format."
                            onChange={event => {
                              const text = event.currentTarget.value;
                              updateBlock(block.id, item => ({ ...item, text }));
                            }}
                            className="-mt-2 rounded-b-lg border border-slate-300 bg-white p-3 text-sm leading-relaxed text-slate-900 focus:outline-none focus:ring-2 focus:ring-violet-600/30"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}

                {/* Quick-insert new block bar */}
                {draft.blocks.length < 16 && (
                  <div className="rounded-xl border border-dashed border-violet-300 bg-violet-50/60 p-3.5">
                    <p className="mb-2 text-xs font-bold text-violet-900">Add another block</p>
                    <div className="flex flex-wrap gap-1.5">
                      {layoutChoices.map(choice => (
                        <button
                          key={choice.value}
                          type="button"
                          onClick={() => addBlock(choice.value)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-violet-900 hover:bg-violet-100"
                        >
                          <Plus size={12} aria-hidden="true" />
                          {choice.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Optional CTA button */}
              <div className="grid gap-2.5 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <label className="grid gap-1 text-xs font-semibold text-slate-700">
                  Optional button at bottom of page (leave blank to hide)
                  <input
                    type="text"
                    maxLength={60}
                    value={draft.ctaLabel}
                    placeholder="e.g. Register now or Start your check-in"
                    onChange={event => {
                      const ctaLabel = event.currentTarget.value;
                      setDraft(prev => ({ ...prev, ctaLabel }));
                    }}
                    className="h-9 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
                {draft.ctaLabel.trim() && (
                  <div className="grid gap-2 sm:grid-cols-[10rem_1fr]">
                    <select
                      aria-label="Button destination type"
                      value={draft.ctaTargetType}
                      onChange={event => {
                        const nextType = event.currentTarget.value as NavTargetType;
                        const nextTarget = nextType === 'section'
                          ? '#check-in'
                          : nextType === 'page'
                            ? (otherPages[0]?.slug ?? '')
                            : 'https://';
                        setDraft(prev => ({ ...prev, ctaTargetType: nextType, ctaTarget: nextTarget }));
                      }}
                      className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-medium text-slate-800"
                    >
                      <option value="section">Home section</option>
                      <option value="page">Custom page</option>
                      <option value="url">Web link / path</option>
                    </select>
                    {draft.ctaTargetType === 'section' && (
                      <select
                        aria-label="Home section target"
                        value={homeSectionOptions.some(o => o.value === draft.ctaTarget) ? draft.ctaTarget : '#check-in'}
                        onChange={event => setDraft(prev => ({ ...prev, ctaTarget: event.currentTarget.value }))}
                        className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                      >
                        {homeSectionOptions.map(opt => (
                          <option key={opt.value} value={opt.value}>{opt.label} ({opt.value})</option>
                        ))}
                      </select>
                    )}
                    {draft.ctaTargetType === 'page' && (
                      <select
                        aria-label="Custom page target"
                        value={otherPages.some(p => p.slug === draft.ctaTarget) ? draft.ctaTarget : (otherPages[0]?.slug ?? '')}
                        onChange={event => setDraft(prev => ({ ...prev, ctaTarget: event.currentTarget.value }))}
                        className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                      >
                        {otherPages.length === 0 ? (
                          <option value="">No other pages yet</option>
                        ) : (
                          otherPages.map(page => (
                            <option key={page.slug} value={page.slug}>{page.title} (/page/{page.slug})</option>
                          ))
                        )}
                      </select>
                    )}
                    {draft.ctaTargetType === 'url' && (
                      <input
                        type="text"
                        aria-label="Button URL"
                        value={draft.ctaTarget}
                        onChange={event => setDraft(prev => ({ ...prev, ctaTarget: event.currentTarget.value }))}
                        placeholder="https://example.com or /check-in"
                        className="h-9 rounded-lg border border-slate-300 bg-white px-2.5 text-xs text-slate-800"
                      />
                    )}
                  </div>
                )}
              </div>

              {error && (
                <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                  {error}
                </p>
              )}
            </div>
          </div>

          {/* Right: Live WYSIWYG Preview */}
          <div className={`min-h-0 overflow-y-auto overscroll-contain bg-slate-200/70 p-4 sm:p-5 ${mobilePane === 'edit' ? 'hidden lg:block' : 'block'}`}>
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600">
                <Eye size={14} aria-hidden="true" /> Live page preview
              </span>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 shadow-sm">
                {draft.showOnHome ? 'Shown on homepage & /page/' + previewSlug : 'Standalone /page/' + previewSlug}
              </span>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-300 bg-white shadow-md">
              <CustomPageHomeSection
                page={previewPage}
                imageMap={previewImageMap}
                preview
              />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
          <p className="text-xs text-slate-500">
            {draft.showOnHome
              ? 'Will appear on the homepage right above “At LifeGen, young people have someone to turn to…”.'
              : 'Accessible at /page/' + previewSlug + ' and can be linked from the top menu.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={busy || Boolean(preparingBlockId)}
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={busy || Boolean(preparingBlockId)}
              onClick={() => void handleSubmit()}
              className="rounded-lg bg-violet-700 px-5 py-2 text-sm font-semibold text-white shadow-sm hover:bg-violet-800 disabled:opacity-50"
            >
              {busy ? 'Publishing…' : (saveButtonLabel ?? (isNew ? 'Publish new page' : 'Save page changes'))}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
