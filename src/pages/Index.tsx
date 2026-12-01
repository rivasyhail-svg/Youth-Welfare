import { useState, type CSSProperties, type PointerEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, BookOpen, HeartHandshake, MessageCircle, Sparkles } from 'lucide-react';
import './landing.css';

const particles = Array.from({ length: 18 }, (_, index) => ({
  '--x': ((index * 37 + 9) % 96) + '%',
  '--y': ((index * 29 + 11) % 88) + '%',
  '--size': (3 + index % 5) + 'px',
  '--delay': -(index % 7) + 's',
  '--period': (6 + index % 6) + 's',
}) as CSSProperties);

function Atmosphere() {
  return (
    <div className="life-atmosphere" aria-hidden="true">
      <span className="life-orbit" /><span className="life-orbit" /><span className="life-orbit" />
      {particles.map((style, index) => <span className="life-particle" key={index} style={style} />)}
    </div>
  );
}

function trackPointer(event: PointerEvent<HTMLElement>) {
  if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const scene = event.target instanceof Element ? event.target.closest<HTMLElement>('.life-scene') : null;
  if (!scene) return;
  const area = scene.getBoundingClientRect();
  scene.style.setProperty('--pointer-x', ((event.clientX - area.left) / area.width - .5) * 54 + 'px');
  scene.style.setProperty('--pointer-y', ((event.clientY - area.top) / area.height - .5) * 34 + 'px');
}

export default function Index() {
  const [schoolOpen, setSchoolOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  return (
    <main className="min-h-screen bg-[#081832] text-white" onPointerMove={trackPointer}>
      <div className="life-scroll-progress" aria-hidden="true" />
      <section aria-labelledby="landing-title" className="life-scene life-opening">
        <Atmosphere />
        <div className="life-opening-art" aria-hidden="true">
          <span className="life-signal" />
          <img src="/lifegen-youth-welfare.png" alt="" width={112} height={112} />
        </div>
        <div className="life-copy">
          <h1 id="landing-title">LifeGen Youth Welfare</h1>
          <p>Support for school, everyday life, and your faith.</p>
          <p className="life-scroll-cue"><ArrowDown size={16} aria-hidden="true" /> Scroll to continue</p>
        </div>
      </section>

      <section aria-labelledby="everyday-title" className="life-scene life-everyday">
        <Atmosphere />
        <div className="life-art life-everyday-art" aria-hidden="true">
          <BookOpen className="life-book" strokeWidth={1.15} />
          <MessageCircle className="life-message" strokeWidth={1.2} />
        </div>
        <div className="life-copy">
          <h2 id="everyday-title">Life can feel like a lot sometimes.</h2>
          <p>School, friendships, and figuring out what comes next can all weigh on you.</p>
          <button type="button" className="life-reveal" aria-expanded={schoolOpen} aria-controls="life-school-note" onClick={() => setSchoolOpen(!schoolOpen)}>
            <Sparkles size={17} aria-hidden="true" /> {schoolOpen ? 'Hide reflection' : 'Take a moment'}
          </button>
          <p id="life-school-note" className="life-note" hidden={!schoolOpen}>What’s one thing you wish someone would ask you about this week?</p>
        </div>
      </section>

      <section aria-labelledby="support-title" className="life-scene life-support">
        <Atmosphere />
        <div className="life-art life-support-art" aria-hidden="true">
          <HeartHandshake strokeWidth={1.15} />
        </div>
        <div className="life-copy">
          <h2 id="support-title">There’s someone you can talk to.</h2>
          <p>LifeGen leaders can listen, pray with you, and help you take the next step.</p>
          <button type="button" className="life-reveal" aria-expanded={supportOpen} aria-controls="life-support-note" onClick={() => setSupportOpen(!supportOpen)}>
            <Sparkles size={17} aria-hidden="true" /> {supportOpen ? 'Hide details' : 'What can we talk about?'}
          </button>
          <p id="life-support-note" className="life-note" hidden={!supportOpen}>You can talk with a leader about school, prayer, mentoring, or your LCSOL progress.</p>
        </div>
      </section>

      <section aria-labelledby="check-in-title" className="life-scene life-final">
        <Atmosphere />
        <div className="life-copy">
          <h2 id="check-in-title">How are you doing?</h2>
          <p>Share a check-in in three short steps. Authorized LifeGen welfare leaders can review your answers and follow up.</p>
          <Link to="/check-in" className="life-check-in">Open check-in</Link>
        </div>
      </section>
    </main>
  );
}
