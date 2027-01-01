import {useState} from 'react';
import {api} from '../api/client';

export default function ReminderActionDialog({reminder,familyId,childId,profileName,onClose,onSaved}) {
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const act=async action=>{
  setBusy(true);setError('');
  try {await api.controlReminder({familyId,childId,reminderId:reminder.id,action});onSaved();onClose();}
  catch(e){setError(e.message||'Could not change the reminder. Please try again.');}
  finally{setBusy(false);}
 };
 return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/50 p-4" role="dialog" aria-modal="true" aria-labelledby="reminder-action-title"><div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-xl">
  <h2 id="reminder-action-title" className="text-xl font-bold">{profileName}’s reminder</h2>
  <p className="mt-2 font-semibold">{reminder.label||'Care reminder'}</p>
  <p className="mt-2 text-sm text-slate-600">Changes alerts for your account only. This does not record a dose, change a medication schedule or remove a care entry.</p>
  {error&&<p role="alert" className="mt-3 text-rose-700">{error}</p>}
  <div className="mt-5 flex flex-wrap gap-3">
   <button type="button" disabled={busy} onClick={()=>act('snooze')} className="rounded-xl bg-indigo-600 px-4 py-3 font-bold text-white disabled:opacity-50">Snooze 15 minutes</button>
   <button type="button" disabled={busy} onClick={()=>act('cancel')} className="rounded-xl border border-rose-200 px-4 py-3 font-bold text-rose-700 disabled:opacity-50">Cancel reminder</button>
   <button type="button" disabled={busy} onClick={onClose} className="rounded-xl border px-4 py-3">Close</button>
  </div>
 </div></div>;
}
