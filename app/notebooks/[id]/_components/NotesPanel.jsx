import { useState } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import Answer from './Answer';
import { IconButton, StudyPanel } from './parts';

const LONG = 420; // characters shown before "Show all"

function Editor({ initial = '', label, onSave, onCancel }) {
  const [text, setText] = useState(initial);
  const [busy, setBusy] = useState(false);
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    if (await onSave(text.trim())) setText('');
    setBusy(false);
  };
  return (
    <form onSubmit={save} className="rounded-2xl border border-white/10 bg-raised transition-colors focus-within:border-white/20">
      <textarea value={text} rows={initial ? 6 : 2} maxLength={10_000} aria-label={label} placeholder={label} onChange={(e) => setText(e.target.value)} className="block max-h-72 w-full resize-none bg-transparent px-4 pt-3 text-base leading-relaxed text-white outline-none [field-sizing:content] placeholder:text-white/40 lg:text-sm" />
      <div className="flex justify-end gap-1 p-2">
        {onCancel && <button type="button" onClick={onCancel} className="h-9 cursor-pointer rounded-full px-4 text-sm text-white/65 hover:text-white">Cancel</button>}
        <button type="submit" disabled={busy || !text.trim()} className="h-9 cursor-pointer rounded-full bg-white px-4 text-sm font-medium text-black transition-colors hover:bg-white/85 disabled:cursor-default disabled:bg-white/12 disabled:text-white/40">Save</button>
      </div>
    </form>
  );
}

function Note({ note, onCite, onEdit, onDelete }) {
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState(false);
  const long = note.content.length > LONG || note.content.includes('```diagram');
  if (editing) {
    return (
      <li>
        <Editor
          initial={note.content}
          label="Edit your note"
          onCancel={() => setEditing(false)}
          onSave={async (text) => { if (await onEdit(note, text)) setEditing(false); }}
        />
      </li>
    );
  }
  return (
    <li className="rounded-2xl bg-white/[0.045] p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          {note.title && <h3 className="line-clamp-2 break-words text-[15px] font-medium leading-snug text-white">{note.title}</h3>}
          <p className="mt-0.5 text-xs text-white/45">{note.messageId ? 'Saved answer' : 'Your note'}, {new Date(note.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</p>
        </div>
        <div className="-mr-2 -mt-1.5 flex">
          {!note.messageId && <IconButton label="Edit note" onClick={() => setEditing(true)}><Pencil className="size-[15px]" /></IconButton>}
          <IconButton label="Delete note" danger onClick={() => onDelete(note)}><Trash2 className="size-[15px]" /></IconButton>
        </div>
      </div>
      {/* Hidden parts of a folded note must not take the keyboard focus. */}
      <div inert={long && !all} className={`mt-3 text-white/80 ${note.messageId ? '' : '[&_p]:whitespace-pre-wrap'} ${long && !all ? 'max-h-36 overflow-hidden [mask-image:linear-gradient(#000_55%,transparent)]' : ''}`}>
        <Answer content={note.content} citations={note.citations} onCite={onCite} />
      </div>
      {long && <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-2 cursor-pointer text-sm text-lilac hover:text-white">{all ? 'Show less' : 'Show all'}</button>}
    </li>
  );
}

/** Answers saved from the chat or the voice board, and notes the person wrote. */
export default function NotesPanel({ notes, onAdd, onEdit, onDelete, onCite, onClose }) {
  return (
    <StudyPanel title="Notes" onClose={onClose}>
      <div className="min-h-0 flex-1 overflow-y-auto pb-6 pr-1">
        <Editor label="Write a note" onSave={onAdd} />
        <ul className="mt-4 space-y-3">
          {notes.map((note) => <Note key={note.id} note={note} onCite={onCite} onEdit={onEdit} onDelete={onDelete} />)}
        </ul>
        {!notes.length && <p className="px-6 pt-10 text-center text-sm leading-relaxed text-white/50">To keep an answer, press the bookmark under it. Voice answers can be saved too.</p>}
      </div>
    </StudyPanel>
  );
}
