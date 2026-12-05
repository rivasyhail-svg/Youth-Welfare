import { PublicImage, PublicText, useEditingPublicCopy } from '@/components/PublicCopyEditor';
import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
const stories = [
  {
    title: 'My personal experience with LifeGen Youth Welfare',
    paragraphs: [
      'When I first joined LifeGen, I mostly kept to myself. Whenever someone asked how school was going, I’d say, “Okay lang.” I was behind on a few deadlines, and by the time I got home I barely had the energy to open my laptop. One day I finally told my leader I was struggling. He let me talk it out and asked which deadline I needed to deal with first. We prayed before I went home.',
      'The next time I saw him, he asked how that assignment went. I’d forgotten I even told him about it, so it meant a lot that he remembered. After that, it felt easier to say when I was having a rough week.',
    ],
    name: 'Satoru Nakao',
    photo: 'community-belong.webp',
    alt: 'LifeGen participant in glasses making a peace sign',
  },
  {
    title: 'I got to know people through my camera.',
    paragraphs: [
      'I used to bring my camera to LifeGen because it gave me something to do when I felt shy. I’d take a few photos, check them, and go back to standing off to the side. At one gathering, someone called out, “Mercy, pa-picture naman!” We took the group photo three or four times because someone kept blinking. By the last try, I was laughing with people I’d barely talked to before.',
      'I still bring my camera, but those days I spent standing on the sidelines feel pretty far away now. My favorite part is when somebody waves me over before I’ve even taken the camera out of my bag.',
    ],
    name: 'Mercy Ballesteros',
    photo: 'community-serve.webp',
    alt: 'LifeGen participant holding a camera',
  },
  {
    title: 'Someone noticed I’d been away.',
    paragraphs: [
      'There was a busy stretch at school when I missed a couple of LifeGen gatherings. I thought I’d go back when things settled down, but by the time I had a free weekend, I felt a little awkward about showing up again. Then someone from the group sent me a message: “Uy, kumusta ka? Tagal mo nang di nakakasama.” We talked for a bit, and I said I’d try to come the next week.',
      'When I walked in, they waved me over and made room for me. We talked about school and caught up on what I’d missed. I’d spent the whole trip there thinking about what I’d say when I arrived. In the end, all I had to say was hi.',
    ],
    name: 'Yhail Rivas',
    photo: 'community-faith.webp',
    alt: 'LifeGen participant in a striped shirt and sunglasses',
  },
];

export default function CommunityCarousel() {
  const editing = useEditingPublicCopy();
  const [active, setActive] = useState(0);
  const [manualUntil, setManualUntil] = useState(0);
  const [visible, setVisible] = useState(false);
  const section = useRef<HTMLElement>(null);

  useEffect(() => {
    const element = section.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => {
      setVisible(entry.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (editing || !visible || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const delay = manualUntil ? Math.max(0, manualUntil - Date.now()) : 12000;
    const timer = window.setTimeout(() => {
      setManualUntil(0);
      setActive(index => (index + 1) % stories.length);
    }, delay);
    return () => window.clearTimeout(timer);
  }, [active, editing, manualUntil, visible]);

  function choose(index: number) {
    setManualUntil(Date.now() + 10000);
    setActive((index + stories.length) % stories.length);
  }

  return (
    <section ref={section} id="community" aria-labelledby="community-heading" className="scroll-mt-24 bg-[#efefef] text-[#101b21]">
      <div className="mx-auto max-w-[96rem] px-5 py-16 sm:px-9 lg:px-12 lg:py-24">
        <h2 id="community-heading" className="sr-only">LifeGen Youth Welfare experiences</h2>
        <div className="relative px-1 sm:px-12 lg:px-16" role="region" aria-roledescription="carousel" aria-labelledby="community-heading">
          <div className="overflow-hidden">
            <div className="flex motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-in-out"
              style={{ transform: `translateX(-${active * 100}%)` }}>
              {stories.map(({ title, paragraphs, name, photo, alt }, index) => (
                <div key={photo} role="group" aria-roledescription="slide" aria-label={`${index + 1} of ${stories.length}`} aria-hidden={index !== active}
                  className="grid w-full shrink-0 items-center gap-7 md:min-h-[29rem] md:grid-cols-[0.95fr_1.15fr] md:gap-10 lg:gap-16 xl:min-h-[35rem]">
                  <div className={index % 2 === 0 ? 'md:order-2' : undefined}>
                    <PublicImage field={`community.${index}.photo`} fallback={'/assets/' + photo}
                      alt={alt} label={`testimony ${index + 1} photo`} preserveAlpha
                      className="mx-auto h-72 w-full object-contain object-bottom sm:h-96 lg:h-[29rem] xl:h-[35rem]" />
                  </div>
                  <div className="border-l-2 border-[#6a0172] pb-2 pl-5 md:pb-0 md:pl-7">
                    <h3 className="max-w-2xl font-heading text-3xl font-bold leading-tight text-[#101b21] sm:text-4xl"><PublicText field={`community.${index}.title`} label={`testimony ${index + 1} heading`} fallback={title} /></h3>
                    <div className="mt-4 max-w-xl font-sans text-base leading-relaxed sm:text-lg lg:text-xl space-y-4">
                      {paragraphs.map((paragraph, part) => <p key={part}><PublicText field={`community.${index}.${part}`} label={`testimony ${index + 1}, paragraph ${part + 1}`} fallback={paragraph} /></p>)}
                    </div>
                    <p className="mt-5 text-base font-bold text-[#247895]">~ {name}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div aria-label="Carousel controls" className="mt-6 flex flex-wrap items-center justify-center gap-1">
            <button type="button" aria-label="Previous slide" onClick={() => choose(active - 1)} className="grid size-11 place-items-center rounded-full text-[#247895] hover:bg-[#d9eef5] sm:absolute sm:left-0 sm:top-1/2 sm:-translate-y-1/2"><ChevronLeft size={20} /></button>
            {stories.map(({ title }, index) => (
              <button key={title} type="button" aria-label={'Show ' + title} aria-current={active === index ? 'true' : undefined}
                onClick={() => choose(index)} className="grid size-9 place-items-center rounded-full">
                <span aria-hidden="true" className={active === index ? 'size-3 rounded-full bg-[#247895]' : 'size-3 rounded-full bg-[#abd7e5]'} />
              </button>
            ))}
            <button type="button" aria-label="Next slide" onClick={() => choose(active + 1)} className="grid size-11 place-items-center rounded-full text-[#247895] hover:bg-[#d9eef5] sm:absolute sm:right-0 sm:top-1/2 sm:-translate-y-1/2"><ChevronRight size={20} /></button>
          </div>
        </div>
      </div>
    </section>
  );
}
