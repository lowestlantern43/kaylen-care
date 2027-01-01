import {useEffect,useState} from 'react';
import {api} from '../api/client';
import ReminderActionDialog from './ReminderActionDialog';
import {medicationActivityReminders} from '../nativeLiveActivities';

export default function ReminderManager({familyId,childId,profileName,entries,medicines,initial,onClose,onSaved}) {
 const [controls,setControls]=useState(null),[selected,setSelected]=useState(initial),[error,setError]=useState('');
 useEffect(()=>{let active=true;api.getPreference('reminder-controls').then(value=>{if(active)setControls(value);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[]);
 const latest=new Map();
 for(const e of entries.filter(e=>e.childId===childId&&e.rawCategory==='food'&&!e.rawData?.feeding).sort((a,b)=>`${b.rawLogDate}T${b.time||''}|${b.createdAt||''}|${b.id}`.localeCompare(`${a.rawLogDate}T${a.time||''}|${a.createdAt||''}|${a.id}`))){const kind=e.rawData?.type==='drink'?'drink':'food';if(!latest.has(kind))latest.set(kind,e);}
 const food=[...latest].flatMap(([kind,e])=>{const due=Date.parse(e.rawData?.routine_reminder?.dueAt);return Number.isFinite(due)&&due>Date.now()-86400000?[{id:`${String(e.id).replace(/^care-/,'')}:${new Date(due).toISOString()}`,label:`${kind==='drink'?'Drink':'Food'} · ${new Date(due).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}`}]:[];});
 const options=[...food,...medicationActivityReminders(medicines,childId,profileName).map(m=>({id:m.id,label:m.medicineLabel}))];
 for(const [id,c] of Object.entries(controls||{})){
  if(c.familyId===familyId&&c.childId===childId&&c.expiresAt>Date.now()&&id.startsWith(`med:${childId}:`)&&!options.some(o=>o.id===id))options.push({id,label:`Medication · ${id.split(':').slice(5).join(':')}`});
 }
 if(selected)return <ReminderActionDialog key={selected.id} reminder={selected} familyId={familyId} childId={childId} profileName={profileName} onClose={onClose} onSaved={onSaved}/>;
 return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-label="Manage reminders"><div className="max-h-[85vh] w-full max-w-md overflow-auto rounded-2xl bg-white p-5 shadow-xl">
  <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">{profileName}’s reminders</h2><button type="button" onClick={onClose}>Close</button></div>
  <p className="my-3 text-sm text-slate-600">Choose a reminder to snooze for 15 minutes or cancel. Medication schedules stay unchanged.</p>
  {error&&<p role="alert" className="text-rose-700">{error}</p>}
  {!controls&&!error&&<p>Loading…</p>}
  {controls&&options.map(item=><button type="button" key={item.id} onClick={()=>setSelected(item)} className="mb-2 block w-full rounded-xl border p-3 text-left font-semibold">{item.label}{controls[item.id]?.action==='cancel'?' · Cancelled':controls[item.id]?.until>Date.now()?' · Snoozed':''}</button>)}
  {controls&&!options.length&&<p>No current food, drink or timed medication reminders.</p>}
 </div></div>;
}
