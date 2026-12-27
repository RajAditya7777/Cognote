import { useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Flag, Pencil } from 'lucide-react';
import { api, patientApi } from '@/lib/client-api';
import { LONGEST_PLAN, addDays, dayOf, daysBetween } from '@/lib/practice';
import { Choice, INPUT, IconButton, MAIN_BUTTON, QUIET_BUTTON, StudyPanel, SyllabusField, Working } from './parts';

const TITLE = 'Study planner';
const TIMES = [[30, '30 min'], [60, '1 hour'], [120, '2 hours'], [180, '3 hours'], [300, '5 hours'], [480, '8 hours']];
const LEVEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

const length = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`);
const dateOf = (day, options) => new Date(`${day}T12:00`).toLocaleDateString(undefined, options);
const dayName = (day, today) => ({ [today]: 'Today', [addDays(today, 1)]: 'Tomorrow' })[day] ?? dateOf(day, { weekday: 'long', day: 'numeric', month: 'short' });

function countdown(days) {
  if (days <= 0) return 'Your exam is today';
  return days === 1 ? 'Your exam is tomorrow' : `${days} days to your exam`;
}

function Setup({ plan, sourceCount, onMake, onBack }) {
  const today = dayOf();
  const upcoming = plan && plan.exam >= today;
  const [exam, setExam] = useState(upcoming ? plan.exam : '');
  const [minutes, setMinutes] = useState(plan?.minutes ?? 120);
  const [syllabus, setSyllabus] = useState(plan?.syllabus ?? '');
  const days = exam && exam >= today ? Math.max(1, daysBetween(today, exam)) : 0;
  return (
    <form onSubmit={(e) => { e.preventDefault(); onMake({ exam, minutes, syllabus }); }} className="flex min-h-0 flex-1 flex-col">
      <div className="panel-in min-h-0 flex-1 space-y-7 overflow-y-auto pb-4 pr-1">
        <p className="text-pretty text-sm leading-relaxed text-white/60">Say when your exam is and how much time you have. You get a plan for each day, with what matters most first if time is short.</p>
        <label className="block">
          <span className="mb-2 block text-sm text-white/70">When is your exam?</span>
          <input type="date" required min={today} max={addDays(today, LONGEST_PLAN)} value={exam} onChange={(e) => setExam(e.target.value)} className={`${INPUT} h-12 [color-scheme:dark]`} />
        </label>
        <div>
          <p className="mb-2.5 text-sm text-white/70">How long can you study {days === 1 ? 'before it' : 'each day'}?</p>
          <Choice label="Study time" options={TIMES} value={minutes} onChange={setMinutes} />
        </div>
        <SyllabusField value={syllabus} onChange={setSyllabus} hint="The plan follows it. Without one, it covers your PDFs." />
        {plan && <p className="text-[13px] leading-relaxed text-white/45">A new plan replaces the old one, with everything ticked off in it.</p>}
      </div>
      <div className="flex shrink-0 items-center justify-between gap-3 pt-4">
        {onBack ? <button type="button" onClick={onBack} className={`${QUIET_BUTTON} -ml-3`}>Back</button> : <p className="text-[13px] text-white/45">From {sourceCount === 1 ? 'your PDF' : `${sourceCount} PDFs`}</p>}
        <button type="submit" disabled={!days} className={MAIN_BUTTON}>Make my plan</button>
      </div>
    </form>
  );
}

const LEVEL_TONE = { easy: 'bg-emerald-300/12 text-emerald-300', medium: 'bg-amber-300/12 text-amber-300', hard: 'bg-red-400/14 text-red-300' };
const Level = ({ level }) => <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${LEVEL_TONE[level]}`}>{LEVEL[level]}</span>;

function Task({ task, topic, done, onTick, onOpen }) {
  const learn = task.kind === 'learn';
  const name = {
    learn: topic?.name,
    explain: `Explain back: ${topic?.name}`,
    revise: 'Revise your cards',
    mock: 'Take a mock',
  }[task.kind];
  const facts = [length(task.minutes), task.part && `part ${task.part[0]} of ${task.part[1]}`, learn && topic.importance === 'high' && 'important'].filter(Boolean).join(', ');
  return (
    <li className={`flex items-start rounded-2xl transition-colors ${done ? 'bg-white/[0.025]' : 'bg-white/[0.05] hover:bg-white/[0.075]'}`}>
      <button type="button" role="checkbox" aria-checked={done} aria-label={`Done: ${name}`} onClick={() => onTick(task, !done)} className="group ml-1 mt-1 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-lilac">
        <span className={`grid size-[22px] place-items-center rounded-full border transition-colors ${done ? 'border-transparent bg-lilac text-ink' : 'border-white/30 group-hover:border-lilac'}`}>{done && <Check className="size-3.5" strokeWidth={3} />}</span>
      </button>
      <button type="button" onClick={() => onOpen(task, topic)} className="min-w-0 flex-1 cursor-pointer rounded-2xl py-3.5 pl-1 pr-4 text-left outline-none focus-visible:outline-2 focus-visible:outline-lilac">
        <span className="flex items-start gap-3">
          <span className={`min-w-0 flex-1 break-words text-[15px] leading-snug ${done ? 'text-white/45 line-through decoration-white/25' : 'text-white'}`}>{name}</span>
          {learn && <span className={done ? 'opacity-50' : ''}><Level level={topic.level} /></span>}
        </span>
        <span className="mt-1 block text-[13px] text-white/50">{facts}</span>
        {learn && topic.focus && !done && <span className="mt-1.5 block text-pretty text-[13px] leading-relaxed text-white/60">{topic.focus}</span>}
      </button>
    </li>
  );
}

/** One week of the plan at a time. Choosing a day shows what to do on it. */
function Week({ first, exam, today, chosen, stateOf, onChoose }) {
  const [page, setPage] = useState(() => Math.floor(daysBetween(first, chosen) / 7));
  const last = Math.floor(daysBetween(first, exam) / 7);
  const week = Array.from({ length: 7 }, (_, i) => addDays(first, page * 7 + i));
  return (
    <div>
      <div className="flex h-9 items-center justify-between">
        <h3 className="text-sm text-white/70">{dateOf(week[0], { month: 'long', year: 'numeric' })}</h3>
        {last > 0 && (
          <div className="flex">
            <IconButton label="Earlier week" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft className="size-4" /></IconButton>
            <IconButton label="Later week" disabled={page === last} onClick={() => setPage(page + 1)}><ChevronRight className="size-4" /></IconButton>
          </div>
        )}
      </div>
      <div role="group" aria-label="Days" className="mt-2 grid grid-cols-7 gap-1">
        {week.map((day) => {
          const state = stateOf(day); // 'none', 'open' or 'done'
          const isExam = day === exam;
          const on = day === chosen;
          return (
            <button
              key={day} type="button" disabled={day > exam} aria-pressed={on} aria-current={day === today ? 'date' : undefined} onClick={() => onChoose(day)}
              aria-label={`${dateOf(day, { weekday: 'long', day: 'numeric', month: 'long' })}${isExam ? ', your exam' : state === 'done' ? ', all done' : ''}`}
              className={`flex cursor-pointer flex-col items-center gap-1 rounded-2xl pb-2 pt-2.5 outline-none transition-colors focus-visible:outline-2 focus-visible:outline-lilac disabled:cursor-default disabled:opacity-25 ${on ? 'bg-lilac text-ink' : 'text-white hover:bg-white/7'}`}
            >
              <span className={`text-[11px] ${on ? 'text-ink/70' : day === today ? 'text-lilac' : 'text-white/50'}`}>{dateOf(day, { weekday: 'short' })}</span>
              <span className="text-[17px] font-medium tabular-nums leading-tight">{Number(day.slice(8))}</span>
              <span aria-hidden="true" className="grid h-3 place-items-center">
                {isExam ? <Flag className={`size-3 ${on ? '' : 'text-lilac'}`} strokeWidth={2.4} />
                  : state === 'done' ? <Check className={`size-3 ${on ? '' : 'text-lilac'}`} strokeWidth={3} />
                    : state === 'open' && <span className={`size-1 rounded-full ${on ? 'bg-ink/50' : 'bg-white/35'}`} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** What to study on each day until the exam. Each task opens the tool it needs. */
export default function PlannerPanel({ notebookId, plan, fileIds, sourceCount, onPlan, onAsk, onOpen, onClose }) {
  const today = dayOf();
  const [editing, setEditing] = useState(!plan || plan.exam < today);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [picked, setPicked] = useState(null); // the day that is shown, today at first
  const [ticks, setTicks] = useState({}); // shown at once, before the server has answered

  const run = async (kind, work) => {
    setBusy(kind);
    setError('');
    try {
      onPlan(await work());
      setEditing(false);
    } catch (e) {
      setError(e.message);
    }
    setBusy('');
  };
  const path = `/notebooks/${notebookId}/planner`;

  if (busy === 'make') return <StudyPanel title={TITLE} onClose={onClose}><Working detail="Finding the topics, and how hard and important each one is.">Making your plan</Working></StudyPanel>;
  if (editing || !plan) {
    return (
      <StudyPanel title={TITLE} onClose={onClose}>
        {error && <p role="alert" className="mb-3 text-sm text-red-300">{error}</p>}
        <Setup plan={plan} sourceCount={sourceCount} onBack={plan && plan.exam >= today ? () => { setError(''); setEditing(false); } : undefined} onMake={(form) => run('make', () => patientApi(path, { method: 'PUT', body: { ...form, today, fileIds } }))} />
      </StudyPanel>
    );
  }

  const { topics, days, left, tight, missing = [] } = plan.data;
  const byId = new Map(topics.map((t) => [t.id, t]));
  const isDone = (task) => ticks[task.id] ?? plan.data.done.includes(task.id);
  const tick = async (task, done) => {
    setTicks((now) => ({ ...now, [task.id]: done }));
    setError('');
    try {
      onPlan(await api(path, { method: 'PATCH', body: { task: task.id, done } }));
    } catch (e) {
      setError(e.message);
    }
    setTicks(({ [task.id]: _, ...rest }) => rest);
  };
  const open = (task, topic) => {
    if (task.kind === 'learn') onAsk(`Teach me ${topic.name}.${topic.focus ? ` ${topic.focus}` : ''}`);
    else onOpen({ explain: 'explain', revise: 'revision', mock: 'mock' }[task.kind], topic?.name);
  };

  const lessons = days.flatMap((d) => d.tasks).filter((t) => t.kind === 'learn');
  const learnt = lessons.filter(isDone).length;
  const behind = new Set(days.filter((d) => d.day < today).flatMap((d) => d.tasks).filter((t) => t.kind === 'learn' && !isDone(t)).map((t) => t.topic)).size;
  const byDay = new Map(days.map((d) => [d.day, d.tasks]));
  const first = days[0]?.day < today ? days[0].day : today;
  const chosen = picked && picked >= first && picked <= plan.exam ? picked : today;
  const tasks = byDay.get(chosen) ?? [];
  const minutes = tasks.reduce((sum, t) => sum + t.minutes, 0);
  const stateOf = (day) => {
    const own = byDay.get(day);
    return !own?.length ? 'none' : own.every(isDone) ? 'done' : 'open';
  };

  return (
    <StudyPanel title={TITLE} onClose={onClose} actions={<IconButton label="Change your plan" onClick={() => setEditing(true)}><Pencil className="size-4" /></IconButton>}>
      <div className="panel-in min-h-0 flex-1 overflow-y-auto pb-6 pr-1">
        <p className="text-2xl font-medium tracking-[-0.02em] text-white">{countdown(daysBetween(today, plan.exam))}</p>
        <div aria-hidden="true" className="mt-4 h-[3px] overflow-hidden rounded-full bg-white/10"><div className="h-full origin-left rounded-full bg-lilac transition-transform duration-500" style={{ transform: `scaleX(${lessons.length ? learnt / lessons.length : 0})` }} /></div>
        <p className="mt-2.5 text-[13px] text-white/50">{learnt} of {lessons.length} lessons done, {length(plan.minutes)} {days.length > 1 ? 'a day' : 'in all'}</p>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}

        {behind > 0 ? (
          <div className="mt-6 flex items-center gap-3 rounded-2xl bg-white/[0.045] py-3 pl-4 pr-3">
            <p className="min-w-0 flex-1 text-pretty text-sm leading-relaxed text-white/75">{behind === 1 ? 'One topic is' : `${behind} topics are`} left from earlier days.</p>
            <button type="button" disabled={Boolean(busy)} onClick={() => run('replan', () => api(path, { method: 'PATCH', body: { replan: true, today } }))} className="h-9 shrink-0 cursor-pointer rounded-full bg-white px-4 text-sm font-medium text-black outline-none hover:bg-white/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac disabled:opacity-50">Fit them in</button>
          </div>
        ) : tight && <p className="mt-5 text-pretty text-sm leading-relaxed text-white/65">Time is short, so this plan keeps to what matters most.</p>}

        {missing.length > 0 && <p className="mt-5 text-pretty text-sm leading-relaxed text-white/65">Your PDFs say nothing about <span className="text-white">{missing.join(', ')}</span>. Add notes on {missing.length === 1 ? 'it' : 'them'} so you do not miss marks.</p>}

        <div className="mt-7"><Week key={`${first}-${plan.exam}`} first={first} exam={plan.exam} today={today} chosen={chosen} stateOf={stateOf} onChoose={setPicked} /></div>
        <section key={chosen} className="panel-in mt-6">
          <div className="mb-3 flex items-baseline justify-between gap-3">
            <h3 className="text-[17px] font-medium text-white">{dayName(chosen, today)}</h3>
            {tasks.length > 0 && <span className="shrink-0 text-[13px] text-white/50">{stateOf(chosen) === 'done' ? 'All done' : length(minutes)}</span>}
          </div>
          {tasks.length > 0 && <ul className="space-y-2">{tasks.map((t) => <Task key={t.id} task={t} topic={byId.get(t.topic)} done={isDone(t)} onTick={tick} onOpen={open} />)}</ul>}
          {chosen === plan.exam ? <p className={`text-sm text-white/60 ${tasks.length ? 'mt-4' : ''}`}>This is your exam day. Good luck.</p> : !tasks.length && <p className="text-sm text-white/60">Nothing planned. Take a rest.</p>}
        </section>

        {left.length > 0 && (
          <section className="mt-8 border-t border-white/8 pt-6">
            <h3 className="text-[13px] text-white/50">Only if you have time</h3>
            <ul className="mt-2">
              {left.map((id) => byId.get(id)).map((t) => <li key={t.id}><button type="button" onClick={() => open({ kind: 'learn' }, t)} className="flex w-full cursor-pointer items-center gap-3 rounded-lg py-2.5 text-left text-[15px] text-white/70 outline-none hover:text-white focus-visible:outline-2 focus-visible:outline-lilac"><span className="min-w-0 flex-1">{t.name}</span><Level level={t.level} /></button></li>)}
            </ul>
          </section>
        )}
      </div>
    </StudyPanel>
  );
}
