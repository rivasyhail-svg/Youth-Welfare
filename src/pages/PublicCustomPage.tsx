import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Camera, Pencil, Plus } from 'lucide-react';
import { usePublicImage, usePublicPages } from '@/components/PublicCopyEditor';
import { PageBlocksRenderer, PageCtaButton } from '@/components/PublicCustomPageSection';
import { getPageSectionTheme, getPanelHex } from '@/lib/public-site-navigation';

export default function PublicCustomPage() {
  const { slug = '' } = useParams();
  const cleanSlug = slug.trim().toLowerCase();
  const { pages, images, loaded, editing, openPageEditor } = usePublicPages();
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

  const theme = getPageSectionTheme(page.sectionTheme);
  const contentTheme = theme.dark ? 'white' : page.sectionTheme;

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
                  <Pencil size={14} aria-hidden="true" /> Edit page design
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

      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-9 md:py-16 lg:px-12">
        <div className="rounded-2xl border border-[#d9e4da] bg-white p-6 shadow-sm sm:p-10">
          <PageBlocksRenderer
            blocks={page.blocks}
            legacyBody={page.body}
            imageMap={images}
            themeName={contentTheme}
          />

          {page.ctaLabel.trim() && (
            <div className="mt-8 pt-2">
              <PageCtaButton page={page} />
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
