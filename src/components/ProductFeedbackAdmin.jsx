import {useEffect, useState} from 'react';
import {api} from '../api/client';
import {reasonLabels} from './ProductFeedbackPrompt';

export default function ProductFeedbackAdmin() {
  const [data,setData]=useState({answers:[],requests:[]}),[question,setQuestion]=useState('What would make FamilyTrack more useful for your family?');
  const [targetEmail,setTargetEmail]=useState(''),[audience,setAudience]=useState('all'),[filter,setFilter]=useState('all');
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  async function load() {
    setBusy(true);setError('');
    try {setData(await api.adminProductFeedback());}
    catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  useEffect(()=>{load();},[]);
  async function publish(event) {
    event.preventDefault();setBusy(true);setError('');setNotice('');
    try {
      await api.adminRequestFeedback({question,targetEmail:audience==='one'?targetEmail:''});
      setNotice('Feedback request is live. Families will see the optional prompt when they next use FamilyTrack.');
      await load();
    } catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  async function stop(id) {
    setBusy(true);setError('');
    try {await api.adminSetFeedbackRequest(id,false);await load();}
    catch(e) {setError(e.message);}
    finally {setBusy(false);}
  }
  const responses=data.answers.filter(item=>!item.dismissed);
  const filtered=responses.filter(item=>filter==='all'||item.kind===filter);
  return <section className="mt-4 space-y-4" aria-labelledby="feedback-admin-title">
    <div className="rounded-2xl border border-indigo-100 bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 id="feedback-admin-title" className="text-xl font-black">Family feedback</h2><p className="mt-1 text-sm text-slate-600">Cancellation reasons and suggestions, separate from issue reports.</p></div><button type="button" disabled={busy} className="rounded-xl border px-4 py-3 font-bold disabled:opacity-40" onClick={load}>Refresh feedback</button></div>
      {error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}{notice && <p role="status" className="mt-3 text-emerald-800">{notice}</p>}
      <form onSubmit={publish} className="mt-5 space-y-3 rounded-2xl bg-indigo-50 p-4"><h3 className="font-bold">Request feedback</h3>
        <label className="block text-sm font-bold">Your question<textarea maxLength={300} required value={question} onChange={e=>setQuestion(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border p-3 font-normal"/></label>
        <label className="block text-sm font-bold">Who should see it?<select className="mt-1 w-full rounded-xl border bg-white p-3" value={audience} onChange={e=>setAudience(e.target.value)}><option value="all">All family accounts</option><option value="one">One account by email</option></select></label>
        {audience==='one' && <label className="block text-sm font-bold">Account email<input type="email" required maxLength={254} value={targetEmail} onChange={e=>setTargetEmail(e.target.value)} className="mt-1 w-full rounded-xl border p-3"/></label>}
        <p className="text-sm text-slate-600">An optional in-app prompt, available for 30 days. Each request is shown once per account, with a seven-day gap between general requests. Cancellation questions are separate.</p>
        <button type="submit" disabled={busy||!question.trim()} className="rounded-xl bg-indigo-700 px-5 py-3 font-bold text-white disabled:opacity-40">{busy?'Working…':'Publish feedback request'}</button>
      </form>
    </div>
    <div className="rounded-2xl border bg-white p-5"><h3 className="font-bold">Recent requests</h3>{!data.requests.length && <p className="mt-2 text-sm text-slate-600">No requests yet.</p>}<ul className="mt-3 space-y-3">{data.requests.map(item=><li key={item.id} className="rounded-xl border p-3"><p className="font-semibold">{item.question}</p><p className="mt-1 text-sm text-slate-500">{item.targetEmail||'All family accounts'} · {new Date(item.createdAt).toLocaleString()} · {item.active && Date.now()-Date.parse(item.createdAt)<30*86400000?'Active':'Closed'}</p>{item.active && <button type="button" disabled={busy} onClick={()=>stop(item.id)} className="mt-2 text-sm font-bold text-rose-700 underline">Stop this request</button>}</li>)}</ul></div>
    <div className="rounded-2xl border bg-white p-5"><div className="flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">Responses ({responses.length})</h3><label className="text-sm">Show<select className="ml-2 rounded-xl border p-2" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">All feedback</option><option value="cancellation">Cancellation reasons</option><option value="request">Requested feedback</option></select></label></div>
      <p className="mt-2 text-sm text-slate-500">{data.answers.filter(item=>item.dismissed).length} prompts declined. Showing the latest 200 records.</p>
      <div className="mt-4 space-y-3">{!filtered.length && <p className="text-sm text-slate-600">No responses in this view yet.</p>}{filtered.map(item=><article key={item.id} className="rounded-2xl border border-slate-200 p-4"><div className="flex flex-wrap justify-between gap-2"><p className="font-bold">{item.fullName||item.email}</p><span className="text-xs font-semibold text-slate-500">{item.kind==='cancellation'?'Cancellation':'Suggestion'} · {new Date(item.createdAt).toLocaleString()}</span></div><p className="mt-1 text-sm text-slate-500">{item.email}</p><p className="mt-3 text-sm font-semibold">{item.question}</p>{item.reason && <p className="mt-2 font-bold text-indigo-800">{reasonLabels[item.reason]||item.reason}</p>}{item.message && <p className="mt-2 whitespace-pre-wrap break-words text-slate-700">{item.message}</p>}</article>)}</div>
    </div>
  </section>;
}
