import {useEffect, useRef, useState} from 'react';
import {api} from '../api/client';
import useDialog from './useDialog';

export const reasonLabels = {
  cost:'Cost', not_using:'Not using it enough', missing_features:'Missing a feature',
  difficult_to_use:'Difficult to use', technical_problems:'Technical problems',
  needs_changed:'Our needs have changed', other:'Something else',
};
export default function ProductFeedbackPrompt({userId, isAdmin}) {
  const [prompt,setPrompt]=useState(null),[reason,setReason]=useState(''),[message,setMessage]=useState('');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[thanks,setThanks]=useState(false);
  const offered = useRef(false);
  async function dismiss() {
    const current=prompt;setPrompt(null);setError('');
    // Closing is always allowed, including while offline. A successful receipt
    // prevents this prompt returning on another device or next sign-in.
    if(current) await api.answerFeedback({key:current.key,dismissed:true}).catch(()=>{});
  }
  const dialog=useDialog(Boolean(prompt),dismiss);
  useEffect(()=>{
    if(isAdmin) return;
    let active=true;
    const load=async()=>{
      if(offered.current || document.visibilityState==='hidden' || document.querySelector('[role="dialog"]')) return;
      try {
        const prompts=await api.feedbackPrompts();
        if(active && prompts?.[0] && !offered.current && !document.querySelector('[role="dialog"]')) {
          offered.current=true;setPrompt(prompts[0]);
        }
      } catch { /* An unavailable feedback service never blocks the app. */ }
    };
    const initial=setTimeout(load,6000);
    window.addEventListener('focus',load);
    document.addEventListener('visibilitychange',load);
    return()=>{active=false;clearTimeout(initial);window.removeEventListener('focus',load);document.removeEventListener('visibilitychange',load);};
  },[userId,isAdmin]);
  async function submit(event) {
    event.preventDefault();setBusy(true);setError('');
    try {await api.answerFeedback({key:prompt.key,reason,message});setPrompt(null);setThanks(true);}
    catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  if(!prompt) return thanks ? <div role="status" className="fixed bottom-24 left-4 right-4 z-[110] rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-950 shadow-lg sm:left-auto sm:max-w-sm">Thanks — your feedback has been sent.<button type="button" onClick={()=>setThanks(false)} className="ml-3 font-bold underline">Close</button></div> : null;
  return <div data-feedback-ui="true" className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/40 p-4">
    <form ref={dialog} onSubmit={submit} role="dialog" aria-modal="true" aria-labelledby="product-feedback-title" tabIndex={-1} className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-3xl bg-white p-6 shadow-xl">
      <div className="flex items-start justify-between gap-3"><h2 id="product-feedback-title" className="text-xl font-black text-slate-950">{prompt.title}</h2><button type="button" onClick={dismiss} className="rounded-xl border px-3 py-2 font-bold">Close</button></div>
      <p className="mt-3 text-sm text-slate-600">This is optional. Your feedback goes to the FamilyTrack team.</p>
      {prompt.kind==='cancellation' && <label className="mt-4 block text-sm font-bold">What was the main reason?<select className="mt-2 w-full rounded-xl border border-slate-300 bg-white p-3" value={reason} onChange={e=>setReason(e.target.value)}><option value="">Choose a reason (optional)</option>{Object.entries(reasonLabels).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>}
      <label className="mt-4 block text-sm font-bold">{prompt.question}<textarea rows={4} maxLength={3000} className="mt-2 w-full rounded-xl border border-slate-300 p-3 font-normal" placeholder="Your suggestions (optional)" value={message} onChange={e=>setMessage(e.target.value)}/></label>
      {error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}
      <div className="mt-5 flex flex-wrap gap-3"><button type="submit" disabled={busy||(!reason&&!message.trim())} className="rounded-xl bg-indigo-700 px-5 py-3 font-bold text-white disabled:opacity-40">{busy?'Sending…':'Send feedback'}</button><button type="button" onClick={dismiss} className="rounded-xl border border-slate-300 px-5 py-3 font-bold text-slate-700">Not now</button></div>
    </form>
  </div>;
}
