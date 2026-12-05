import { PublicImage, PublicText, useEditingPublicCopy, usePublicImage, usePublicImageMap, usePublicPages } from '@/components/PublicCopyEditor';
import { HomeCustomPagesBand } from '@/components/PublicCustomPageSection';
import { getHomeCustomPages } from '@/lib/public-site-navigation';
import { useEffect, useState, type MouseEvent } from 'react';
import { ArrowDown, ArrowRight, Camera, ChevronLeft, ChevronRight } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import CheckIn from './CheckIn';
import CommunityCarousel from '@/components/CommunityCarousel';
import CheckInTransition from '@/components/CheckInTransition';

const heroPhotos = Array.from({ length: 16 }, (_, index) =>
  `/assets/youth-photo-${String(index + 1).padStart(2, '0')}.webp`,
);
const supportAreas = [
  {
    id: 'education',
    title: 'Education',
    description: 'Talk with a welfare leader about your schooling, what’s getting in the way, or what it might take to return to school.',
    photoAlt: 'LifeGen participant holding a welcome sign',
  },
  {
    id: 'mentoring',
    title: 'Care and mentoring',
    description: 'Share what’s happening in your life and ask a LifeGen leader for someone to listen, pray with you, or help you plan your next step.',
    photoAlt: 'Four LifeGen participants posing together',
  },
  {
    id: 'leadership',
    title: 'Faith and leadership',
    description: 'Talk through where you are in the LifeGen School of Leaders process and get guidance on what comes next.',
    photoAlt: 'Speaker holding a microphone at a LifeGen gathering',
  },
];

const impactStories = [
  {
    title: 'Staying connected online',
    description: 'Online gatherings give young people a way to stay in touch, share what’s happening in their lives, and encourage one another.',
    file: 'online',
    alt: 'LifeGen participants on a group video call',
  },
  {
    title: 'Building friendships on campus',
    description: 'LifeGen gives students a place to meet peers, build friendships, and find encouragement during the school year.',
    file: 'campus-group',
    alt: 'LifeGen students gathered for a group photo',
  },
  {
    title: 'Making time to listen',
    description: 'LifeGen makes room for honest conversations, prayer, and guidance when young people need someone to talk to.',
    file: 'conversation',
    alt: 'LifeGen participants talking face to face',
  },
  {
    title: 'Finding people to turn to',
    description: 'Getting to know people in the LifeGen community can make it easier to reach out when school or everyday life gets difficult.',
    file: 'participants',
    alt: 'Two LifeGen participants posing together',
  },
  {
    title: 'Back to Campus fellowship',
    description: 'Students come together at Back to Campus to reconnect and encourage one another for the school year ahead.',
    file: 'back-to-campus',
    alt: 'Students taking part in the Back to Campus fellowship',
  },
];

function scrollToCheckIn(event: MouseEvent<HTMLAnchorElement>) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const sceneNode = document.getElementById('check-in-transition');
  const formNode = document.getElementById('check-in');
  if (!sceneNode || !formNode) return;
  const scene = sceneNode;
  const form = formNode;

  event.preventDefault();
  const start = window.scrollY;
  const stage = scene.firstElementChild;
  const formMargin = parseFloat(getComputedStyle(form).scrollMarginTop) || 0;
  const durations = [1100, 2400, 620];
  const input = new AbortController();
  let frame = 0;
  let segment = 0;
  let started: number | undefined;

  function stop() {
    window.cancelAnimationFrame(frame);
    input.abort();
  }

  function tick(now: number) {
    started ??= now;
    const scrollY = window.scrollY;
    const sceneTop = scrollY + scene.getBoundingClientRect().top;
    const sceneEnd = sceneTop + scene.offsetHeight - (stage?.clientHeight ?? window.innerHeight);
    const formTop = scrollY + form.getBoundingClientRect().top - formMargin;
    const points = [start, sceneTop, sceneEnd, formTop];
    const from = points[segment];
    const to = points[segment + 1];
    const progress = Math.min(1, (now - started) / durations[segment]);
    const eased = progress * progress * (3 - 2 * progress);
    window.scrollTo({ top: from + (to - from) * eased, behavior: 'instant' });

    if (progress === 1) {
      started = undefined;
      segment += 1;
      if (segment === durations.length) {
        stop();
        form?.focus({ preventScroll: true });
        return;
      }
    }
    frame = window.requestAnimationFrame(tick);
  }

  for (const type of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'popstate']) {
    window.addEventListener(type, stop, { passive: true, signal: input.signal });
  }
  frame = window.requestAnimationFrame(tick);
}

function HeroBackdrop() {
  const editing = useEditingPublicCopy();
  const customImages = usePublicImageMap();
  const [photoStep, setPhotoStep] = useState(0);
  const photoIndex = ((photoStep % heroPhotos.length) + heroPhotos.length) % heroPhotos.length;
  const previousIndex = ((photoIndex - 1) + heroPhotos.length) % heroPhotos.length;
  const [playing] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const currentHero = usePublicImage(
    `hero.photo.${photoIndex}`,
    heroPhotos[photoIndex],
    `hero photo ${photoIndex + 1}`,
    { maxEdge: 1600 },
  );
  const previousSrc = customImages[`hero.photo.${previousIndex}`] ?? heroPhotos[previousIndex];

  useEffect(() => {
    if (!playing || editing) return;

    const nextIndex = (photoIndex + 1) % heroPhotos.length;
    const nextPhoto = new Image();
    nextPhoto.src = customImages[`hero.photo.${nextIndex}`] ?? heroPhotos[nextIndex];
    const timer = window.setTimeout(async () => {
      try {
        await nextPhoto.decode();
      } catch {
        return;
      }
      if (!cancelled) setPhotoStep(step => step + 1);
    }, 4000);
    let cancelled = false;
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [customImages, editing, photoIndex, playing]);

  return (
    <>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-20 [container-type:size]">
        {photoStep > 0 ? (
          <img src={previousSrc}
            alt="" className="absolute inset-0 size-full object-cover object-[center_58%]" />
        ) : null}
        <img key={`${photoStep}:${currentHero.src}`} src={currentHero.src} alt=""
          fetchPriority={photoIndex === 0 ? 'high' : 'auto'}
          className="absolute inset-0 size-full object-cover object-[center_58%] motion-safe:animate-in motion-safe:fade-in motion-safe:duration-500" />
      </div>
      {editing && (
        <div className="absolute right-4 top-4 z-20 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/25 bg-[#101b21]/85 p-1.5 text-xs font-semibold text-white shadow-lg backdrop-blur-sm">
          <button type="button" aria-label="Previous hero photo"
            onClick={() => setPhotoStep(step => step - 1)}
            className="grid size-8 place-items-center rounded-lg hover:bg-white/15">
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span className="px-1.5 tabular-nums">Hero {photoIndex + 1} / {heroPhotos.length}</span>
          <button type="button" aria-label="Next hero photo"
            onClick={() => setPhotoStep(step => step + 1)}
            className="grid size-8 place-items-center rounded-lg hover:bg-white/15">
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <button type="button" onClick={currentHero.edit}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-700 px-3 py-1.5 text-white hover:bg-violet-600">
            <Camera size={14} aria-hidden="true" /> Change photo
          </button>
        </div>
      )}
    </>
  );
}

export default function Index() {
  const { pathname, hash } = useLocation();
  const { pages, images, editing, openPageEditor, deletePage, reorderHomePages } = usePublicPages();

  useEffect(() => {
    const sectionId = hash.slice(1) || (pathname === '/check-in' ? 'check-in' : '');
    if (sectionId && sectionId !== 'top') document.getElementById(sectionId)?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);

  function handleMoveHomePage(slug: string, delta: -1 | 1) {
    const ordered = getHomeCustomPages(pages).map(item => item.slug);
    const index = ordered.indexOf(slug);
    const nextIndex = index + delta;
    if (index < 0 || nextIndex < 0 || nextIndex >= ordered.length) return;
    const copy = [...ordered];
    const [moved] = copy.splice(index, 1);
    copy.splice(nextIndex, 0, moved);
    void reorderHomePages(copy);
  }

  function handleDeleteHomePage(slug: string) {
    const page = pages[slug];
    if (!page) return;
    if (window.confirm(`Delete the added page "${page.title}"? This will remove it from the public website.`)) {
      void deletePage(slug);
    }
  }

  return (
    <main id="main-content" className="flex-1 bg-[#fdfcf7] text-[#143d35]">
      <section aria-labelledby="welcome-title"
        className="relative isolate grid min-h-[min(32rem,80svh)] content-center overflow-hidden bg-[#153c34] text-white md:min-h-[min(47rem,85svh)]">
        <HeroBackdrop />
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(8,22,18,.70),rgba(9,26,21,.39)_52%,rgba(9,26,21,.15))]" />
        <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-9 lg:px-12">
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.16em] text-[#f7e4af] sm:text-base">
            <PublicText field="hero.eyebrow" label="site name" fallback="LifeGen Youth Welfare" />
          </p>
          <div aria-hidden="true" className="mb-5 h-1 w-16 rounded-full bg-[#efd38b]" />
          <h1 id="welcome-title" className="max-w-3xl text-4xl font-bold leading-[1.07] tracking-tight sm:text-5xl lg:text-7xl">
            <PublicText field="hero.title" label="hero heading" fallback="Walking with young people through school, life, and faith.">Walking with young people through school, life, and faith<span className="text-[#efd38b]">.</span></PublicText>
          </h1>
          <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
            <PublicText field="hero.checkIn" label="Start your check-in button" fallback="Start your check-in" wrap={text => (
                <a href="#check-in" onClick={scrollToCheckIn} className="inline-flex min-h-11 items-center gap-2 bg-[#efd38b] px-4 py-2.5 text-sm font-bold text-[#153c34] hover:bg-[#f9e4ad]">{text} <ArrowDown size={17} aria-hidden="true" /></a>
              )} />
          </div>
        </div>
      </section>

      <section id="testimony-title" aria-labelledby="mission-feature-heading" className="relative isolate scroll-mt-24 overflow-hidden bg-[#6a0172] text-white">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(circle,#fff_1px,transparent_1.5px)] [background-size:9px_9px] [mask-image:radial-gradient(ellipse_at_top_left,black,transparent_32%),radial-gradient(ellipse_at_bottom_right,black,transparent_34%)] opacity-25" />
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-14 sm:px-9 md:grid-cols-[1.15fr_1fr] md:py-20 lg:gap-14 lg:px-12">
          <div>
            <p className="max-w-xl text-lg leading-relaxed text-white/95 sm:text-xl">
              <PublicText field="mission.intro" label="mission introduction" fallback="Meaningful support starts when young people can speak openly about what they’re going through and help shape what comes next." />
            </p>
            <h2 id="mission-feature-heading" className="mt-5 border-l-4 border-[#fbbb02] pl-5 text-3xl font-semibold leading-tight sm:pl-7 sm:text-4xl lg:text-5xl">
              <PublicText field="mission.title" label="mission heading" fallback="LifeGen Youth Welfare connects young people with leaders who listen, pray with them, and walk alongside them through school, life, and faith." />
            </h2>
            <PublicText field="mission.cta" label="See how we support you button" fallback="See how we support you" wrap={text => (
                <a href="#support" className="mt-8 inline-flex min-h-11 items-center gap-2 font-bold text-[#fbbb02] hover:underline">{text} <ArrowRight size={20} aria-hidden="true" /></a>
              )} />
          </div>
          <div className="relative isolate mx-auto w-full max-w-lg">
            <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-[5%] h-[43%]">
              <div className="absolute inset-y-0 left-0 w-[57%] bg-gradient-to-br from-white via-white to-[#bca8c5] [clip-path:polygon(0_54%,100%_4%,74%_72%,18%_94%,24%_72%)]" />
              <div className="absolute inset-y-0 right-0 w-[57%] bg-gradient-to-tl from-[#bca8c5] via-white to-white [clip-path:polygon(13%_45%,100%_0,76%_76%,7%_100%,26%_65%)]" />
              <div className="absolute left-[10%] top-[17%] h-1 w-7 rotate-[25deg] rounded-full bg-[#fbbb02]" />
              <div className="absolute right-[7%] top-[-9%] h-7 w-14 -rotate-[24deg] rounded-[50%] border-t-[3px] border-[#fbbb02]" />
            </div>
            <PublicImage field="mission.photo" fallback="/assets/testimony-cutout.webp"
              alt="LifeGen participant smiling and giving a thumbs-up" label="mission portrait photo"
              loading="lazy" preserveAlpha className="relative mx-auto h-auto w-[80%]" />
          </div>
        </div>
      </section>

      <section id="about" aria-labelledby="support-title" className="scroll-mt-24 bg-white text-[#131e21]">
        <div className="mx-auto max-w-7xl px-5 py-16 text-center sm:px-9 lg:px-12 lg:py-24">
          <h2 id="support-title" className="mx-auto max-w-4xl text-2xl font-normal leading-snug sm:text-3xl lg:text-4xl">
            <PublicText field="support.title" label="support heading" fallback="We walk alongside young people as they navigate school, find someone to talk to, and grow in faith and leadership."><strong className="font-bold">We walk alongside young people</strong> as they navigate school, find someone to talk to, and grow in faith and leadership.</PublicText>
          </h2>
          <div id="support" className="mt-12 grid scroll-mt-24 gap-10 md:grid-cols-3 lg:gap-14">
            {supportAreas.map(({ id, title, description, photoAlt }) => (
              <article id={id} key={id} className="mx-auto max-w-sm scroll-mt-28">
                <PublicImage field={`support.${id}.photo`} fallback={'/assets/support-' + id + '.webp'}
                  alt={photoAlt} label={`${title} photo`} width={420} height={420}
                  loading="lazy" maxEdge={900} wrapperClassName="mx-auto w-fit"
                  className="mx-auto size-48 rounded-full border-4 border-[#f0522d] object-cover sm:size-56 lg:size-60" />
                <h3 className="mt-6 font-sans text-base font-bold uppercase tracking-[0.15em] lg:text-lg"><PublicText field={`support.${id}.title`} label={`${title} heading`} fallback={title} /></h3>
                <p className="mt-3 text-base leading-relaxed"><PublicText field={`support.${id}.description`} label={`${title} description`} fallback={description} /></p>
              </article>
            ))}
          </div>
          <PublicText field="support.cta" label="Get support from LifeGen button" fallback="Get support from LifeGen" wrap={text => (
                <a href="#check-in-transition" className="mt-12 inline-flex min-h-11 items-center gap-3 rounded-full bg-[#fbbb02] px-6 py-3 text-sm font-bold text-[#131e21] hover:bg-[#ffd358]">{text} <ArrowRight size={17} aria-hidden="true" /></a>
              )} />
        </div>
      </section>

      <section id="impact" aria-labelledby="impact-title" className="scroll-mt-24 bg-[#101b21] text-white">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-9 lg:px-12 lg:py-24">
          <h2 id="impact-title" className="max-w-4xl text-3xl font-bold uppercase leading-tight sm:text-4xl lg:text-5xl">
            <PublicText field="impact.title" label="impact heading" fallback="How LifeGen shows up for young people.">How LifeGen shows up for young people<span className="text-[#fbbb02]">.</span></PublicText>
          </h2>
          <div aria-hidden="true" className="mt-4 h-1 w-20 bg-[#fbbb02]" />
          <div className="mt-10 space-y-10 lg:mt-14 lg:space-y-14">
            {impactStories.map(({ title, description, file, alt }, index) => (
              <article key={title} className="grid items-center gap-6 md:grid-cols-2 lg:gap-12">
                <PublicImage field={`impact.${index}.photo`} fallback={'/assets/impact-' + file + '.webp'}
                  alt={alt} label={`impact story ${index + 1} photo`} loading="lazy" maxEdge={1400}
                  wrapperClassName={index % 2 ? 'md:order-2' : undefined}
                  className={index % 2 ? 'w-full rounded-xl md:order-2' : 'w-full rounded-xl'} />
                <div className="border-l-4 border-[#7ad3e5] pl-5 md:pl-7">
                  <h3 className="text-2xl font-semibold text-white sm:text-3xl"><PublicText field={`impact.${index}.title`} label={`impact story ${index + 1} heading`} fallback={title} /></h3>
                  <p className="mt-3 max-w-md text-base leading-relaxed text-[#e0eaee] sm:text-lg"><PublicText field={`impact.${index}.description`} label={`impact story ${index + 1} description`} fallback={description} /></p>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <CommunityCarousel />

      <HomeCustomPagesBand
        pages={pages}
        imageMap={images}
        editing={editing}
        onAddPage={() => openPageEditor(null, { defaultShowOnHome: true })}
        onEditPage={slug => openPageEditor(slug)}
        onMovePage={handleMoveHomePage}
        onDeletePage={handleDeleteHomePage}
      />

      <section aria-labelledby="actions-heading" className="bg-white text-[#101b21]">
        <h2 id="actions-heading" className="mx-auto max-w-3xl scroll-mt-24 px-5 pt-12 text-center text-2xl font-normal leading-snug sm:text-3xl lg:pt-16 lg:text-4xl">
          <PublicText field="actions.title" label="support statement" fallback="At LifeGen, young people have someone to turn to as they grow through school, friendships, and faith.">At LifeGen, young people have someone to turn to as they <strong className="font-bold">grow through school, friendships, and faith.</strong></PublicText>
        </h2>
        <div aria-hidden="true" className="mx-auto mb-12 mt-5 h-1 w-10 rounded-full bg-[#fbbb02] lg:mb-16" />
        <div className="grid grid-cols-2 lg:grid-cols-4">
          {[
            { title: 'Someone to listen', color: 'bg-gradient-to-br from-[#a53c21] to-[#713020]' },
            { title: 'Support at school', color: 'bg-gradient-to-br from-[#157794] to-[#11465f]' },
            { title: 'Friends to grow with', color: 'bg-gradient-to-br from-[#ad6000] to-[#824300]' },
            { title: 'Room to grow in faith', color: 'bg-gradient-to-br from-[#893489] to-[#59095f]' },
          ].map(({ title, color }, index) => (
            <div key={title} className={'grid min-h-40 place-items-center px-4 py-8 text-center text-white sm:min-h-52 lg:aspect-[4/3] lg:min-h-0 ' + color}>
              <h3 className="max-w-[11ch] text-balance text-xl font-bold leading-tight sm:text-2xl lg:text-3xl xl:text-4xl"><PublicText field={`actions.${index}.title`} label={`support card ${index + 1}`} fallback={title} /></h3>
            </div>
          ))}
        </div>
      </section>

      <CheckInTransition />

      <div className="mx-auto grid max-w-7xl items-start gap-4 px-5 py-7 sm:px-9 lg:grid-cols-[minmax(0,1fr)_16rem] lg:px-12">
        <CheckIn />
        <aside className="border border-[#dce5dc] bg-white p-4" aria-labelledby="next-title">
          <h2 id="next-title" className="flex items-center gap-2 font-bold"><ArrowRight size={17} aria-hidden="true" /> <PublicText field="next.title" label="next steps heading" fallback="What happens next?" /></h2>
          <p className="mt-2 text-sm leading-relaxed text-[#3c544b]">
            <PublicText field="next.description" label="next steps description" fallback="An authorized LifeGen welfare leader reviews your check-in and can follow up with you." />
          </p>
        </aside>
      </div>
    </main>
  );
}
