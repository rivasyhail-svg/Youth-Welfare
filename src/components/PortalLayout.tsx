import { useEffect } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, Facebook, Pencil } from 'lucide-react';
import { PublicCopyEditor, usePublicNavigation } from '@/components/PublicCopyEditor';
import { getPanelHex, resolveNavHref, type NavTargetType } from '@/lib/public-site-navigation';

function clampNavPanel(details: HTMLDetailsElement) {
  const panel = details.querySelector<HTMLElement>(':scope > div');
  if (!panel) return;
  panel.style.setProperty('--nav-shift', '0px');

  if (!details.open) {
    panel.style.top = '';
    panel.style.maxHeight = '';
    return;
  }

  const viewportWidth = document.documentElement.clientWidth;
  if (viewportWidth < 640) {
    const headerBottom = details.closest('header')?.getBoundingClientRect().bottom
      ?? details.getBoundingClientRect().bottom;
    const topPx = Math.max(0, Math.round(headerBottom));
    panel.style.top = `${topPx}px`;
    panel.style.maxHeight = `calc(100dvh - ${topPx + 16}px)`;
    return;
  }

  panel.style.top = '';
  panel.style.maxHeight = '';

  const margin = 12;
  const rect = panel.getBoundingClientRect();
  let shift = 0;

  if (rect.right > viewportWidth - margin) {
    shift -= rect.right - (viewportWidth - margin);
  }
  if (rect.left + shift < margin) {
    shift += margin - (rect.left + shift);
  }
  if (Math.abs(shift) > 0.5) {
    panel.style.setProperty('--nav-shift', `${Math.round(shift)}px`);
  }
}

function NavDestinationLink({
  targetType,
  target,
  className,
  onNavigate,
  children,
}: {
  targetType: NavTargetType;
  target: string;
  className: string;
  onNavigate?: () => void;
  children: React.ReactNode;
}) {
  const { href, external } = resolveNavHref(targetType, target);
  if (external) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onNavigate}
        className={className}
      >
        {children}
      </a>
    );
  }
  return (
    <Link to={href} onClick={onNavigate} className={className}>
      {children}
    </Link>
  );
}

function PublicHeaderNav() {
  const { navigation, editing, openEditor } = usePublicNavigation();

  useEffect(() => {
    function syncOpenPanels() {
      document.querySelectorAll<HTMLDetailsElement>('details[name="lifegen-navigation"][open]').forEach(clampNavPanel);
    }
    window.addEventListener('resize', syncOpenPanels, { passive: true });
    return () => window.removeEventListener('resize', syncOpenPanels);
  }, []);

  return (
    <nav aria-label="Portal navigation" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#101b21] sm:gap-x-5">
      {navigation.map(item => {
        const panelHex = getPanelHex(item.panel);
        if (item.mode === 'link') {
          return (
            <div key={item.id} className="inline-flex items-center gap-1">
              <NavDestinationLink
                targetType={item.targetType ?? 'section'}
                target={item.target ?? '#top'}
                className="flex min-h-10 items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wide hover:text-[#805500] sm:text-base"
              >
                {item.title}
              </NavDestinationLink>
              {editing && (
                <button
                  type="button"
                  onClick={() => openEditor(item.id)}
                  aria-label={`Edit ${item.title} menu`}
                  title={`Edit ${item.title} menu`}
                  className="inline-flex size-6 items-center justify-center rounded-md bg-violet-700 text-white hover:bg-violet-800"
                >
                  <Pencil size={12} aria-hidden="true" />
                </button>
              )}
            </div>
          );
        }

        return (
          <details
            key={item.id}
            name="lifegen-navigation"
            style={{ '--nav-panel': panelHex } as React.CSSProperties}
            className="group relative"
            onToggle={event => clampNavPanel(event.currentTarget)}
            onPointerEnter={event => {
              if (event.pointerType === 'mouse') {
                event.currentTarget.open = true;
                clampNavPanel(event.currentTarget);
              }
            }}
            onPointerLeave={event => {
              if (event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement)) event.currentTarget.open = false;
            }}
            onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) event.currentTarget.open = false; }}
            onKeyDown={event => {
              if (event.key === 'Escape' && event.currentTarget.open) {
                event.currentTarget.open = false;
                event.currentTarget.querySelector('summary')?.focus();
              }
            }}
          >
            <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wide hover:text-[#805500] [&::-webkit-details-marker]:hidden sm:text-base">
              {item.title}<ChevronDown size={15} aria-hidden="true" className="group-open:rotate-180" />
              {editing && (
                <button
                  type="button"
                  onClick={event => {
                    event.preventDefault();
                    event.stopPropagation();
                    openEditor(item.id);
                  }}
                  aria-label={`Edit ${item.title} menu`}
                  title={`Edit ${item.title} menu`}
                  className="ml-0.5 inline-flex size-6 items-center justify-center rounded-md bg-violet-700 text-white hover:bg-violet-800"
                >
                  <Pencil size={12} aria-hidden="true" />
                </button>
              )}
            </summary>
            <div
              style={{ backgroundColor: panelHex }}
              className={'fixed inset-x-4 z-30 grid max-h-[55svh] gap-5 overflow-auto border-t-2 border-white/25 p-4 text-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full' + (item.groups.length > 1 ? ' sm:w-[28rem] sm:grid-cols-2' : ' sm:w-56')}
            >
              {item.groups.map(group => (
                <div key={group.id}>
                  {group.heading && <p className="mb-1 border-b border-white/40 px-2 pb-2 text-xs font-bold uppercase tracking-widest">{group.heading}</p>}
                  <ul>
                    {group.links.map(link => (
                      <li key={link.id}>
                        <NavDestinationLink
                          targetType={link.targetType}
                          target={link.target}
                          onNavigate={() => {
                            document.querySelectorAll<HTMLDetailsElement>('details[name="lifegen-navigation"]').forEach(menu => {
                              menu.open = false;
                            });
                          }}
                          className="block px-2 py-3 font-heading text-sm font-semibold uppercase tracking-wide hover:bg-white/15 focus-visible:bg-white/15"
                        >
                          {link.label}
                        </NavDestinationLink>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
              {editing && (
                <div className={item.groups.length > 1 ? 'border-t border-white/25 pt-3 sm:col-span-2' : 'border-t border-white/25 pt-3'}>
                  <button
                    type="button"
                    onClick={() => {
                      document.querySelectorAll<HTMLDetailsElement>('details[name="lifegen-navigation"]').forEach(menu => {
                        menu.open = false;
                      });
                      openEditor(item.id);
                    }}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-white/15 px-3 py-2 text-xs font-bold uppercase tracking-wide text-white hover:bg-white/25"
                  >
                    <Pencil size={13} aria-hidden="true" /> Edit links &amp; pages
                  </button>
                </div>
              )}
            </div>
          </details>
        );
      })}
      {editing && (
        <button
          type="button"
          onClick={() => openEditor(null)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 text-xs font-semibold text-violet-800 hover:bg-violet-100"
        >
          <Pencil size={12} aria-hidden="true" /> Edit menu
        </button>
      )}
    </nav>
  );
}

export default function PortalLayout() {
  const { pathname } = useLocation();
  const publicPage = pathname === '/' || pathname === '/check-in' || pathname.startsWith('/page/');
  return (
    <PublicCopyEditor enabled={publicPage}>
      <div id="top" className="flex flex-col bg-[#f5f7f2] text-[#17382c]">
        <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
        <header className="sticky top-0 z-20 border-b border-[#d9e4da] bg-white">
          <div className={`mx-auto flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-8 ${publicPage
            ? 'max-w-none lg:pl-[max(2rem,calc((100%_-_72rem)/2_+_2rem))] lg:pr-6'
            : 'max-w-6xl'}`}>
            <Link to="/#top" aria-label="LifeGen Youth Welfare home" className="flex items-center gap-2 text-sm font-bold sm:text-base">
              <img src="/lgyw-logo.webp" alt="" width={125} height={40} className="h-9 w-auto object-contain sm:h-10" />
            </Link>
            {publicPage && (
              <div className="flex w-full flex-col gap-1 sm:w-auto sm:items-end">
                <div aria-label="Social media" className="flex items-center gap-3 self-end">
                  <span className="border-r-2 border-[#fbbb02] pr-3 text-xs font-bold uppercase tracking-widest text-[#101b21]">Latest</span>
                  <a href="https://www.facebook.com/LifeGen14" target="_blank" rel="noopener noreferrer"
                    aria-label="LifeGen on Facebook" title="LifeGen on Facebook" className="grid size-8 place-items-center rounded text-[#926200] hover:bg-[#fff2c6]">
                    <Facebook size={21} aria-hidden="true" />
                  </a>
                </div>
                <PublicHeaderNav />
              </div>
            )}
          </div>
        </header>
        <Outlet />
        <footer className="mt-auto w-full shrink-0 bg-[#101b21] text-white">
          <div className="border-t border-white/15 bg-[#101b21]">
            <div className="mx-auto flex max-w-7xl flex-col items-center gap-1 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] text-center text-sm text-[#d9e4e8] sm:flex-row sm:items-center sm:justify-between sm:px-9 sm:py-4 sm:text-left lg:px-12">
              <p>© {new Date().getFullYear()} LifeGen Youth Welfare</p>
              <p>Powered by <span className="font-semibold text-white">LCF Dev Team</span></p>
            </div>
          </div>
        </footer>
      </div>
    </PublicCopyEditor>
  );
}
