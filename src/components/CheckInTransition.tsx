import { PublicText } from '@/components/PublicCopyEditor';
import { useEffect, useRef } from 'react';
import { ArrowDown } from 'lucide-react';

export default function CheckInTransition() {
  const scene = useRef<HTMLElement>(null);

  useEffect(() => {
    const section = scene.current;
    if (!section) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame: number | undefined;
    let progress = 0;
    let target = 0;
    let previousTime = 0;

    const measure = () => {
      const { top, height } = section.getBoundingClientRect();
      const stageHeight = section.firstElementChild?.clientHeight ?? window.innerHeight;
      return Math.min(1, Math.max(0, -top / Math.max(1, height - stageHeight)));
    };

    const paint = () => {
      const eased = progress * progress * (3 - 2 * progress);
      section.style.setProperty('--scene-progress', String(progress));
      section.style.setProperty('--scene-zoom', String(.55 + 3.9 * eased));
    };

    const animate = (time: number) => {
      const elapsed = Math.min(time - previousTime, 32);
      previousTime = time;
      progress += (target - progress) * (1 - Math.exp(-elapsed / 85));
      if (Math.abs(target - progress) < .0008) {
        progress = target;
        frame = undefined;
      } else {
        frame = window.requestAnimationFrame(animate);
      }
      paint();
    };

    const schedule = () => {
      target = measure();
      if (motion.matches || Math.abs(target - progress) < .0008) return;
      if (frame === undefined) {
        previousTime = performance.now();
        frame = window.requestAnimationFrame(animate);
      }
    };

    progress = measure();
    target = progress;
    paint();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <section id="check-in-transition" ref={scene} aria-labelledby="check-in-transition-heading" className="check-in-scene">
      <div className="check-in-scene-stage">
        <div aria-hidden="true" className="check-in-scene-arch" />
        <div className="check-in-scene-copy">
          <h2 id="check-in-transition-heading" className="check-in-scene-title">
            <PublicText field="transition.title" label="rainbow heading" fallback="Dive in." />
          </h2>
          <PublicText field="transition.cta" label="rainbow check-in link" fallback="Your check-in is down here" wrap={text => <a href="#check-in" className="mt-4 inline-flex min-h-11 items-center gap-3 font-serif text-xl italic text-white underline-offset-4 hover:underline sm:text-3xl">
            {text} <ArrowDown size={18} aria-hidden="true" />
          </a>} />
        </div>
      </div>
    </section>
  );
}
