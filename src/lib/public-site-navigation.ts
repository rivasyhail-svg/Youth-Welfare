export type NavTargetType = 'section' | 'page' | 'url';

export type NavLinkItem = {
  id: string;
  label: string;
  targetType: NavTargetType;
  target: string;
};

export type NavGroup = {
  id: string;
  heading?: string;
  links: NavLinkItem[];
};

export type NavMenuItem = {
  id: string;
  title: string;
  panel: string;
  mode: 'dropdown' | 'link';
  targetType?: NavTargetType;
  target?: string;
  groups: NavGroup[];
};

export type PageBlockLayout =
  | 'image-left'
  | 'image-right'
  | 'image-top'
  | 'image-bottom'
  | 'image-only'
  | 'text-only';

export type PageBlockAlign = 'left' | 'center' | 'right';
export type PageBlockImageSize = 'small' | 'medium' | 'large';
export type PageSectionTheme = 'white' | 'cream' | 'green' | 'navy' | 'purple' | 'teal' | 'terracotta';

export type PageContentBlock = {
  id: string;
  layout: PageBlockLayout;
  heading: string;
  text: string;
  textAlign: PageBlockAlign;
  imageKey?: string;
  imageAlt?: string;
  imageCaption?: string;
  imageSize: PageBlockImageSize;
};

export type CustomPublicPage = {
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string;
  blocks: PageContentBlock[];
  showOnHome: boolean;
  homeOrder: number;
  sectionTheme: PageSectionTheme;
  ctaLabel: string;
  ctaTargetType: NavTargetType;
  ctaTarget: string;
  heroColor: string;
};

export const pageSectionThemes: ReadonlyArray<{
  value: PageSectionTheme;
  label: string;
  hex: string;
  dark: boolean;
  sectionClass: string;
  headingClass: string;
  bodyClass: string;
  eyebrowClass: string;
  accentClass: string;
  cardClass: string;
  captionClass: string;
}> = [
  {
    value: 'white',
    label: 'Clean white',
    hex: '#ffffff',
    dark: false,
    sectionClass: 'bg-white text-[#131e21]',
    headingClass: 'text-[#101b21]',
    bodyClass: 'text-slate-700',
    eyebrowClass: 'text-[#6a0172]',
    accentClass: 'bg-[#fbbb02]',
    cardClass: 'border-[#dce5dc] bg-[#fdfcf7]',
    captionClass: 'text-slate-500',
  },
  {
    value: 'cream',
    label: 'Warm cream',
    hex: '#fdfcf7',
    dark: false,
    sectionClass: 'bg-[#fdfcf7] text-[#143d35]',
    headingClass: 'text-[#101b21]',
    bodyClass: 'text-[#28473f]',
    eyebrowClass: 'text-[#926200]',
    accentClass: 'bg-[#fbbb02]',
    cardClass: 'border-[#d9e4da] bg-white',
    captionClass: 'text-slate-600',
  },
  {
    value: 'green',
    label: 'Forest green',
    hex: '#153c34',
    dark: true,
    sectionClass: 'bg-[#153c34] text-white',
    headingClass: 'text-white',
    bodyClass: 'text-white/90',
    eyebrowClass: 'text-[#f7e4af]',
    accentClass: 'bg-[#efd38b]',
    cardClass: 'border-white/15 bg-white/10',
    captionClass: 'text-white/75',
  },
  {
    value: 'navy',
    label: 'Deep navy',
    hex: '#101b21',
    dark: true,
    sectionClass: 'bg-[#101b21] text-white',
    headingClass: 'text-white',
    bodyClass: 'text-[#e0eaee]',
    eyebrowClass: 'text-[#fbbb02]',
    accentClass: 'bg-[#fbbb02]',
    cardClass: 'border-white/15 bg-white/5',
    captionClass: 'text-slate-300',
  },
  {
    value: 'purple',
    label: 'Royal purple',
    hex: '#6a0172',
    dark: true,
    sectionClass: 'bg-[#6a0172] text-white',
    headingClass: 'text-white',
    bodyClass: 'text-white/90',
    eyebrowClass: 'text-[#fbbb02]',
    accentClass: 'bg-[#fbbb02]',
    cardClass: 'border-white/20 bg-white/10',
    captionClass: 'text-white/80',
  },
  {
    value: 'teal',
    label: 'Ocean teal',
    hex: '#14566c',
    dark: true,
    sectionClass: 'bg-[#14566c] text-white',
    headingClass: 'text-white',
    bodyClass: 'text-white/90',
    eyebrowClass: 'text-[#f7e4af]',
    accentClass: 'bg-[#7ad3e5]',
    cardClass: 'border-white/20 bg-white/10',
    captionClass: 'text-white/80',
  },
  {
    value: 'terracotta',
    label: 'Terracotta',
    hex: '#a83e20',
    dark: true,
    sectionClass: 'bg-[#a83e20] text-white',
    headingClass: 'text-white',
    bodyClass: 'text-white/90',
    eyebrowClass: 'text-[#f7e4af]',
    accentClass: 'bg-[#fbbb02]',
    cardClass: 'border-white/20 bg-white/10',
    captionClass: 'text-white/80',
  },
];

const allowedSectionThemes = new Set<string>(pageSectionThemes.map(theme => theme.value));
const allowedBlockLayouts = new Set<PageBlockLayout>(['image-left', 'image-right', 'image-top', 'image-bottom', 'image-only', 'text-only']);
const allowedBlockAligns = new Set<PageBlockAlign>(['left', 'center', 'right']);
const allowedBlockImageSizes = new Set<PageBlockImageSize>(['small', 'medium', 'large']);

export function getPageSectionTheme(theme?: string) {
  return pageSectionThemes.find(item => item.value === theme) ?? pageSectionThemes[0];
}

export function blockUsesImage(layout: PageBlockLayout): boolean {
  return layout !== 'text-only';
}

export function blockUsesText(layout: PageBlockLayout): boolean {
  return layout !== 'image-only';
}

export function pageBlockPhotoKey(slug: string, blockId: string): string {
  const cleanBlockId = blockId.toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 36) || 'b1';
  return `page.${slug}.block.${cleanBlockId}.photo`;
}

export function createPageBlock(layout: PageBlockLayout = 'image-left'): PageContentBlock {
  return {
    id: `b${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`,
    layout,
    heading: '',
    text: '',
    textAlign: 'left',
    imageSize: 'medium',
  };
}

export const navPanelColors = [
  { value: 'bg-[#6a0172]', label: 'Purple', hex: '#6a0172' },
  { value: 'bg-[#14566c]', label: 'Teal', hex: '#14566c' },
  { value: 'bg-[#a83e20]', label: 'Terracotta', hex: '#a83e20' },
  { value: 'bg-[#153c34]', label: 'Forest green', hex: '#153c34' },
  { value: 'bg-[#101b21]', label: 'Charcoal', hex: '#101b21' },
] as const;

export function getPanelHex(panel: string): string {
  return navPanelColors.find(color => color.value === panel)?.hex ?? '#153c34';
}

const allowedPanelColors = new Set<string>(navPanelColors.map(color => color.value));

export const homeSectionOptions = [
  { value: '#top', label: 'Top of home page' },
  { value: '#testimony-title', label: 'Our mission' },
  { value: '#about', label: 'Support overview' },
  { value: '#education', label: 'Education support' },
  { value: '#mentoring', label: 'Care and mentoring' },
  { value: '#leadership', label: 'Faith and leadership' },
  { value: '#impact', label: 'Our impact / LifeGen activities' },
  { value: '#community', label: 'Our community / Personal experiences' },
  { value: '#check-in-transition', label: 'Support from LifeGen' },
  { value: '#check-in', label: 'Youth check-in form' },
] as const;

export const defaultNavigation: NavMenuItem[] = [
  {
    id: 'who-we-are',
    title: 'Who we are',
    panel: 'bg-[#6a0172]',
    mode: 'dropdown',
    groups: [
      {
        id: 'who-we-are-main',
        links: [
          { id: 'our-mission', label: 'Our mission', targetType: 'section', target: '#testimony-title' },
          { id: 'our-community', label: 'Our community', targetType: 'section', target: '#community' },
          { id: 'our-impact', label: 'Our impact', targetType: 'section', target: '#impact' },
        ],
      },
    ],
  },
  {
    id: 'what-we-do',
    title: 'What we do',
    panel: 'bg-[#14566c]',
    mode: 'dropdown',
    groups: [
      {
        id: 'support-areas',
        heading: 'Support areas',
        links: [
          { id: 'education', label: 'Education', targetType: 'section', target: '#education' },
          { id: 'mentoring', label: 'Care and mentoring', targetType: 'section', target: '#mentoring' },
          { id: 'leadership', label: 'Faith and leadership', targetType: 'section', target: '#leadership' },
        ],
      },
      {
        id: 'lifegen-in-action',
        heading: 'LifeGen in action',
        links: [
          { id: 'activities', label: 'LifeGen activities', targetType: 'section', target: '#impact' },
          { id: 'experiences', label: 'Personal experiences', targetType: 'section', target: '#community' },
        ],
      },
    ],
  },
  {
    id: 'get-support',
    title: 'Get support',
    panel: 'bg-[#a83e20]',
    mode: 'dropdown',
    groups: [
      {
        id: 'get-support-main',
        links: [
          { id: 'support-lifegen', label: 'Support from LifeGen', targetType: 'section', target: '#check-in-transition' },
          { id: 'youth-check-in', label: 'Youth check-in', targetType: 'section', target: '#check-in' },
        ],
      },
    ],
  },
];

export const pageSlugPattern = /^[a-z0-9][a-z0-9-]{0,48}$/;
export const customPagePhotoKeyPattern = /^page\.[a-z0-9][a-z0-9-]{0,48}\.(photo|block\.[a-z0-9][a-z0-9_-]{0,36}\.photo)$/;

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 49);
}

export function isValidTarget(targetType: NavTargetType, target: string): boolean {
  const clean = target.trim();
  if (!clean || clean.length > 300) return false;
  if (targetType === 'section') return /^#[a-zA-Z0-9_-]{1,80}$/.test(clean);
  if (targetType === 'page') return pageSlugPattern.test(clean);
  if (targetType === 'url') {
    if (clean.startsWith('/') && !clean.startsWith('//')) return true;
    try {
      const parsed = new URL(clean);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }
  return false;
}

export function resolveNavHref(targetType: NavTargetType, target: string): { href: string; external: boolean } {
  const clean = target.trim();
  if (!isValidTarget(targetType, clean)) return { href: '/#top', external: false };
  if (targetType === 'section') return { href: '/' + clean, external: false };
  if (targetType === 'page') return { href: '/page/' + clean, external: false };
  return {
    href: clean,
    external: clean.startsWith('http://') || clean.startsWith('https://'),
  };
}

function cleanText(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cleanTargetType(value: unknown): NavTargetType {
  return value === 'section' || value === 'page' || value === 'url' ? value : 'section';
}

export function sanitizeNavigation(input: unknown): NavMenuItem[] | null {
  if (!Array.isArray(input) || input.length < 1 || input.length > 6) return null;
  const menus: NavMenuItem[] = [];
  for (let m = 0; m < input.length; m++) {
    const raw = input[m] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') return null;
    const title = cleanText(raw.title, 40);
    if (!title) return null;
    const id = cleanText(raw.id, 48) || `menu-${m + 1}`;
    const panel = typeof raw.panel === 'string' && allowedPanelColors.has(raw.panel)
      ? raw.panel
      : navPanelColors[m % navPanelColors.length].value;
    const mode = raw.mode === 'link' ? 'link' : 'dropdown';

    if (mode === 'link') {
      const targetType = cleanTargetType(raw.targetType);
      const target = cleanText(raw.target, 300);
      if (!isValidTarget(targetType, target)) return null;
      menus.push({ id, title, panel, mode: 'link', targetType, target, groups: [] });
      continue;
    }

    if (!Array.isArray(raw.groups) || raw.groups.length < 1 || raw.groups.length > 3) return null;
    const groups: NavGroup[] = [];
    for (let g = 0; g < raw.groups.length; g++) {
      const rawGroup = raw.groups[g] as Record<string, unknown> | null;
      if (!rawGroup || typeof rawGroup !== 'object') return null;
      const heading = cleanText(rawGroup.heading, 48);
      if (!Array.isArray(rawGroup.links) || rawGroup.links.length < 1 || rawGroup.links.length > 8) return null;
      const links: NavLinkItem[] = [];
      for (let l = 0; l < rawGroup.links.length; l++) {
        const rawLink = rawGroup.links[l] as Record<string, unknown> | null;
        if (!rawLink || typeof rawLink !== 'object') return null;
        const label = cleanText(rawLink.label, 50);
        const targetType = cleanTargetType(rawLink.targetType);
        const target = cleanText(rawLink.target, 300);
        if (!label || !isValidTarget(targetType, target)) return null;
        links.push({
          id: cleanText(rawLink.id, 48) || `link-${m}-${g}-${l}`,
          label,
          targetType,
          target,
        });
      }
      groups.push({
        id: cleanText(rawGroup.id, 48) || `group-${m}-${g}`,
        ...(heading ? { heading } : {}),
        links,
      });
    }
    menus.push({ id, title, panel, mode: 'dropdown', groups });
  }
  return menus;
}

export function sanitizePageBlocks(input: unknown, slug: string): PageContentBlock[] {
  if (!Array.isArray(input)) return [];
  const blocks: PageContentBlock[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < input.length && blocks.length < 16; i++) {
    const raw = input[i] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') continue;
    const rawId = cleanText(raw.id, 36).toLowerCase().replace(/[^a-z0-9_-]/g, '');
    const baseId = rawId && /^[a-z0-9]/.test(rawId) ? rawId : `b${i + 1}`;
    const id = seen.has(baseId) ? `${baseId.slice(0, 32)}_${i + 1}` : baseId;
    seen.add(id);

    const layout = typeof raw.layout === 'string' && allowedBlockLayouts.has(raw.layout as PageBlockLayout)
      ? (raw.layout as PageBlockLayout)
      : 'image-left';
    const heading = cleanText(raw.heading, 140);
    const text = typeof raw.text === 'string' ? raw.text.trim().slice(0, 6000) : '';
    const textAlign = typeof raw.textAlign === 'string' && allowedBlockAligns.has(raw.textAlign as PageBlockAlign)
      ? (raw.textAlign as PageBlockAlign)
      : 'left';
    const imageSize = typeof raw.imageSize === 'string' && allowedBlockImageSizes.has(raw.imageSize as PageBlockImageSize)
      ? (raw.imageSize as PageBlockImageSize)
      : 'medium';
    const rawImageKey = cleanText(raw.imageKey, 120);
    const expectedKey = pageBlockPhotoKey(slug, id);
    const imageKey = rawImageKey === expectedKey || (rawImageKey && customPagePhotoKeyPattern.test(rawImageKey) && rawImageKey.startsWith(`page.${slug}.`))
      ? rawImageKey
      : undefined;
    const imageAlt = cleanText(raw.imageAlt, 180) || undefined;
    const imageCaption = cleanText(raw.imageCaption, 220) || undefined;

    if (!heading && !text && !imageKey) continue;

    blocks.push({
      id,
      layout,
      heading,
      text,
      textAlign,
      ...(imageKey ? { imageKey } : {}),
      ...(imageAlt ? { imageAlt } : {}),
      ...(imageCaption ? { imageCaption } : {}),
      imageSize,
    });
  }
  return blocks;
}

export function sanitizeCustomPage(input: unknown): CustomPublicPage | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const slug = normalizeSlug(typeof raw.slug === 'string' ? raw.slug : '');
  const title = cleanText(raw.title, 120);
  const body = typeof raw.body === 'string' ? raw.body.trim().slice(0, 12000) : '';
  if (!slug || !pageSlugPattern.test(slug) || !title) return null;

  const blocks = sanitizePageBlocks(raw.blocks, slug);
  if (!body && blocks.length === 0) return null;

  const eyebrow = cleanText(raw.eyebrow, 60) || 'LifeGen Youth Welfare';
  const subtitle = cleanText(raw.subtitle, 320);
  const ctaLabel = cleanText(raw.ctaLabel, 60);
  const ctaTargetType = cleanTargetType(raw.ctaTargetType);
  const ctaTarget = cleanText(raw.ctaTarget, 300);
  const heroColor = typeof raw.heroColor === 'string' && allowedPanelColors.has(raw.heroColor)
    ? raw.heroColor
    : 'bg-[#153c34]';
  const showOnHome = Boolean(raw.showOnHome);
  const homeOrder = typeof raw.homeOrder === 'number' && Number.isFinite(raw.homeOrder)
    ? Math.max(0, Math.min(9999, Math.round(raw.homeOrder)))
    : 0;
  const sectionTheme = typeof raw.sectionTheme === 'string' && allowedSectionThemes.has(raw.sectionTheme)
    ? (raw.sectionTheme as PageSectionTheme)
    : 'white';

  if (ctaLabel && !isValidTarget(ctaTargetType, ctaTarget)) return null;

  return {
    slug,
    eyebrow,
    title,
    subtitle,
    body,
    blocks,
    showOnHome,
    homeOrder,
    sectionTheme,
    ctaLabel,
    ctaTargetType: ctaLabel ? ctaTargetType : 'section',
    ctaTarget: ctaLabel ? ctaTarget : '#check-in',
    heroColor,
  };
}

export function sanitizePagesMap(input: unknown): Record<string, CustomPublicPage> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const result: Record<string, CustomPublicPage> = {};
  for (const value of Object.values(input as Record<string, unknown>)) {
    const clean = sanitizeCustomPage(value);
    if (clean) result[clean.slug] = clean;
  }
  return result;
}

export function getHomeCustomPages(pages: Record<string, CustomPublicPage>): CustomPublicPage[] {
  return Object.values(pages)
    .filter(page => page.showOnHome)
    .sort((a, b) => (a.homeOrder - b.homeOrder) || a.title.localeCompare(b.title));
}
