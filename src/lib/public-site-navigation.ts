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

export type CustomPublicPage = {
  slug: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  body: string;
  ctaLabel: string;
  ctaTargetType: NavTargetType;
  ctaTarget: string;
  heroColor: string;
};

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
export const customPagePhotoKeyPattern = /^page\.[a-z0-9][a-z0-9-]{0,48}\.photo$/;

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

export function sanitizeCustomPage(input: unknown): CustomPublicPage | null {
  if (!input || typeof input !== 'object') return null;
  const raw = input as Record<string, unknown>;
  const slug = normalizeSlug(typeof raw.slug === 'string' ? raw.slug : '');
  const title = cleanText(raw.title, 120);
  const body = typeof raw.body === 'string' ? raw.body.trim().slice(0, 12000) : '';
  if (!slug || !pageSlugPattern.test(slug) || !title || !body) return null;
  const eyebrow = cleanText(raw.eyebrow, 60) || 'LifeGen Youth Welfare';
  const subtitle = cleanText(raw.subtitle, 320);
  const ctaLabel = cleanText(raw.ctaLabel, 60);
  const ctaTargetType = cleanTargetType(raw.ctaTargetType);
  const ctaTarget = cleanText(raw.ctaTarget, 300);
  const heroColor = typeof raw.heroColor === 'string' && allowedPanelColors.has(raw.heroColor)
    ? raw.heroColor
    : 'bg-[#153c34]';

  if (ctaLabel && !isValidTarget(ctaTargetType, ctaTarget)) return null;

  return {
    slug,
    eyebrow,
    title,
    subtitle,
    body,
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
