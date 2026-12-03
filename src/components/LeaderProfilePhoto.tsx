import { useRef, useState } from 'react';
import { Camera, X } from 'lucide-react';
import { leaderToast } from '@/lib/leader-toast';

async function preparePhoto(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 8 * 1024 * 1024) {
    throw new Error('Choose a JPG, PNG, or WebP image up to 8 MB.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Could not prepare this photo.');
    const edge = Math.min(bitmap.width, bitmap.height);
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, 256, 256);
    context.drawImage(bitmap, (bitmap.width - edge) / 2, (bitmap.height - edge) / 2, edge, edge, 0, 0, 256, 256);
    return canvas.toDataURL('image/jpeg', 0.82);
  } finally {
    bitmap.close();
  }
}

export default function LeaderProfilePhoto({ api, picture, onChange }: {
  api: string; picture: string | null; onChange: (picture: string | null) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  async function update(file: File | null) {
    if (busy) return;
    setBusy(true);
    try {
      const photo = file ? await preparePhoto(file) : null;
      const response = await fetch(api + '?action=profilePhoto', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ photo }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? 'Could not update your profile photo.');
      onChange(data.picture);
      leaderToast.success(photo ? 'Profile photo updated.' : 'Profile photo removed.');
    } catch (cause) {
      leaderToast.error(cause instanceof Error ? cause.message : 'Could not update your profile photo.');
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-1 border-t border-violet-100 pt-2" aria-busy={busy}>
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (file) void update(file);
    }} />
    <button className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm font-medium hover:bg-violet-50 disabled:opacity-50"
      type="button" disabled={busy} onClick={() => input.current?.click()}>
      <Camera size={16} aria-hidden="true" /> {busy ? 'Saving photo…' : picture ? 'Change profile photo' : 'Upload profile photo'}
    </button>
    {picture && <button className="flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-sm hover:bg-violet-50 disabled:opacity-50"
      type="button" disabled={busy} onClick={() => void update(null)}><X size={16} aria-hidden="true" /> Remove photo</button>}
  </div>;
}
