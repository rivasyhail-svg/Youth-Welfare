import { createContext, useContext, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Camera, FilePlus2, Pencil, RotateCcw, Upload } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { PublicNavigationEditorDialog } from '@/components/PublicNavigationEditorDialog';
import { PublicPageDesignerDialog } from '@/components/PublicPageDesignerDialog';
import { leaderToast } from '@/lib/leader-toast';
import { preparePublicImage } from '@/lib/public-image-prepare';
import {
  defaultNavigation,
  sanitizeNavigation,
  sanitizePagesMap,
  type CustomPublicPage,
  type NavMenuItem,
} from '@/lib/public-site-navigation';

const api = '/api/leaders?action=';

type Selection = { key: string; text: string; previous: string | null; label: string };
type ImageSelection = {
  key: string;
  currentSrc: string;
  hasCustom: boolean;
  label: string;
  maxEdge: number;
  preserveAlpha: boolean;
};

type NavModalState = {
  open: boolean;
  tab: 'menu' | 'pages';
  menuId: string | null;
  pageSlug: string | null;
};

type PageDesignerState = {
  open: boolean;
  slug: string | null;
  defaultShowOnHome: boolean;
};

type EditorContextValue = {
  copy: Record<string, string>;
  images: Record<string, string>;
  navigation: NavMenuItem[];
  hasCustomNavigation: boolean;
  pages: Record<string, CustomPublicPage>;
  loaded: boolean;
  editing: boolean;
  select: (field: Selection) => void;
  selectImage: (field: ImageSelection) => void;
  openNavigationEditor: (menuId?: string | null) => void;
  openPageEditor: (slug?: string | null, options?: { defaultShowOnHome?: boolean }) => void;
  deletePage: (slug: string) => Promise<boolean>;
  reorderHomePages: (order: string[]) => Promise<boolean>;
};

const CopyContext = createContext<EditorContextValue | null>(null);

export function PublicCopyEditor({ children, enabled = true }: { children: ReactNode; enabled?: boolean }) {
  const [copy, setCopy] = useState<Record<string, string>>({});
  const [images, setImages] = useState<Record<string, string>>({});
  const [customNavigation, setCustomNavigation] = useState<NavMenuItem[] | null>(null);
  const [pages, setPages] = useState<Record<string, CustomPublicPage>>({});
  const [loaded, setLoaded] = useState(false);
  const [editorOnly, setEditorOnly] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [selectedImage, setSelectedImage] = useState<ImageSelection | null>(null);
  const [navModal, setNavModal] = useState<NavModalState>({ open: false, tab: 'menu', menuId: null, pageSlug: null });
  const [pageDesigner, setPageDesigner] = useState<PageDesignerState>({ open: false, slug: null, defaultShowOnHome: true });
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  const [pendingFileName, setPendingFileName] = useState('');
  const [preparingPhoto, setPreparingPhoto] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const photoInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!enabled) {
      setEditing(false);
      return;
    }
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: 'no-store' as const, credentials: 'same-origin' as const };
    Promise.all([
      fetch(api + 'publicCopy', options).then(async response => response.ok ? await response.json() : null).catch(() => null),
      fetch(api + 'publicCopyEditor', options).then(async response => response.ok ? await response.json() : null).catch(() => null),
    ]).then(([values, authorized]) => {
      if (controller.signal.aborted) return;
      if (values?.copy) setCopy(values.copy);
      if (values?.images) setImages(values.images);
      const parsedNav = sanitizeNavigation(values?.navigation);
      setCustomNavigation(parsedNav);
      setPages(sanitizePagesMap(values?.pages));
      setCanEdit(Boolean(authorized?.canEdit));
      setEditorOnly(Boolean(authorized?.editorOnly));
      setLoaded(true);
    });
    return () => controller.abort();
  }, [enabled]);

  async function publish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected || busy) return;
    const value = new FormData(event.currentTarget).get('value');
    setBusy(true);
    setError('');
    try {
      const response = await fetch(api + 'publicCopyEditor', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: selected.key, previous: selected.previous, value }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setCopy(current => ({ ...current, [result.entry.key]: result.entry.value }));
      setSelected(null);
      leaderToast.success('Website text published.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not publish this edit.');
    } finally {
      setBusy(false);
    }
  }

  async function handleChoosePhoto(file: File) {
    if (!selectedImage || preparingPhoto || busy) return;
    setError('');
    setPreparingPhoto(true);
    try {
      const encoded = await preparePublicImage(file, selectedImage.maxEdge, selectedImage.preserveAlpha);
      setPendingPhoto(encoded);
      setPendingFileName(file.name);
    } catch (cause) {
      setPendingPhoto(null);
      setPendingFileName('');
      setError(cause instanceof Error ? cause.message : 'Could not prepare this photo.');
    } finally {
      setPreparingPhoto(false);
    }
  }

  async function saveImage(value: string | null) {
    if (!selectedImage || busy || preparingPhoto) return;
    setBusy(true);
    setError('');
    try {
      const response = await fetch(api + 'publicImageEditor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: selectedImage.key, value }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not update this photo.');
      setImages(current => {
        const next = { ...current };
        if (result.entry.value) next[result.entry.key] = result.entry.value;
        else delete next[result.entry.key];
        return next;
      });
      setSelectedImage(null);
      setPendingPhoto(null);
      setPendingFileName('');
      leaderToast.success(value ? 'Website photo published.' : 'Original website photo restored.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this photo.');
    } finally {
      setBusy(false);
    }
  }

  async function saveNavigation(navigation: NavMenuItem[] | null): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      const response = await fetch(api + 'publicNavigationEditor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ navigation }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not update the navigation menu.');
      setCustomNavigation(sanitizeNavigation(result.navigation));
      leaderToast.success(navigation ? 'Website menu published.' : 'Default website menu restored.');
      return true;
    } catch (cause) {
      leaderToast.error(cause instanceof Error ? cause.message : 'Could not update the navigation menu.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function savePage(
    page: CustomPublicPage,
    stagedImages: Record<string, string | null> = {},
  ): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      const imageEntries = Object.entries(stagedImages);
      for (const [key, value] of imageEntries) {
        const imgResponse = await fetch(api + 'publicImageEditor', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value }),
        });
        const imgResult = await imgResponse.json();
        if (!imgResponse.ok) throw new Error(imgResult.error ?? 'Could not save one of the page photos.');
        setImages(current => {
          const next = { ...current };
          if (imgResult.entry?.value) next[imgResult.entry.key] = imgResult.entry.value;
          else delete next[key];
          return next;
        });
      }

      const response = await fetch(api + 'publicPageEditor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'save', page }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not save this page.');
      setPages(sanitizePagesMap(result.pages));
      leaderToast.success('Custom page published.');
      return true;
    } catch (cause) {
      leaderToast.error(cause instanceof Error ? cause.message : 'Could not save this page.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function deletePage(slug: string): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      const response = await fetch(api + 'publicPageEditor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'delete', slug }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not delete this page.');
      setPages(sanitizePagesMap(result.pages));
      setImages(current => {
        const next = { ...current };
        const prefix = `page.${slug}.`;
        for (const key of Object.keys(next)) {
          if (key.startsWith(prefix)) delete next[key];
        }
        return next;
      });
      leaderToast.success('Custom page deleted.');
      return true;
    } catch (cause) {
      leaderToast.error(cause instanceof Error ? cause.message : 'Could not delete this page.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function reorderHomePages(order: string[]): Promise<boolean> {
    if (busy) return false;
    setBusy(true);
    try {
      const response = await fetch(api + 'publicPageEditor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ op: 'reorder', order }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? 'Could not reorder pages.');
      setPages(sanitizePagesMap(result.pages));
      leaderToast.success('Page order updated.');
      return true;
    } catch (cause) {
      leaderToast.error(cause instanceof Error ? cause.message : 'Could not reorder pages.');
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    try {
      const response = await fetch(api + 'publicCopyEditorLogout', { method: 'POST' });
      if (!response.ok) throw new Error();
      window.location.reload();
    } catch {
      leaderToast.error('Could not sign out of the website editor.');
    }
  }

  function closeImageDialog() {
    if (busy || preparingPhoto) return;
    setSelectedImage(null);
    setPendingPhoto(null);
    setPendingFileName('');
    setError('');
  }

  const navigation = customNavigation ?? defaultNavigation;

  return <CopyContext.Provider value={{
    copy,
    images,
    navigation,
    hasCustomNavigation: Boolean(customNavigation),
    pages,
    loaded,
    editing: enabled && editing,
    select: field => { setError(''); setSelected(field); },
    selectImage: field => {
      setError('');
      setPendingPhoto(null);
      setPendingFileName('');
      setSelectedImage(field);
    },
    openNavigationEditor: (menuId = null) => setNavModal({ open: true, tab: 'menu', menuId, pageSlug: null }),
    openPageEditor: (pageSlug = null, options) => setPageDesigner({
      open: true,
      slug: pageSlug ?? null,
      defaultShowOnHome: options?.defaultShowOnHome ?? true,
    }),
    deletePage,
    reorderHomePages,
  }}>
    {children}
    {enabled && canEdit && <div className="fixed bottom-4 left-4 z-40 flex flex-wrap gap-2"><button type="button" aria-pressed={editing} onClick={() => setEditing(value => !value)}
      className="flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-violet-800">
      <Pencil size={16} aria-hidden="true" /> {editing ? 'Done editing' : 'Edit website'}
    </button>{editing && <button type="button"
      onClick={() => setPageDesigner({ open: true, slug: null, defaultShowOnHome: true })}
      className="flex items-center gap-2 rounded-lg border border-violet-200 bg-white px-4 py-3 text-sm font-semibold text-violet-900 shadow-lg hover:bg-violet-50">
      <FilePlus2 size={16} aria-hidden="true" /> Add page
    </button>}{editorOnly && <button type="button" onClick={() => void signOut()}
      className="rounded-lg border border-violet-100 bg-white px-3 text-sm font-semibold text-violet-800 shadow-lg">Sign out</button>}</div>}

    <Dialog open={Boolean(selected)} onOpenChange={open => { if (!open && !busy) setSelected(null); }}>
      <DialogContent>
        <DialogTitle>Edit {selected?.label}</DialogTitle>
        <DialogDescription>Publishing updates this text on the public website immediately.</DialogDescription>
        <form className="grid gap-3" onSubmit={publish}>
          <label className="grid gap-1 text-sm">Text
            <textarea key={selected?.key} name="value" required maxLength={1200} rows={5}
              defaultValue={selected?.text} className="rounded-lg border border-slate-300 p-3" />
          </label>
          {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border px-4 py-2 text-sm" disabled={busy} onClick={() => setSelected(null)}>Cancel</button>
            <button type="submit" className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white" disabled={busy}>{busy ? 'Publishing…' : 'Publish'}</button>
          </div>
        </form>
      </DialogContent>
    </Dialog>

    <Dialog open={Boolean(selectedImage)} onOpenChange={open => { if (!open) closeImageDialog(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogTitle>Edit {selectedImage?.label}</DialogTitle>
        <DialogDescription>Choose a JPG, PNG, or WebP photo (up to 10 MB). Publishing updates this image on the public website immediately.</DialogDescription>
        {selectedImage && <div className="grid gap-4">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100/80 p-2">
            {pendingPhoto || selectedImage.currentSrc ? (
              <img src={pendingPhoto ?? selectedImage.currentSrc} alt={selectedImage.label}
                className="mx-auto max-h-64 w-full rounded-lg object-contain" />
            ) : (
              <div className="grid h-40 place-items-center text-xs text-slate-500">No photo selected yet</div>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={photoInput} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
              onChange={event => {
                const file = event.currentTarget.files?.[0];
                event.currentTarget.value = '';
                if (file) void handleChoosePhoto(file);
              }} />
            <button type="button" disabled={busy || preparingPhoto}
              onClick={() => photoInput.current?.click()}
              className="inline-flex items-center gap-2 rounded-lg border border-violet-200 bg-violet-50 px-3.5 py-2 text-sm font-semibold text-violet-800 hover:bg-violet-100 disabled:opacity-50">
              <Upload size={16} aria-hidden="true" /> {preparingPhoto ? 'Preparing photo…' : pendingPhoto ? 'Choose another photo' : 'Choose photo'}
            </button>
            {pendingFileName && <span className="min-w-0 truncate text-xs text-slate-600">{pendingFileName}</span>}
          </div>
          {error && <p role="alert" className="text-sm text-rose-800">{error}</p>}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <div>
              {selectedImage.hasCustom && <button type="button" disabled={busy || preparingPhoto}
                onClick={() => void saveImage(null)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
                <RotateCcw size={15} aria-hidden="true" /> Restore original
              </button>}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" className="rounded-lg border px-4 py-2 text-sm" disabled={busy || preparingPhoto} onClick={closeImageDialog}>Cancel</button>
              <button type="button" disabled={!pendingPhoto || busy || preparingPhoto}
                onClick={() => pendingPhoto && void saveImage(pendingPhoto)}
                className="rounded-lg bg-violet-700 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50">
                {busy ? 'Publishing…' : 'Publish photo'}
              </button>
            </div>
          </div>
        </div>}
      </DialogContent>
    </Dialog>

    <PublicNavigationEditorDialog
      open={navModal.open}
      initialTab={navModal.tab}
      initialMenuId={navModal.menuId}
      initialPageSlug={navModal.pageSlug}
      navigation={navigation}
      hasCustomNavigation={Boolean(customNavigation)}
      pages={pages}
      images={images}
      busy={busy}
      onClose={() => setNavModal(prev => ({ ...prev, open: false }))}
      onSaveNavigation={saveNavigation}
      onSavePage={savePage}
      onDeletePage={deletePage}
    />

    <PublicPageDesignerDialog
      open={pageDesigner.open}
      initialPage={pageDesigner.slug ? (pages[pageDesigner.slug] ?? null) : null}
      initialSlug={pageDesigner.slug}
      defaultShowOnHome={pageDesigner.defaultShowOnHome}
      existingPages={pages}
      existingImages={images}
      busy={busy}
      onClose={() => setPageDesigner(prev => ({ ...prev, open: false }))}
      onSave={savePage}
    />
  </CopyContext.Provider>;
}

export const useEditingPublicCopy = () => useContext(CopyContext)?.editing ?? false;

export const usePublicImageMap = () => useContext(CopyContext)?.images ?? {};

export function usePublicNavigation() {
  const editor = useContext(CopyContext);
  return {
    navigation: editor?.navigation ?? defaultNavigation,
    editing: editor?.editing ?? false,
    openEditor: (menuId?: string | null) => editor?.openNavigationEditor(menuId ?? null),
    openPages: (slug?: string | null) => editor?.openPageEditor(slug ?? null),
  };
}

export function usePublicPages() {
  const editor = useContext(CopyContext);
  return {
    pages: editor?.pages ?? {},
    images: editor?.images ?? {},
    loaded: editor?.loaded ?? false,
    editing: editor?.editing ?? false,
    openPageEditor: (slug?: string | null, options?: { defaultShowOnHome?: boolean }) =>
      editor?.openPageEditor(slug ?? null, options),
    deletePage: (slug: string) => editor ? editor.deletePage(slug) : Promise.resolve(false),
    reorderHomePages: (order: string[]) => editor ? editor.reorderHomePages(order) : Promise.resolve(false),
  };
}

export function usePublicImage(field: string, fallback: string, label: string, options?: { maxEdge?: number; preserveAlpha?: boolean }) {
  const editor = useContext(CopyContext);
  const custom = editor?.images[field];
  const src = custom ?? fallback;
  return {
    src,
    isCustom: Boolean(custom),
    editing: Boolean(editor?.editing),
    edit: () => editor?.selectImage({
      key: field,
      currentSrc: src,
      hasCustom: Boolean(custom),
      label,
      maxEdge: options?.maxEdge ?? 1400,
      preserveAlpha: options?.preserveAlpha ?? false,
    }),
  };
}

export function PublicText({ field, fallback, label, children, wrap }: {
  field: string; fallback: string; label: string; children?: ReactNode; wrap?: (text: ReactNode) => ReactNode;
}) {
  const editor = useContext(CopyContext);
  const previous = editor?.copy[field] ?? null;
  const content = previous ?? children ?? fallback;
  return <>{wrap ? wrap(content) : content}{editor?.editing && (
    <button type="button" onClick={() => editor.select({ key: field, text: previous ?? fallback, previous, label })}
      aria-label={`Edit ${label}`} title={`Edit ${label}`}
      className="ml-2 inline-flex size-7 items-center justify-center rounded-md bg-violet-700 align-middle text-white hover:bg-violet-800">
      <Pencil size={14} aria-hidden="true" />
    </button>
  )}</>;
}

export function PublicImage({
  field,
  fallback,
  alt,
  label,
  className,
  wrapperClassName,
  maxEdge = 1200,
  preserveAlpha = false,
  width,
  height,
  loading,
  decoding = 'async',
}: {
  field: string;
  fallback: string;
  alt: string;
  label: string;
  className?: string;
  wrapperClassName?: string;
  maxEdge?: number;
  preserveAlpha?: boolean;
  width?: number;
  height?: number;
  loading?: 'lazy' | 'eager';
  decoding?: 'async' | 'sync' | 'auto';
}) {
  const editor = useContext(CopyContext);
  const custom = editor?.images[field];
  const src = custom ?? fallback;
  const img = <img src={src} alt={alt} width={width} height={height} loading={loading} decoding={decoding} className={className} />;
  if (!editor?.editing) return img;
  return (
    <div className={`relative ${wrapperClassName ?? ''}`}>
      {img}
      <button
        type="button"
        onClick={() => editor.selectImage({
          key: field,
          currentSrc: src,
          hasCustom: Boolean(custom),
          label,
          maxEdge,
          preserveAlpha,
        })}
        aria-label={`Edit ${label}`}
        title={`Edit ${label}`}
        className="absolute right-2 top-2 z-20 inline-flex items-center gap-1.5 rounded-lg border border-white/80 bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white shadow-lg hover:bg-violet-800"
      >
        <Camera size={14} aria-hidden="true" /> Change photo
      </button>
    </div>
  );
}
