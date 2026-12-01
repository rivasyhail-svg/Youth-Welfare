import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, CircleCheck, GraduationCap, HeartHandshake, ShieldCheck, UserRound } from 'lucide-react';

import { sections } from '@/lib/check-in-fields';

const stepIcons = [UserRound, GraduationCap, HeartHandshake];
const stepDescriptions = [
  'Share your contact details and tell us who your LifeGen cell leader is.',
  'Tell us about your schooling. Answer the optional questions that apply to you.',
  'Tell us where you are in the LifeGen School of Leaders process.',
];
const shortTitles = ['Personal', 'Education', 'LCSOL'];
const control = 'mt-2 min-h-12 w-full rounded-xl border border-[#bacbc1] bg-[#fafcf9] px-4 py-3 text-base font-normal text-[#17382c] transition focus:border-[#24543f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#24543f]/25';

export default function CheckIn() {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [submissionId] = useState(() => crypto.randomUUID());
  const section = sections[step];

  function goTo(next: number) {
    setStep(next);
    setError('');
    requestAnimationFrame(() => document.getElementById('step-title')?.focus());
  }

  async function next(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || checked) return;
    setError('');
    const submitted = new FormData(event.currentTarget);
    const values = Object.fromEntries(section.fields.map(field => [field.name, submitted.getAll(field.name).map(String)]));
    setAnswers(current => ({ ...current, ...values }));
    if (step < sections.length - 1) goTo(step + 1);
    else {
      setBusy(true);
      try {
        const response = await fetch('/api/check-in', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ submissionId, answers: { ...answers, ...values } }),
        });
        if (!response.ok) throw new Error('Submission failed');
        setAnswers({});
        setChecked(true);
        requestAnimationFrame(() => document.getElementById('check-in-complete')?.focus());
      } catch {
        setError('We could not save your check-in. Your answers are still here. Please try again.');
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <div className="min-h-screen bg-[#f3f6f0] text-[#17382c]">
      <header className="border-b border-[#dee7dc] bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <Link to="/" className="inline-flex items-center gap-2.5 font-bold hover:underline">
            <img src="/lifegen-youth-welfare.png" alt="" width={52} height={52} className="h-12 w-12 shrink-0 object-contain" />
            LifeGen Youth Welfare
          </Link>
          <Link to="/" className="rounded-lg px-2 py-2 text-sm font-semibold hover:bg-[#eff4ed]">Home</Link>
        </div>
      </header>
      <main className="mx-auto grid max-w-6xl gap-4 px-4 py-5 sm:gap-6 sm:px-8 sm:py-9 lg:grid-cols-[17rem_minmax(0,1fr)]">
        <aside className="space-y-3 lg:space-y-4">
          <div className="rounded-2xl bg-[#17382c] px-5 py-5 text-white sm:px-6 lg:py-7">
            <h1 className="text-2xl font-bold leading-tight sm:text-3xl">Youth Welfare Check-in</h1>
            <p className="mt-2 text-sm leading-relaxed text-[#e0eee1]">Tell us how you’re doing so LifeGen leaders can support you at school, in everyday life, and in your faith.</p>
          </div>
          <div className="rounded-2xl border border-[#dce6dc] bg-white p-3 lg:p-4">
            <ol aria-label="Form progress" className="grid grid-cols-3 gap-1 lg:grid-cols-1 lg:gap-2">
              {sections.map(({ title }, index) => {
                const complete = checked || index < step;
                const active = !checked && index === step;
                const Icon = complete ? Check : stepIcons[index];
                return (
                  <li key={title} aria-current={active ? 'step' : undefined} className={'flex min-w-0 flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center text-sm leading-tight lg:flex-row lg:gap-3 lg:px-3 lg:text-left ' + (active ? 'bg-[#e5eee2] font-bold' : 'text-[#476456]')}>
                    <span className={'flex h-8 w-8 shrink-0 items-center justify-center rounded-full ' + (active ? 'bg-[#24543f] text-white' : 'bg-[#f0f4ee]')}>
                      <Icon aria-hidden="true" size={17} />
                    </span>
                    <span className="lg:hidden">{shortTitles[index]}</span>
                    <span className="hidden lg:inline">{title}</span>
                    {complete && <span className="sr-only">Complete</span>}
                  </li>
                );
              })}
            </ol>
          </div>
          <p className="hidden items-start gap-2.5 px-2 text-sm leading-relaxed text-[#476456] lg:flex">
            <ShieldCheck aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
            Authorized LifeGen welfare leaders can review your answers for support and follow-up.
          </p>
        </aside>
        {checked ? (
          <section aria-labelledby="check-in-complete" className="self-start rounded-2xl border border-[#dce6dc] bg-white px-5 py-10 text-center shadow-sm sm:p-12">
            <CircleCheck aria-hidden="true" size={40} className="mx-auto mb-4 text-[#24543f]" />
            <h2 id="check-in-complete" tabIndex={-1} className="text-2xl font-bold">Your check-in was received.</h2>
            <p className="mx-auto mt-2 max-w-md text-[#476456]">Thank you for sharing. LifeGen welfare leaders can now review your check-in.</p>
            <Link to="/" className="mt-6 inline-block rounded-xl bg-[#24543f] px-5 py-3 font-semibold text-white hover:bg-[#17382c]">Return home</Link>
          </section>
        ) : (
          <form key={step} onSubmit={next} autoComplete="off" className="min-w-0 self-start rounded-2xl border border-[#dce6dc] bg-white shadow-sm">
            <div className="border-b border-[#e3ebe1] px-4 py-5 sm:px-8">
              <p className="mb-2 text-sm font-semibold text-[#476456]">Step {step + 1} of {sections.length}</p>
              <h2 id="step-title" tabIndex={-1} className="text-2xl font-bold tracking-tight sm:text-3xl">{section.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-[#476456]">{stepDescriptions[step]}</p>
              <p className="mt-2 text-sm text-[#476456]">Fields marked * are required.</p>
            </div>
            <div className="grid gap-x-5 gap-y-5 px-4 py-5 sm:grid-cols-2 sm:px-8 sm:py-7">
              {section.fields.map(field => {
                const value = answers[field.name]?.[0] ?? '';
                const label = field.label + (field.required ? ' *' : '');
                if (field.type === 'checks') return (
                  <fieldset key={field.name} className="min-w-0 space-y-2 sm:col-span-2">
                    <legend className="mb-1 font-semibold">{label}</legend>
                    {field.name === 'consent' && <p className="text-sm text-[#476456]">Authorized LifeGen welfare leaders can review your answers for support and follow-up.</p>}
                    <div className={field.name === 'reasons' ? 'grid gap-2 sm:grid-cols-2' : ''}>
                      {field.options?.map(option => (
                        <label key={option} className="flex cursor-pointer items-start gap-3 rounded-xl border border-[#dce6dc] bg-[#fafcf9] p-3 leading-relaxed transition hover:border-[#8ca895] has-[:checked]:border-[#24543f] has-[:checked]:bg-[#e4efe4]">
                          <input type="checkbox" name={field.name} value={option} required={field.required} defaultChecked={answers[field.name]?.includes(option)} className="mt-1 h-5 w-5 shrink-0 accent-[#24543f]" />
                          <span>{option}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
                return (
                  <label key={field.name} className={'block min-w-0 font-semibold ' + (field.type === 'textarea' || section.fields.length < 6 || step === 1 ? 'sm:col-span-2' : '')}>
                    {label}
                    {field.options ? (
                      <span className="relative block">
                        <select name={field.name} required={field.required} defaultValue={value} className={control + ' appearance-none pr-10'}>
                          <option value="">Select an answer</option>
                          {field.options.map(option => <option key={option}>{option}</option>)}
                        </select>
                        <ChevronDown aria-hidden="true" size={17} className="pointer-events-none absolute bottom-4 right-4" />
                      </span>
                    ) : field.type === 'textarea' ? (
                      <textarea name={field.name} required={field.required} defaultValue={value} rows={3} maxLength={2000} className={control + ' resize-y'} />
                    ) : (
                      <input name={field.name} type={field.type ?? 'text'} min={field.type === 'number' ? 0 : undefined} max={field.type === 'number' ? 999 : undefined} maxLength={2000} required={field.required} defaultValue={value} className={control} />
                    )}
                  </label>
                );
              })}
            </div>
            <div className="border-t border-[#e3ebe1] bg-[#fafcf9] px-4 py-4 sm:px-8">
              {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-900">{error}</p>}
              <div className="flex items-center gap-3">
                {step > 0 && <button type="button" onClick={event => {
                  const form = event.currentTarget.form;
                  if (!form) return;
                  const previous = new FormData(form);
                  setAnswers(current => ({ ...current, ...Object.fromEntries(section.fields.map(field => [field.name, previous.getAll(field.name).map(String)])) }));
                  goTo(step - 1);
                }} disabled={busy} className="rounded-xl border border-[#b8cabe] bg-white px-5 py-3 font-semibold hover:bg-[#eff4ed] disabled:opacity-50">Back</button>}
                <button type="submit" disabled={busy} className="ml-auto rounded-xl bg-[#24543f] px-5 py-3 font-semibold text-white hover:bg-[#17382c] disabled:opacity-60">{step < sections.length - 1 ? 'Continue' : busy ? 'Sending…' : 'Submit check-in'}</button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
