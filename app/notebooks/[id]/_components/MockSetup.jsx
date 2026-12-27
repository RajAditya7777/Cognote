import { useState } from 'react';
import { ChevronDown, Plus, X } from 'lucide-react';
import { MAX_SECTIONS, PRESETS, QUESTION_TYPES, countOf, formatProblem, showMarks, totalOf } from '@/lib/practice';
import { Choice, INPUT, IconButton, MAIN_BUTTON, SyllabusField } from './parts';

const NUMBER = `${INPUT} h-11 px-1 text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`;
const rows = (sections) => sections.map((s, i) => ({ ...s, key: `${s.type}${i}` }));

/** The format of a paper: a ready one to start from, then each section the way the real exam has it. */
export default function MockSetup({ last, syllabus: known, sourceCount, onCreate }) {
  const presets = last ? [{ name: 'Same as last time', sections: last.sections, minutes: last.minutes }, ...PRESETS] : PRESETS;
  const [preset, setPreset] = useState(presets[0].name);
  const [sections, setSections] = useState(() => rows(presets[0].sections));
  const [minutes, setMinutes] = useState(presets[0].minutes ?? '');
  const [syllabus, setSyllabus] = useState(last?.syllabus || known || '');
  const [added, setAdded] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const choose = (name) => {
    const { sections: list, minutes: time } = presets.find((p) => p.name === name);
    setPreset(name);
    setSections(rows(list));
    setMinutes(time ?? '');
  };
  const change = (key, values) => {
    setPreset('');
    setSections((list) => list.map((s) => (s.key === key ? { ...s, ...values } : s)));
  };
  const add = () => {
    const type = Object.keys(QUESTION_TYPES).find((t) => !sections.some((s) => s.type === t)) ?? 'short';
    const { count, marks } = QUESTION_TYPES[type];
    setPreset('');
    setAdded(added + 1);
    setSections([...sections, { key: `new${added}`, type, count, marks }]);
  };

  const filled = sections.map(({ type, count, marks }) => ({ type, count: Number(count), marks: Number(marks) }));
  const submit = async (e) => {
    e.preventDefault();
    const problem = formatProblem(filled);
    if (problem) return setError(problem);
    setError('');
    setBusy(true);
    try {
      await onCreate({ sections: filled, minutes: Number(minutes) || null, syllabus });
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <div className="space-y-6">
        <div>
          <p className="mb-3 text-pretty text-sm leading-relaxed text-white/60">Set it up like your real exam, or start from one of these.</p>
          <Choice label="Ready formats" options={presets.map((p) => [p.name, p.name])} value={preset} onChange={choose} />
        </div>

        <fieldset>
          <legend className="sr-only">Sections</legend>
          <div aria-hidden="true" className="mb-2 grid grid-cols-[1fr_3.25rem_3.25rem_2.25rem] gap-1.5 text-[13px] sm:grid-cols-[1fr_4rem_4rem_2.25rem] text-white/50"><span>Section</span><span className="text-center">Count</span><span className="text-center">Marks</span></div>
          <ul className="space-y-1.5">
            {sections.map((s, i) => (
              <li key={s.key} className="grid grid-cols-[1fr_3.25rem_3.25rem_2.25rem] items-center gap-1.5 sm:grid-cols-[1fr_4rem_4rem_2.25rem]">
                <span className="relative min-w-0">
                <select aria-label={`Type of section ${i + 1}`} value={s.type} onChange={(e) => change(s.key, { type: e.target.value, count: QUESTION_TYPES[e.target.value].count, marks: QUESTION_TYPES[e.target.value].marks })} className={`${INPUT} h-11 cursor-pointer appearance-none truncate pr-8 max-sm:px-3 max-sm:pr-7`}>
                  {Object.entries(QUESTION_TYPES).map(([type, { label }]) => <option key={type} value={type} className="bg-raised">{label}</option>)}
                </select>
                <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-3.5 max-sm:right-2 size-4 text-white/45" />
                </span>
                <input type="number" inputMode="numeric" required min={1} max={50} aria-label={`Questions in section ${i + 1}`} value={s.count} onChange={(e) => change(s.key, { count: e.target.value })} className={NUMBER} />
                <input type="number" inputMode="decimal" required min={0.5} max={20} step={0.5} aria-label={`Marks for each question in section ${i + 1}`} value={s.marks} onChange={(e) => change(s.key, { marks: e.target.value })} className={NUMBER} />
                <IconButton label={`Remove section ${i + 1}`} disabled={sections.length === 1} onClick={() => { setPreset(''); setSections(sections.filter((x) => x !== s)); }}><X className="size-4" /></IconButton>
              </li>
            ))}
          </ul>
          {sections.length < MAX_SECTIONS && <button type="button" onClick={add} className="mt-2 flex h-10 cursor-pointer items-center gap-2 rounded-full pr-3 text-sm text-lilac outline-none hover:text-white focus-visible:outline-2 focus-visible:outline-lilac"><Plus className="size-4" />Add a section</button>}
        </fieldset>

        <label className="flex items-center justify-between gap-4">
          <span className="text-sm text-white/70">Minutes<span className="block text-[13px] text-white/45">Leave empty for no timer</span></span>
          <input type="number" inputMode="numeric" min={5} max={300} value={minutes} onChange={(e) => setMinutes(e.target.value)} className={`${NUMBER} max-w-20`} />
        </label>

        <SyllabusField value={syllabus} onChange={setSyllabus} hint="Questions stay within it." />
      </div>
      {error && <p role="alert" className="pt-4 text-sm text-red-300">{error}</p>}
      <div className="flex items-center justify-between gap-3 pt-6">
        <p className="min-w-0 text-[13px] leading-snug text-white/55">{countOf(filled)} questions, {showMarks(totalOf(filled))} marks<span className="block text-white/40">from {sourceCount === 1 ? 'your PDF' : `${sourceCount} PDFs`}</span></p>
        <button type="submit" disabled={busy} className={MAIN_BUTTON}>Make the paper</button>
      </div>
    </form>
  );
}
