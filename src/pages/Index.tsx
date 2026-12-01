import { Link } from 'react-router-dom';
import { ArrowDown, BookOpen, HeartHandshake, MessageCircle } from 'lucide-react';
import './landing.css';

export default function Index() {
  return (
    <main className="min-h-screen bg-[#081832] text-white">
      <section aria-labelledby="landing-title" className="life-scene life-opening">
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
        <div className="life-art life-everyday-art" aria-hidden="true">
          <BookOpen className="life-book" strokeWidth={1.15} />
          <MessageCircle className="life-message" strokeWidth={1.2} />
        </div>
        <div className="life-copy">
          <h2 id="everyday-title">Life can feel like a lot sometimes.</h2>
          <p>School, friendships, and figuring out what comes next can all weigh on you.</p>
        </div>
      </section>

      <section aria-labelledby="support-title" className="life-scene life-support">
        <div className="life-art life-support-art" aria-hidden="true">
          <HeartHandshake strokeWidth={1.15} />
        </div>
        <div className="life-copy">
          <h2 id="support-title">There’s someone you can talk to.</h2>
          <p>LifeGen leaders can listen, pray with you, and help you take the next step.</p>
        </div>
      </section>

      <section aria-labelledby="check-in-title" className="life-scene life-final">
        <div className="life-copy">
          <h2 id="check-in-title">How are you doing?</h2>
          <p>Share a check-in in three short steps. Authorized LifeGen welfare leaders can review your answers and follow up.</p>
          <Link to="/check-in" className="life-check-in">Open check-in</Link>
        </div>
      </section>
    </main>
  );
}
