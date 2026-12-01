import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Check, CircleCheck, GraduationCap, HeartHandshake, Sprout, UserRound } from 'lucide-react';

import { sections } from '@/lib/check-in-fields';

const stepIcons = [UserRound, GraduationCap, HeartHandshake];
const fullWidth = new Set(['consent', 'address', 'reasons']);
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
    setChecked(false);
    window.scrollTo(0, 0);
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
      } catch {
        setError('We could not save your check-in. Your answers are still here. Please try again.');
      } finally {
        setBusy(false);
      }
    }
  }

  return (
    <main className="min-h-screen bg-[#eef3ee] px-4 py-5 sm:px-8 sm:py-10 text-[#17382c]">
      <div className="mx-auto max-w-4xl space-y-5">
        <Link to="/" className="inline-flex items-center gap-3 rounded-xl text-lg font-bold hover:underline"><span className="rounded-xl bg-white p-2 shadow-sm"><Sprout aria-hidden="true" size={22} /></span> LifeGen Youth Welfare</Link>
        <header className="rounded-3xl bg-gradient-to-br from-[#17382c] to-[#285842] p-6 text-white shadow-sm sm:p-10">
          <h1 className="text-3xl font-bold sm:text-4xl">Youth Welfare Check-in</h1>
          <p className="mt-3 max-w-xl leading-relaxed text-[#e0eee1]">Tell us how you’re doing so LifeGen leaders can support your personal, academic, and spiritual growth.</p>
        </header>
        <p className="rounded-xl bg-[#e4efe4] px-4 py-3 text-sm font-semibold">Your answers are collected for LifeGen welfare and follow-up.</p>
        <ol aria-label="Form progress" className="grid grid-cols-3 gap-2 sm:gap-3">
          {sections.map(({ title }, index) => {
            const Icon = index < step ? Check : stepIcons[index];
            return (
              <li key={title} aria-current={index === step ? 'step' : undefined} className={'flex min-w-0 flex-col items-start gap-2 rounded-xl border px-2.5 py-3 text-sm leading-tight sm:flex-row sm:items-center sm:gap-3 sm:px-4 ' + (index === step ? 'border-[#24543f] bg-[#24543f] font-bold text-white' : 'border-[#ccd9ce] bg-white text-[#264638]')}>
                <Icon aria-hidden="true" size={19} className="shrink-0" />
                <span className="break-words">{title}</span>
              </li>
            );
          })}
        </ol>
        {checked ? <p role="status" className="flex items-center gap-3 rounded-xl bg-white p-6"><CircleCheck aria-hidden="true" /> Your check-in was received.</p> : <form key={step} onSubmit={next} autoComplete="off" className="space-y-6 rounded-3xl border border-[#dce6dc] bg-white p-5 shadow-sm sm:p-9">
          <div>
            <h2 id="step-title" tabIndex={-1} className="text-2xl font-bold">{section.title}</h2>
            <p className="mt-2 text-sm text-[#476456]">Step {step + 1} of {sections.length}. Fields marked * are required.</p>
          </div>
          <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
          {section.fields.map(field => {
            const value = answers[field.name]?.[0] ?? '';
            const label = field.label + (field.required ? ' *' : '');
            if (field.type === 'checks') return (
              <fieldset key={field.name} className="space-y-2 sm:col-span-2">
                <legend className="font-semibold">{label}</legend>
                {field.options?.map(option => <label key={option} className="flex items-start gap-3 cursor-pointer rounded-xl border border-[#dce6dc] bg-[#fafcf9] p-3 transition hover:border-[#8ca895] has-[:checked]:border-[#24543f] has-[:checked]:bg-[#e4efe4]">
                  <input type="checkbox" name={field.name} value={option} required={field.required} defaultChecked={answers[field.name]?.includes(option)} className="mt-1 h-4 w-4 accent-[#24543f]" />{option}
                </label>)}
              </fieldset>
            );
            return (
              <label key={field.name} className={'block font-semibold ' + (fullWidth.has(field.name) ? 'sm:col-span-2' : '')}>
                {label}
                {field.options ? <select name={field.name} required={field.required} defaultValue={value} className={control}>
                  <option value="">Select an answer</option>
                  {field.options.map(option => <option key={option}>{option}</option>)}
                </select> : field.type === 'textarea' ? <textarea name={field.name} required={field.required} defaultValue={value} rows={3} className={control} /> :
                  <input name={field.name} type={field.type ?? 'text'} min={field.type === 'number' ? 0 : undefined} required={field.required} defaultValue={value} className={control} />}
              </label>
            );
          })}
          </div>
          {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-900">{error}</p>}
          <div className="flex flex-wrap justify-between gap-3 border-t border-[#dce6dc] pt-5">
            <button type="button" onClick={event => {
              const previous = new FormData(event.currentTarget.form!);
              setAnswers(current => ({ ...current, ...Object.fromEntries(section.fields.map(field => [field.name, previous.getAll(field.name).map(String)])) }));
              goTo(step - 1);
            }} disabled={step === 0 || busy} className="rounded-xl border border-[#b8cabe] px-5 py-3 font-semibold disabled:invisible">Back</button>
            <button type="submit" disabled={busy} className="rounded-xl bg-[#24543f] px-5 py-3 font-semibold text-white hover:bg-[#17382c]">{step < sections.length - 1 ? 'Continue' : busy ? 'Sending…' : 'Submit check-in'}</button>
          </div>
        </form>}
      </div>
    </main>
  );
}
