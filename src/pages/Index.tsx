import { Link } from 'react-router-dom';
import { HeartHandshake } from 'lucide-react';

export default function Index() {
  return (
    <main className="min-h-screen bg-[#f5f7f2] px-5 py-8 text-[#17382c] sm:px-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 font-bold"><img src="/lifegen-youth-welfare.png" alt="" width={52} height={52} className="h-12 w-12 shrink-0 object-contain" /> LifeGen Youth Welfare</div>
          <Link to="/leaders" className="rounded-lg border border-[#bacbc1] bg-white px-4 py-2 font-semibold">Leader sign-in</Link>
        </header>
        <section className="rounded-3xl bg-[#17382c] p-7 text-white sm:p-12">
          <HeartHandshake aria-hidden="true" className="mb-5 text-[#c4e1b4]" size={32} />
          <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">LifeGen Youth Welfare</h1>
          <p className="mt-4 max-w-xl leading-relaxed text-[#e0eee1]">Check in with your LifeGen leaders for prayer, mentoring, or support with school and everyday life.</p>
          <Link to="/check-in" className="mt-6 inline-block rounded-lg bg-white px-4 py-2 font-semibold text-[#17382c]">Open Youth Check-in</Link>
        </section>
      </div>
    </main>
  );
}
