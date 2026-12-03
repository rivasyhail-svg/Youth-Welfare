import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, Facebook, LockKeyhole } from 'lucide-react';

const navigation = [
  { title: 'Who we are', panel: 'bg-[#6a0172]', groups: [{ links: [['Our mission', '#testimony-title'], ['Our community', '#community'], ['Our impact', '#impact']] }] },
  { title: 'What we do', panel: 'bg-[#14566c]', groups: [
    { heading: 'Support areas', links: [['Education', '#education'], ['Care and mentoring', '#mentoring'], ['Faith and leadership', '#leadership']] },
    { heading: 'LifeGen in action', links: [['LifeGen activities', '#impact'], ['Personal experiences', '#community']] },
  ] },
  { title: 'Get support', panel: 'bg-[#a83e20]', groups: [{ links: [['Support from LifeGen', '#check-in-transition'], ['Youth check-in', '#check-in']] }] },
];

export default function PortalLayout() {
  const { pathname } = useLocation();
  const publicPage = pathname === '/' || pathname === '/check-in';
  return (
    <div id="top" className="flex min-h-screen flex-col bg-[#f5f7f2] text-[#17382c]">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-white focus:px-4 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-20 border-b border-[#d9e4da] bg-white">
        <div className={`mx-auto flex min-h-16 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 sm:px-8 ${publicPage
          ? 'max-w-none lg:pl-[max(2rem,calc((100%_-_72rem)/2_+_2rem))] lg:pr-6'
          : 'max-w-6xl'}`}>
          <Link to="/#top" aria-label="LifeGen Youth Welfare home" className="flex items-center gap-2 text-sm font-bold sm:text-base">
            <img src="/lgyw-logo.webp" alt="" width={125} height={40} className="h-9 w-auto object-contain sm:h-10" />
          </Link>
          <div className="flex w-full flex-col gap-1 sm:w-auto sm:items-end">
            {publicPage && (
              <div aria-label="Social media" className="flex items-center gap-3 self-end">
                <span className="border-r-2 border-[#fbbb02] pr-3 text-xs font-bold uppercase tracking-widest text-[#101b21]">Latest</span>
                <a href="https://www.facebook.com/LifeGen14" target="_blank" rel="noopener noreferrer"
                  aria-label="LifeGen on Facebook" title="LifeGen on Facebook" className="grid size-8 place-items-center rounded text-[#926200] hover:bg-[#fff2c6]">
                  <Facebook size={21} aria-hidden="true" />
                </a>
              </div>
            )}
            <nav aria-label="Portal navigation" className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[#101b21] sm:gap-x-5">
              {publicPage && navigation.map(({ title, panel, groups }) => (
                <details key={title} name="lifegen-navigation" className="group relative"
                  onPointerEnter={event => {
                    if (event.pointerType === 'mouse') event.currentTarget.open = true;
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
                  }}>
                  <summary className="flex min-h-10 cursor-pointer list-none items-center gap-1.5 font-heading text-xs font-bold uppercase tracking-wide hover:text-[#805500] [&::-webkit-details-marker]:hidden sm:text-base">
                    {title}<ChevronDown size={15} aria-hidden="true" className="group-open:rotate-180" />
                  </summary>
                  <div className={'fixed inset-x-4 z-30 grid max-h-[55svh] gap-5 overflow-auto border-t-2 border-white/25 p-4 text-white shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-full ' + panel + (groups.length > 1 ? ' sm:w-[28rem] sm:grid-cols-2' : ' sm:w-56')}>
                    {groups.map(({ heading, links }) => (
                      <div key={heading ?? title}>
                        {heading && <p className="mb-1 border-b border-white/40 px-2 pb-2 text-xs font-bold uppercase tracking-widest">{heading}</p>}
                        <ul>
                          {links.map(([label, href]) => (
                            <li key={href}><a href={href} onClick={event => { const menu = event.currentTarget.closest('details'); if (menu) menu.open = false; }}
                              className="block px-2 py-3 font-heading text-sm font-semibold uppercase tracking-wide hover:bg-white/15 focus-visible:bg-white/15">{label}</a></li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </details>
              ))}
              {!publicPage && <NavLink to="/leaders" className={({ isActive }) =>
                'inline-flex min-h-10 items-center gap-2 rounded-md border px-3 py-2 text-xs font-bold sm:text-sm ' +
                (isActive ? 'border-[#24543f] bg-[#e4efe4]' : 'border-[#d9e4da] hover:border-[#fbbb02] hover:bg-[#fff8e4]')}>
                <LockKeyhole size={15} aria-hidden="true" /> Leader access
              </NavLink>}
            </nav>
          </div>
        </div>
      </header>
      <Outlet />
      <footer className="bg-[#101b21] text-white">
        <div className="border-t border-white/15 bg-[#101b21]">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 px-5 py-4 text-sm text-[#d9e4e8] sm:flex-row sm:items-center sm:justify-between sm:px-9 lg:px-12">
            <p>© {new Date().getFullYear()} LifeGen Youth Welfare</p>
            <p>Powered by <span className="font-semibold text-white">LCF Dev Team</span></p>
          </div>
        </div>
      </footer>
    </div>
  );
}
