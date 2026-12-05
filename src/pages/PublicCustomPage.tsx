import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Camera, Pencil, Plus } from 'lucide-react';
import { usePublicImage, usePublicPages } from '@/components/PublicCopyEditor';
import { getPanelHex, resolveNavHref } from '@/lib/public-site-navigation';

type BodyBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'list'; items: string[] }
  | { kind: 'paragraph'; text: string };

function parseBodyBlocks(body: string): BodyBlock[] {
  const blocks: BodyBlock[] = [];
  const sections = body.split(/\r?\n\s*\r?\n/).map(part => part.trim()).filter(Boolean);
  for (const section of sections) {
    const lines = section.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    if (lines.length === 1 && lines[0].startsWith('## ')) {
      blocks.push({ kind: 'heading', text: lines[0].slice(3).trim() });
      continue;
    }
    let idx = 0;
    while (idx < lines.length) {
      if (lines[idx].startsWith('## ')) {
        blocks.push({ kind: 'heading', text: lines[idx].slice(3).trim() });
        idx += 1;
      } else if (lines[idx].startsWith('- ')) {
        const items: string[] = [];
        while (idx < lines.length && lines[idx].startsWith('- ')) {
          items.push(lines[idx].slice(2).trim());
          idx += 1;
        }
        blocks.push({ kind: 'list', items });
      } else {
        const para: string[] = [];
        while (idx < lines.length && !lines[idx].startsWith('## ') && !lines[idx].startsWith('- ')) {
          para.push(lines[idx]);
          idx += 1;
        }
        blocks.push({ kind: 'paragraph', text: para.join(' ') });
      }
    }
  }
  return blocks;
}

export default function PublicCustomPage() {
  const { slug = '' } = useParams();
  const cleanSlug = slug.trim().toLowerCase();
  const { pages, loaded, editing, openPageEditor } = usePublicPages();
  const page = pages[cleanSlug];
  const banner = usePublicImage(`page.${cleanSlug}.photo`, '', `${page?.title ?? cleanSlug} banner photo`, { maxEdge: 1600 });

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [cleanSlug]);

  if (!loaded && !page) {
    return (
      <main id="main-content" className="flex-1 bg-[#fdfcf7] px-5 py-20 text-center text-[#143d35]">
        <p className="text-sm font-medium text-slate-600">Loading page…</p>
      </main>
    );
  }

  if (!page) {
    return (
      <main id="main-content" className="flex-1 bg-[#fdfcf7] px-5 py-20 text-[#143d35]">
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#d9e4da] bg-white p-8 text-center shadow-sm">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#6a0172]">LifeGen Youth Welfare</p>
          <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#101b21]">Page not found</h1>
          <p className="mt-3 text-base text-slate-600">
            This page hasn&apos;t been published yet or may have been moved.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link to="/#top" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#153c34] px-5 py-2.5 text-sm font-bold text-white hover:bg-[#1d5146]">
              <ArrowLeft size={16} aria-hidden="true" /> Back to home
            </Link>
            {editing && cleanSlug && (
              <button
                type="button"
                onClick={() => openPageEditor(cleanSlug)}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-violet-700 px-5 py-2.5 text-sm font-bold text-white hover:bg-violet-800"
              >
                <Plus size={16} aria-hidden="true" /> Create &ldquo;/page/{cleanSlug}&rdquo;
              </button>
            )}
          </div>
        </div>
      </main>
    );
  }

  const blocks = parseBodyBlocks(page.body);
  const cta = page.ctaLabel ? resolveNavHref(page.ctaTargetType, page.ctaTarget) : null;

  return (
    <main id="main-content" className="flex-1 bg-[#fdfcf7] text-[#143d35]">
      <section
        style={{ backgroundColor: getPanelHex(page.heroColor) }}
        className="relative isolate overflow-hidden text-white"
      >
        {banner.src && (
          <>
            <img src={banner.src} alt="" className="pointer-events-none absolute inset-0 -z-20 size-full object-cover" />
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,22,18,.78),rgba(9,26,21,.56)_60%,rgba(9,26,21,.35))]" />
          </>
        )}
        <div className="mx-auto max-w-5xl px-5 py-14 sm:px-9 md:py-20 lg:px-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Link to="/#top" className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.14em] text-[#f7e4af] hover:underline">
              <ArrowLeft size={14} aria-hidden="true" /> Back to home
            </Link>
            {editing && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={banner.edit}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/30 bg-[#101b21]/80 px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#101b21]"
                >
                  <Camera size={14} aria-hidden="true" /> {banner.src ? 'Change banner photo' : 'Add banner photo'}
                </button>
                <button
                  type="button"
                  onClick={() => openPageEditor(page.slug)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-violet-600"
                >
                  <Pencil size={14} aria-hidden="true" /> Edit page
                </button>
              </div>
            )}
          </div>
          <p className="mt-6 text-sm font-bold uppercase tracking-[0.16em] text-[#f7e4af]">{page.eyebrow}</p>
          <div aria-hidden="true" className="my-4 h-1 w-16 rounded-full bg-[#efd38b]" />
          <h1 className="max-w-3xl text-3xl font-bold leading-tight tracking-tight sm:text-5xl">{page.title}</h1>
          {page.subtitle && (
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-white/90 sm:text-xl">{page.subtitle}</p>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-4xl px-5 py-12 sm:px-9 md:py-16 lg:px-12">
        <div className="space-y-6 rounded-2xl border border-[#d9e4da] bg-white p-6 shadow-sm sm:p-10">
          {blocks.map((block, index) => {
            if (block.kind === 'heading') {
              return (
                <h2 key={index} className="border-l-4 border-[#fbbb02] pl-4 pt-2 text-2xl font-bold tracking-tight text-[#101b21]">
                  {block.text}
                </h2>
              );
            }
            if (block.kind === 'list') {
              return (
                <ul key={index} className="list-disc space-y-2 pl-6 text-base leading-relaxed text-slate-700 sm:text-lg">
                  {block.items.map((item, itemIdx) => <li key={itemIdx}>{item}</li>)}
                </ul>
              );
            }
            return (
              <p key={index} className="text-base leading-relaxed text-slate-700 sm:text-lg">
                {block.text}
              </p>
            );
          })}

          {cta && page.ctaLabel && (
            <div className="pt-4">
              {cta.external ? (
                <a
                  href={cta.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#fbbb02] px-6 py-3 text-sm font-bold text-[#131e21] hover:bg-[#ffd358]"
                >
                  {page.ctaLabel} <ArrowRight size={17} aria-hidden="true" />
                </a>
              ) : (
                <Link
                  to={cta.href}
                  className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#fbbb02] px-6 py-3 text-sm font-bold text-[#131e21] hover:bg-[#ffd358]"
                >
                  {page.ctaLabel} <ArrowRight size={17} aria-hidden="true" />
                </Link>
              )}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
