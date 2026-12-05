import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, ArrowUp, ExternalLink, Image as ImageIcon, Pencil, Plus, Trash2 } from 'lucide-react';
import {
  blockUsesImage,
  blockUsesText,
  getHomeCustomPages,
  getPageSectionTheme,
  resolveNavHref,
  type CustomPublicPage,
  type PageBlockAlign,
  type PageBlockImageSize,
  type PageContentBlock,
} from '@/lib/public-site-navigation';

type ParsedBlock =
  | { kind: 'heading'; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'paragraph'; text: string };

function renderInlineFormatting(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  const tokenRegex = /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={key++} className="font-bold">{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={key++} className="italic">{token.slice(1, -1)}</em>);
    } else {
      parts.push(token);
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    parts.push(text.slice(lastIndex));
  }
  return parts;
}

function parseRichText(input: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const sections = input.split(/\r?\n\s*\r?\n/).map(part => part.trim()).filter(Boolean);
  for (const section of sections) {
    const lines = section.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    let idx = 0;
    while (idx < lines.length) {
      if (lines[idx].startsWith('## ')) {
        blocks.push({ kind: 'heading', text: lines[idx].slice(3).trim() });
        idx += 1;
      } else if (/^[-•]\s+/.test(lines[idx])) {
        const items: string[] = [];
        while (idx < lines.length && /^[-•]\s+/.test(lines[idx])) {
          items.push(lines[idx].replace(/^[-•]\s+/, '').trim());
          idx += 1;
        }
        blocks.push({ kind: 'ul', items });
      } else if (/^\d+\.\s+/.test(lines[idx])) {
        const items: string[] = [];
        while (idx < lines.length && /^\d+\.\s+/.test(lines[idx])) {
          items.push(lines[idx].replace(/^\d+\.\s+/, '').trim());
          idx += 1;
        }
        blocks.push({ kind: 'ol', items });
      } else {
        const para: string[] = [];
        while (
          idx < lines.length &&
          !lines[idx].startsWith('## ') &&
          !/^[-•]\s+/.test(lines[idx]) &&
          !/^\d+\.\s+/.test(lines[idx])
        ) {
          para.push(lines[idx]);
          idx += 1;
        }
        blocks.push({ kind: 'paragraph', text: para.join(' ') });
      }
    }
  }
  return blocks;
}

function alignClass(align: PageBlockAlign): string {
  if (align === 'center') return 'text-center';
  if (align === 'right') return 'text-right';
  return 'text-left';
}

function sideGridClass(layout: 'image-left' | 'image-right', size: PageBlockImageSize): string {
  if (layout === 'image-left') {
    if (size === 'small') return 'md:grid-cols-[0.7fr_1.3fr]';
    if (size === 'large') return 'md:grid-cols-[1.35fr_0.65fr]';
    return 'md:grid-cols-2';
  }
  if (size === 'small') return 'md:grid-cols-[1.3fr_0.7fr]';
  if (size === 'large') return 'md:grid-cols-[0.65fr_1.35fr]';
  return 'md:grid-cols-2';
}

function stackedImageWidthClass(size: PageBlockImageSize): string {
  if (size === 'small') return 'max-w-md';
  if (size === 'medium') return 'max-w-2xl';
  return 'max-w-none';
}

export function RichTextContent({
  text,
  align = 'left',
  headingClass,
  bodyClass,
  accentBorderClass = 'border-[#fbbb02]',
  compact = false,
}: {
  text: string;
  align?: PageBlockAlign;
  headingClass: string;
  bodyClass: string;
  accentBorderClass?: string;
  compact?: boolean;
}) {
  const parsed = parseRichText(text);
  if (parsed.length === 0) return null;
  const textAlignment = alignClass(align);

  return (
    <div className={`space-y-3.5 ${textAlignment}`}>
      {parsed.map((item, idx) => {
        if (item.kind === 'heading') {
          return (
            <h4
              key={idx}
              className={`${align === 'left' ? `border-l-4 ${accentBorderClass} pl-3.5` : ''} pt-1 ${compact ? 'text-lg' : 'text-xl sm:text-2xl'} font-bold tracking-tight ${headingClass}`}
            >
              {renderInlineFormatting(item.text)}
            </h4>
          );
        }
        if (item.kind === 'ul') {
          return (
            <ul
              key={idx}
              className={`list-disc space-y-1.5 pl-6 text-left ${compact ? 'text-sm' : 'text-base sm:text-lg'} leading-relaxed ${bodyClass} ${align === 'center' ? 'mx-auto w-fit' : ''}`}
            >
              {item.items.map((entry, entryIdx) => (
                <li key={entryIdx}>{renderInlineFormatting(entry)}</li>
              ))}
            </ul>
          );
        }
        if (item.kind === 'ol') {
          return (
            <ol
              key={idx}
              className={`list-decimal space-y-1.5 pl-6 text-left ${compact ? 'text-sm' : 'text-base sm:text-lg'} leading-relaxed ${bodyClass} ${align === 'center' ? 'mx-auto w-fit' : ''}`}
            >
              {item.items.map((entry, entryIdx) => (
                <li key={entryIdx}>{renderInlineFormatting(entry)}</li>
              ))}
            </ol>
          );
        }
        return (
          <p key={idx} className={`${compact ? 'text-sm' : 'text-base sm:text-lg'} leading-relaxed ${bodyClass}`}>
            {renderInlineFormatting(item.text)}
          </p>
        );
      })}
    </div>
  );
}

export function PageBlocksRenderer({
  blocks,
  legacyBody,
  imageMap,
  themeName = 'white',
  compact = false,
  showEmptyImagePlaceholder = false,
}: {
  blocks: PageContentBlock[];
  legacyBody?: string;
  imageMap: Record<string, string>;
  themeName?: CustomPublicPage['sectionTheme'];
  compact?: boolean;
  showEmptyImagePlaceholder?: boolean;
}) {
  const theme = getPageSectionTheme(themeName);

  if (blocks.length === 0 && legacyBody?.trim()) {
    return (
      <RichTextContent
        text={legacyBody}
        headingClass={theme.headingClass}
        bodyClass={theme.bodyClass}
        compact={compact}
      />
    );
  }

  return (
    <div className={compact ? 'space-y-6' : 'space-y-10 sm:space-y-12'}>
      {blocks.map(block => {
        const hasImage = blockUsesImage(block.layout);
        const hasText = blockUsesText(block.layout);
        const imageSrc = block.imageKey ? imageMap[block.imageKey] : undefined;

        const imageNode = hasImage ? (
          imageSrc ? (
            <figure className={`w-full ${block.layout === 'image-top' || block.layout === 'image-bottom' || block.layout === 'image-only' ? `mx-auto ${stackedImageWidthClass(block.imageSize)}` : ''}`}>
              <img
                src={imageSrc}
                alt={block.imageAlt || block.heading || 'Page illustration'}
                loading="lazy"
                className="w-full rounded-xl object-cover shadow-md"
              />
              {block.imageCaption && (
                <figcaption className={`mt-2 text-center text-xs ${theme.captionClass}`}>
                  {block.imageCaption}
                </figcaption>
              )}
            </figure>
          ) : showEmptyImagePlaceholder ? (
            <div className={`grid min-h-40 w-full place-items-center rounded-xl border-2 border-dashed ${theme.dark ? 'border-white/30 bg-white/5 text-white/70' : 'border-slate-300 bg-slate-100/70 text-slate-500'} p-6 text-center`}>
              <div className="flex flex-col items-center gap-1.5">
                <ImageIcon size={24} aria-hidden="true" />
                <span className="text-xs font-medium">Photo will appear here</span>
              </div>
            </div>
          ) : null
        ) : null;

        const textNode = hasText && (block.heading || block.text) ? (
          <div className={`space-y-3 ${alignClass(block.textAlign)}`}>
            {block.heading && (
              <h3 className={`${compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-3xl'} font-bold leading-snug tracking-tight ${theme.headingClass}`}>
                {block.heading}
              </h3>
            )}
            {block.text && (
              <RichTextContent
                text={block.text}
                align={block.textAlign}
                headingClass={theme.headingClass}
                bodyClass={theme.bodyClass}
                compact={compact}
              />
            )}
          </div>
        ) : null;

        if (block.layout === 'image-left' || block.layout === 'image-right') {
          if (!imageNode && !textNode) return null;
          if (!imageNode) return <div key={block.id}>{textNode}</div>;
          if (!textNode) return <div key={block.id}>{imageNode}</div>;
          return (
            <div
              key={block.id}
              className={`grid items-center ${compact ? 'gap-5' : 'gap-6 lg:gap-12'} ${sideGridClass(block.layout, block.imageSize)}`}
            >
              <div className={block.layout === 'image-right' ? 'md:order-2' : undefined}>{imageNode}</div>
              <div className={block.layout === 'image-right' ? 'md:order-1' : undefined}>{textNode}</div>
            </div>
          );
        }

        if (block.layout === 'image-top') {
          return (
            <div key={block.id} className="space-y-5">
              {imageNode}
              {textNode}
            </div>
          );
        }

        if (block.layout === 'image-bottom') {
          return (
            <div key={block.id} className="space-y-5">
              {textNode}
              {imageNode}
            </div>
          );
        }

        if (block.layout === 'image-only') {
          return imageNode ? <div key={block.id}>{imageNode}</div> : null;
        }

        return textNode ? <div key={block.id}>{textNode}</div> : null;
      })}
    </div>
  );
}

export function PageCtaButton({
  page,
  disabled = false,
}: {
  page: Pick<CustomPublicPage, 'ctaLabel' | 'ctaTargetType' | 'ctaTarget'>;
  disabled?: boolean;
}) {
  if (!page.ctaLabel.trim()) return null;
  const cta = resolveNavHref(page.ctaTargetType, page.ctaTarget);
  const cls = 'inline-flex min-h-11 items-center gap-2 rounded-full bg-[#fbbb02] px-6 py-3 text-sm font-bold text-[#131e21] hover:bg-[#ffd358]';

  if (disabled) {
    return (
      <span className={cls}>
        {page.ctaLabel} <ArrowRight size={17} aria-hidden="true" />
      </span>
    );
  }

  if (cta.external) {
    return (
      <a href={cta.href} target="_blank" rel="noopener noreferrer" className={cls}>
        {page.ctaLabel} <ArrowRight size={17} aria-hidden="true" />
      </a>
    );
  }

  return (
    <Link to={cta.href} className={cls}>
      {page.ctaLabel} <ArrowRight size={17} aria-hidden="true" />
    </Link>
  );
}

export function CustomPageHomeSection({
  page,
  imageMap,
  editing = false,
  canMoveUp = false,
  canMoveDown = false,
  onEdit,
  onMoveUp,
  onMoveDown,
  onDelete,
  preview = false,
}: {
  page: CustomPublicPage;
  imageMap: Record<string, string>;
  editing?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onEdit?: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  onDelete?: () => void;
  preview?: boolean;
}) {
  const theme = getPageSectionTheme(page.sectionTheme);
  const bannerSrc = imageMap[`page.${page.slug}.photo`];

  return (
    <section
      id={preview ? undefined : `page-${page.slug}`}
      aria-labelledby={preview ? undefined : `page-heading-${page.slug}`}
      className={`relative scroll-mt-24 border-t ${theme.dark ? 'border-white/10' : 'border-[#dce5dc]'} ${theme.sectionClass}`}
    >
      <div className={`mx-auto max-w-7xl ${preview ? 'px-5 py-8' : 'px-5 py-14 sm:px-9 lg:px-12 lg:py-20'}`}>
        {editing && !preview && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-violet-300/60 bg-violet-950/90 px-3.5 py-2.5 text-xs font-semibold text-white shadow-md">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded bg-violet-600 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider">Added page</span>
              <span className="text-white/90">/page/{page.slug}</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!canMoveUp}
                onClick={onMoveUp}
                title="Move section up"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 disabled:opacity-40"
              >
                <ArrowUp size={14} aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={!canMoveDown}
                onClick={onMoveDown}
                title="Move section down"
                className="inline-flex size-8 items-center justify-center rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 disabled:opacity-40"
              >
                <ArrowDown size={14} aria-hidden="true" />
              </button>
              <Link
                to={`/page/${page.slug}`}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1.5 hover:bg-white/20"
              >
                <ExternalLink size={13} aria-hidden="true" /> Open page
              </Link>
              <button
                type="button"
                onClick={onEdit}
                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 hover:bg-violet-500"
              >
                <Pencil size={13} aria-hidden="true" /> Edit design
              </button>
              <button
                type="button"
                onClick={onDelete}
                className="inline-flex items-center gap-1 rounded-lg border border-rose-300/40 bg-rose-600/80 px-2.5 py-1.5 hover:bg-rose-600"
              >
                <Trash2 size={13} aria-hidden="true" /> Delete
              </button>
            </div>
          </div>
        )}

        <div className="max-w-3xl">
          {page.eyebrow && (
            <p className={`text-xs font-bold uppercase tracking-[0.16em] sm:text-sm ${theme.eyebrowClass}`}>
              {page.eyebrow}
            </p>
          )}
          <div aria-hidden="true" className={`my-3.5 h-1 w-16 rounded-full ${theme.accentClass}`} />
          <h2
            id={preview ? undefined : `page-heading-${page.slug}`}
            className={`${preview ? 'text-2xl sm:text-3xl' : 'text-3xl sm:text-4xl lg:text-5xl'} font-bold leading-tight tracking-tight ${theme.headingClass}`}
          >
            {page.title || 'Untitled page'}
          </h2>
          {page.subtitle && (
            <p className={`mt-3 ${preview ? 'text-base' : 'text-lg sm:text-xl'} leading-relaxed ${theme.bodyClass}`}>
              {page.subtitle}
            </p>
          )}
        </div>

        {bannerSrc && (
          <div className="mt-7 overflow-hidden rounded-2xl shadow-md">
            <img src={bannerSrc} alt={page.title} loading="lazy" className="max-h-[26rem] w-full object-cover" />
          </div>
        )}

        <div className={preview ? 'mt-7' : 'mt-10 lg:mt-12'}>
          <PageBlocksRenderer
            blocks={page.blocks}
            legacyBody={page.body}
            imageMap={imageMap}
            themeName={page.sectionTheme}
            compact={preview}
            showEmptyImagePlaceholder={preview}
          />
        </div>

        {page.ctaLabel.trim() && (
          <div className="mt-8">
            <PageCtaButton page={page} disabled={preview} />
          </div>
        )}
      </div>
    </section>
  );
}

export function HomeCustomPagesBand({
  pages,
  imageMap,
  editing,
  onAddPage,
  onEditPage,
  onMovePage,
  onDeletePage,
}: {
  pages: Record<string, CustomPublicPage>;
  imageMap: Record<string, string>;
  editing: boolean;
  onAddPage: () => void;
  onEditPage: (slug: string) => void;
  onMovePage: (slug: string, delta: -1 | 1) => void;
  onDeletePage: (slug: string) => void;
}) {
  const homePages = getHomeCustomPages(pages);

  if (homePages.length === 0 && !editing) return null;

  return (
    <>
      {homePages.map((page, index) => (
        <CustomPageHomeSection
          key={page.slug}
          page={page}
          imageMap={imageMap}
          editing={editing}
          canMoveUp={index > 0}
          canMoveDown={index < homePages.length - 1}
          onEdit={() => onEditPage(page.slug)}
          onMoveUp={() => onMovePage(page.slug, -1)}
          onMoveDown={() => onMovePage(page.slug, 1)}
          onDelete={() => onDeletePage(page.slug)}
        />
      ))}

      {editing && (
        <section className="border-t border-dashed border-violet-300 bg-violet-50/70 px-5 py-10 sm:px-9 lg:px-12">
          <div className="mx-auto flex max-w-4xl flex-col items-center justify-between gap-4 rounded-2xl border-2 border-dashed border-violet-300 bg-white p-6 text-center shadow-sm sm:flex-row sm:text-left">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700">Public website page builder</p>
              <h2 className="mt-1 text-xl font-bold text-slate-900">Add a new page here</h2>
              <p className="mt-1 text-sm text-slate-600">
                New pages appear right above &ldquo;At LifeGen, young people have someone to turn to…&rdquo; — with photos and text placed left, right, top, or bottom.
              </p>
            </div>
            <button
              type="button"
              onClick={onAddPage}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-violet-800"
            >
              <Plus size={17} aria-hidden="true" /> Add new page
            </button>
          </div>
        </section>
      )}
    </>
  );
}
