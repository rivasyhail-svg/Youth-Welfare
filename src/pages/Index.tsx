import { Link } from 'react-router-dom';
import { BookOpen, ClipboardList, HeartHandshake, MessageCircle } from 'lucide-react';

const support = [
  { title: 'Prayer and encouragement', description: 'Talk with a LifeGen leader about what’s on your mind and how they can pray for you.', icon: HeartHandshake },
  { title: 'School and everyday life', description: 'Talk about how school is going and where you could use guidance or support.', icon: BookOpen },
  { title: 'Mentoring and spiritual growth', description: 'Check in about your faith, LCSOL progress, and conversations you’d like to have with a leader.', icon: MessageCircle },
];

export default function Index() {
  return (
    <div className="min-h-screen bg-[#f4f6f5] text-[#17382c]">
      <header className="border-b border-[#dbe5de] bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 sm:px-7">
          <Link to="/" className="inline-flex items-center gap-2 font-bold">
            <img src="/lifegen-youth-welfare.png" alt="" width={48} height={48} className="object-contain" /> LifeGen Youth Welfare
          </Link>
          <nav aria-label="Main navigation" className="flex flex-wrap items-center gap-4 text-sm font-semibold">
            <a href="#support" className="hover:underline">Support</a>
            <a href="#check-in" className="hover:underline">Check-in</a>
            <Link to="/leaders" className="rounded-lg border border-[#bacbc1] px-3 py-2 hover:bg-[#eef4ef]">Leader sign-in</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-5 sm:px-7 sm:py-7">
        <section className="grid items-center gap-5 rounded-2xl bg-[#17382c] p-6 text-white sm:grid-cols-[1fr_auto] sm:p-8">
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">LifeGen Youth Welfare</h1>
            <p className="mt-3 max-w-xl text-base leading-relaxed text-[#e0eee1]">LifeGen leaders are here to listen, pray with you, and help you work through challenges at school, in everyday life, and in your faith.</p>
            <a href="#support" className="mt-4 inline-block rounded-lg bg-white px-4 py-2.5 font-semibold text-[#17382c] hover:bg-[#e5eee2]">Explore support</a>
          </div>
          <img src="/lifegen-youth-welfare.png" alt="" width={128} height={128} className="hidden rounded-xl bg-white object-contain sm:block" />
        </section>
        <section id="support" aria-labelledby="support-title" className="scroll-mt-4">
          <h2 id="support-title" className="mb-3 text-2xl font-bold">How we can help</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            {support.map(({ title, description, icon: Icon }) => (
              <article key={title} className="rounded-xl border border-[#dbe5de] bg-white p-4">
                <Icon aria-hidden="true" size={22} className="mb-2 text-[#24543f]" />
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-[#476456]">{description}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="check-in" aria-labelledby="check-in-title" className="grid scroll-mt-4 items-center gap-4 rounded-xl border border-[#cbdccf] bg-[#e5eee2] p-5 sm:grid-cols-[1fr_auto]">
          <div>
            <h2 id="check-in-title" className="flex items-center gap-2 text-xl font-bold"><ClipboardList aria-hidden="true" size={22} /> Youth Welfare Check-in</h2>
            <p className="mt-1 text-sm leading-relaxed text-[#36584a]">Share how you’re doing in three short steps. Authorized LifeGen welfare leaders can review your answers and follow up.</p>
          </div>
          <Link to="/check-in" className="justify-self-start rounded-lg bg-[#24543f] px-4 py-2.5 text-center font-semibold text-white hover:bg-[#17382c]">Open check-in</Link>
        </section>
      </main>
    </div>
  );
}
