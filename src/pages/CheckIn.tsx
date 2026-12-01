import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronDown, CircleCheck, GraduationCap, HeartHandshake, UserRound } from 'lucide-react';

import { sections } from '@/lib/check-in-fields';

const stepIcons = [UserRound, GraduationCap, HeartHandshake];
const stepDescriptions = [
  'Share your contact details and tell us who your LifeGen cell leader is.',
  'Tell us about your schooling. Answer the optional questions that apply to you.',
  'Tell us where you are in the LifeGen School of Leaders process.',
];
const desktopSpans: Record<string, string> = {
  name: 'lg:col-span-3',
  messenger: 'lg:col-span-3',
  age: 'lg:col-span-1',
  birthday: 'lg:col-span-2',
  sex: 'lg:col-span-3',
  address: 'lg:col-span-4',
  phone: 'lg:col-span-2',
};
const shortTitles = ['Personal', 'Education', 'LCSOL'];
const control = 'mt-1 min-h-11 w-full rounded-lg border border-[#aebeb3] bg-white px-3 py-2 text-base font-normal text-[#17382c] transition focus:border-[#24543f] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#24543f]/25';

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
    <div className="min-h-screen bg-[#f4f6f5] text-[#17382c]">
      <header className="border-b border-[#dee7dc] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-1.5 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5 font-bold hover:underline">
            <img src="/lifegen-youth-welfare.png" alt="" width={52} height={52} className="h-10 w-10 shrink-0 object-contain" />
            LifeGen Youth Welfare
          </Link>
          <Link to="/" className="rounded-lg px-2 py-2 text-sm font-semibold hover:bg-[#eff4ed]">Home</Link>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-3 py-3 sm:px-6 sm:py-5">
        <h1 className="mb-3 text-xl font-bold tracking-tight sm:text-2xl">Youth Welfare Check-in</h1>
        <ol aria-label="Form progress" className="mb-3 grid grid-cols-3 divide-x divide-[#dce6dc] overflow-hidden rounded-lg border border-[#dce6dc] bg-white">
          {sections.map(({ title }, index) => {
            const complete = checked || index < step;
            const active = !checked && index === step;
            const Icon = complete ? Check : stepIcons[index];
            return (
              <li key={title} aria-current={active ? 'step' : undefined} className={'flex min-w-0 items-center justify-center gap-1.5 px-1.5 py-2.5 text-sm sm:gap-2 ' + (active ? 'bg-[#24543f] font-bold text-white' : 'text-[#476456]')}>
                <Icon aria-hidden="true" size={16} className="shrink-0" />
                <span className="sm:hidden">{shortTitles[index]}</span>
                <span className="hidden sm:inline">{title}</span>
                {complete && <span className="sr-only"> Complete</span>}
              </li>
            );
          })}
        </ol>
        {checked ? (
          <section aria-labelledby="check-in-complete" className="self-start rounded-2xl border border-[#dce6dc] bg-white px-5 py-10 text-center shadow-sm sm:p-12">
            <CircleCheck aria-hidden="true" size={40} className="mx-auto mb-4 text-[#24543f]" />
            <h2 id="check-in-complete" tabIndex={-1} className="text-2xl font-bold">Your check-in was received.</h2>
            <p className="mx-auto mt-2 max-w-md text-[#476456]">Thank you for sharing. LifeGen welfare leaders can now review your check-in.</p>
            <Link to="/" className="mt-6 inline-block rounded-xl bg-[#24543f] px-5 py-3 font-semibold text-white hover:bg-[#17382c]">Return home</Link>
          </section>
        ) : (
          <form key={step} onSubmit={next} aria-busy={busy} autoComplete="off" className="min-w-0 self-start rounded-xl border border-[#dce6dc] bg-white shadow-sm">
            <div className="border-b border-[#e3ebe1] px-3 py-3 sm:px-5">

              <h2 id="step-title" tabIndex={-1} className="text-xl font-bold tracking-tight">{section.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-[#476456]">{stepDescriptions[step]}</p>
              <p className="mt-1 text-sm text-[#476456]">Fields marked * are required.</p>
            </div>
            <div className="grid gap-x-4 gap-y-3 px-3 py-3 sm:grid-cols-2 sm:px-5 sm:py-4 lg:grid-cols-6">
              {section.fields.map(field => {
                const value = answers[field.name]?.[0] ?? '';
                const label = field.label + (field.required ? ' *' : '');
                if (field.type === 'checks') return (
                  <fieldset key={field.name} className="min-w-0 space-y-1.5 sm:col-span-2 lg:col-span-6">
                    <legend className="mb-1 font-semibold">{label}</legend>
                    {field.name === 'consent' && <p className="text-sm text-[#476456]">Authorized LifeGen welfare leaders can review your answers for support and follow-up.</p>}
                    <div className={field.name === 'reasons' ? 'grid gap-2 sm:grid-cols-2 lg:grid-cols-4' : ''}>
                      {field.options?.map(option => (
                        <label key={option} className="flex cursor-pointer items-start gap-3 rounded-lg border border-[#dce6dc] bg-[#fafcf9] px-3 py-2 text-sm leading-snug transition hover:border-[#8ca895] has-[:checked]:border-[#24543f] has-[:checked]:bg-[#e4efe4]">
                          <input type="checkbox" name={field.name} value={option} required={field.required} defaultChecked={answers[field.name]?.includes(option)} className="mt-1 h-5 w-5 shrink-0 accent-[#24543f]" />
                          <span>{option}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
                const span = (field.type === 'textarea' || field.name === 'churchInvite' ? 'sm:col-span-2 ' : '') +
                  (desktopSpans[field.name] ?? (field.name === 'churchInvite' ? 'lg:col-span-6' : step === 0 ? 'lg:col-span-2' : field.name === 'continueSchool' ? 'sm:col-span-2 lg:col-span-6' : 'lg:col-span-3'));
                if (field.options?.length === 2 && field.required) return (
                  <fieldset key={field.name} className={'min-w-0 scroll-mb-20 ' + span}>
                    <legend className="font-semibold">{label}</legend>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      {field.options.map(option => (
                        <label key={option} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[#aebeb3] px-3 py-2 has-[:checked]:border-[#24543f] has-[:checked]:bg-[#e4efe4]">
                          <input type="radio" name={field.name} value={option} required defaultChecked={value === option} className="h-4 w-4 shrink-0 accent-[#24543f]" />
                          {option}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                );
                return (
                  <label key={field.name} className={'block min-w-0 scroll-mb-20 font-semibold ' + span}>
                    {label}
                    {field.options ? (
                      <span className="relative block">
                        <select name={field.name} required={field.required} defaultValue={value} className={control + ' appearance-none pr-10'}>
                          <option value="">Select an answer</option>
                          {field.options.map(option => <option key={option}>{option}</option>)}
                        </select>
                        <ChevronDown aria-hidden="true" size={17} className="pointer-events-none absolute bottom-3 right-3" />
                      </span>
                    ) : field.type === 'textarea' ? (
                      <textarea name={field.name} required={field.required} defaultValue={value} rows={2} maxLength={2000} className={control + ' resize-y'} />
                    ) : (
                      <input name={field.name} type={field.type ?? 'text'} min={field.type === 'number' ? 0 : undefined} max={field.type === 'number' ? 999 : undefined} maxLength={2000} required={field.required} defaultValue={value} className={control} />
                    )}
                  </label>
                );
              })}
            </div>
            <div className="sticky bottom-0 z-10 rounded-b-xl border-t border-[#e3ebe1] bg-white px-3 py-2 sm:px-5">
              {error && <p role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-red-900">{error}</p>}
              <div className="flex items-center gap-3">
                {step > 0 && <button type="button" onClick={event => {
                  const form = event.currentTarget.form;
                  if (!form) return;
                  const previous = new FormData(form);
                  setAnswers(current => ({ ...current, ...Object.fromEntries(section.fields.map(field => [field.name, previous.getAll(field.name).map(String)])) }));
                  goTo(step - 1);
                }} disabled={busy} className="rounded-lg border border-[#b8cabe] bg-white px-5 py-3 font-semibold hover:bg-[#eff4ed] disabled:opacity-50">Back</button>}
                <button type="submit" disabled={busy} className="ml-auto min-w-32 rounded-lg bg-[#24543f] px-5 py-3 font-semibold text-white hover:bg-[#17382c] disabled:opacity-60">{step < sections.length - 1 ? 'Continue' : busy ? 'Sending…' : 'Submit check-in'}</button>
              </div>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
