import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Pencil } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { leaderToast } from '@/lib/leader-toast';

const api = '/api/leaders?action=';
type Selection = { key: string; text: string; previous: string | null; label: string };
const CopyContext = createContext<{ copy: Record<string, string>; editing: boolean; select: (field: Selection) => void } | null>(null);

export function PublicCopyEditor({ children }: { children: ReactNode }) {
  const [copy, setCopy] = useState<Record<string, string>>({});
  const [editorOnly, setEditorOnly] = useState(false);
  const [canEdit, setCanEdit] = useState(false);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState<Selection | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    const options = { signal: controller.signal, cache: 'no-store' as const };
    Promise.all([
      fetch(api + 'publicCopy', options).then(async response => response.ok ? (await response.json()).copy : null).catch(() => null),
      fetch(api + 'publicCopyEditor', options).then(async response => response.ok ? await response.json() : null).catch(() => null),
    ]).then(([values, authorized]) => {
      if (controller.signal.aborted) return;
      if (values) setCopy(values);
      setCanEdit(Boolean(values && authorized?.canEdit));
      setEditorOnly(Boolean(authorized?.editorOnly));
    });
    return () => controller.abort();
  }, []);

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

  async function signOut() {
    try {
      const response = await fetch(api + 'publicCopyEditorLogout', { method: 'POST' });
      if (!response.ok) throw new Error();
      window.location.reload();
    } catch {
      leaderToast.error('Could not sign out of the website editor.');
    }
  }

  return <CopyContext.Provider value={{ copy, editing, select: field => { setError(''); setSelected(field); } }}>
    {children}
    {canEdit && <div className="fixed bottom-4 left-4 z-40 flex gap-2"><button type="button" aria-pressed={editing} onClick={() => setEditing(value => !value)}
      className="flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-3 text-sm font-semibold text-white shadow-lg hover:bg-violet-800">
      <Pencil size={16} aria-hidden="true" /> {editing ? 'Done editing' : 'Edit website text'}
    </button>{editorOnly && <button type="button" onClick={() => void signOut()}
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
  </CopyContext.Provider>;
}

export const useEditingPublicCopy = () => useContext(CopyContext)?.editing ?? false;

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
