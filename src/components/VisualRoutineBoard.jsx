import {useState} from 'react';
import {api} from '../api/client';
import {moveRoutineCard, routinePictures, starterRoutine} from '../visualRoutines';
import useDialog from './useDialog';

const button = 'rounded-xl border border-slate-300 bg-white px-4 py-3 font-bold text-slate-700 disabled:opacity-40';
export default function VisualRoutineBoard({familyId, childId, childName, canChange}) {
  const [open,setOpen] = useState(false), [routine,setRoutine] = useState(null), [draft,setDraft] = useState([]);
  const [editing,setEditing] = useState(false), [busy,setBusy] = useState(false), [error,setError] = useState('');
  const dialog = useDialog(open, () => setOpen(false));
  async function load() {
    setBusy(true);setError('');
    try {setRoutine(await api.visualRoutine(familyId,childId));}
    catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  async function save(steps, currentIndex) {
    setBusy(true);setError('');
    try {
      const saved=await api.saveVisualRoutine(familyId,childId,{steps,currentIndex,expectedVersion:routine.version});
      setRoutine(saved);setEditing(false);
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  const steps=routine?.steps || [], index=routine?.currentIndex || 0;
  const picture=(step, size='text-6xl') => <span aria-hidden="true" className={size}>{routinePictures[step.icon]?.symbol || '⭐'}</span>;
  return <>
    <button type="button" onClick={()=>{setOpen(true);setEditing(false);setRoutine(null);load();}} className="w-full rounded-3xl border border-violet-200 bg-violet-50 p-5 text-left shadow-sm">
      <span className="text-3xl" aria-hidden="true">🧸</span><h2 className="mt-2 text-lg font-black text-violet-950">Visual routine</h2>
      <p className="mt-1 text-sm text-violet-800">Show what is happening now and next.</p>
    </button>
    {open && <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-3">
      <section ref={dialog} role="dialog" aria-modal="true" aria-labelledby="routine-title" tabIndex={-1} className="max-h-[94vh] w-full max-w-3xl overflow-auto rounded-3xl bg-white p-5 text-slate-900 shadow-xl">
        <div className="flex items-start justify-between gap-3"><div><h2 id="routine-title" className="text-xl font-black">{childName}'s routine</h2><p className="mt-1 text-sm text-slate-600">A calm picture guide, at your child's pace.</p></div><button type="button" onClick={()=>setOpen(false)} className={button}>Close</button></div>
        {error && <div role="alert" className="my-3 rounded-xl bg-rose-50 p-3 text-rose-800">{error}<button type="button" disabled={busy} onClick={()=>{setEditing(false);load();}} className="ml-3 font-bold underline">Reload routine</button></div>}
        {busy && <p role="status" className="my-4">Loading or saving routine…</p>}
        {routine && !editing && <>
          {!steps.length ? <div className="my-6 rounded-2xl bg-slate-50 p-5"><p>No routine cards yet.</p>{canChange && <button type="button" disabled={busy} className={`${button} mt-3`} onClick={()=>{setDraft(starterRoutine.map(step=>({...step})));setEditing(true);}}>Create routine cards</button>}</div> : index >= steps.length ? <div className="my-8 text-center"><span className="text-6xl" aria-hidden="true">⭐</span><h3 className="mt-4 text-3xl font-bold">All finished</h3></div> : <div className="my-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {[['Now',steps[index]],['Next',steps[index+1]]].map(([label,step])=><article key={label} className={`rounded-3xl border p-6 text-center ${label==='Now'?'border-violet-300 bg-violet-50':'border-slate-200 bg-slate-50'}`}><h3 className="mb-5 text-xl font-bold">{label}</h3>{step ? <>{picture(step,'text-8xl')}<p className="mt-6 break-words text-3xl font-bold">{step.label}</p></> : <p className="py-8 text-2xl">All finished</p>}</article>)}
          </div>}
          {!!steps.length && <>
            <p className="mb-3 text-center text-sm text-slate-500" aria-live="polite">{Math.min(index+1,steps.length)} of {steps.length} cards</p>
            <div className="flex flex-wrap justify-center gap-3">{canChange && <>
              {index>0 && <button type="button" disabled={busy} className={button} onClick={()=>save(steps,index-1)}>Back one card</button>}
              {index<steps.length && <button type="button" disabled={busy} className="rounded-xl bg-violet-700 px-6 py-3 text-lg font-bold text-white disabled:opacity-40" onClick={()=>save(steps,index+1)}>Finished — next card</button>}
              <button type="button" disabled={busy} className={button} onClick={()=>save(steps,0)}>Start again</button>
              <button type="button" disabled={busy} className={button} onClick={()=>{setDraft(steps.map(step=>({...step})));setEditing(true);}}>Edit cards</button>
            </>}</div>
            <details className="mt-5"><summary className="cursor-pointer text-sm font-semibold">See the whole routine</summary><ol className="mt-3 flex flex-wrap gap-2">{steps.map((step,i)=><li key={i} className={`rounded-xl border p-3 ${i===index?'border-violet-500 bg-violet-50':'border-slate-200'}`}>{picture(step,'mr-2 text-2xl')}{step.label}</li>)}</ol></details>
          </>}
        </>}
        {editing && <form onSubmit={event=>{event.preventDefault();save(draft,0);}} className="mt-5 space-y-3">
          <p className="text-sm text-slate-600">Choose pictures and use words your child knows. Saving starts the routine from the first card.</p>
          {draft.map((step,i)=><fieldset key={i} disabled={busy} className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 p-3"><legend className="px-1 text-xs font-bold">Card {i+1}</legend>
            <select aria-label={`Picture for card ${i+1}`} className="max-w-full rounded-xl border p-3" value={step.icon} onChange={e=>setDraft(draft.map((s,j)=>j===i?{...s,icon:e.target.value}:s))}>{Object.entries(routinePictures).map(([key,value])=><option key={key} value={key}>{value.symbol} {value.label}</option>)}</select>
            <input aria-label={`Words for card ${i+1}`} required maxLength={60} value={step.label} onChange={e=>setDraft(draft.map((s,j)=>j===i?{...s,label:e.target.value}:s))} className="min-w-0 flex-1 rounded-xl border p-3"/>
            <button type="button" className={button} disabled={i===0} aria-label={`Move card ${i+1} up`} onClick={()=>setDraft(moveRoutineCard(draft,i,i-1))}>↑</button><button type="button" className={button} disabled={i===draft.length-1} aria-label={`Move card ${i+1} down`} onClick={()=>setDraft(moveRoutineCard(draft,i,i+1))}>↓</button>
            <button type="button" className={button} onClick={()=>setDraft(draft.filter((_,j)=>j!==i))}>Remove</button>
          </fieldset>)}
          <div className="flex flex-wrap gap-3"><button type="button" className={button} disabled={busy||draft.length>=12} onClick={()=>setDraft([...draft,{icon:'play',label:'Play'}])}>Add card</button><button type="submit" disabled={busy} className="rounded-xl bg-violet-700 px-5 py-3 font-bold text-white disabled:opacity-40">Save routine</button><button type="button" disabled={busy} className={button} onClick={()=>setEditing(false)}>Cancel edits</button></div>
        </form>}
        <p className="mt-5 text-xs text-slate-500">Moving through cards does not record food, drinks or medication in the diary.</p>
      </section>
    </div>}
  </>;
}
