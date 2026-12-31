import { useEffect, useState } from 'react';

export default function FoodDrinkTimers({ entries, childId, onEdit }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const latest = new Map();
  const sorted = entries.filter(entry => entry.childId === childId && entry.rawCategory === 'food' && !entry.rawData?.feeding)
    .sort((a, b) => `${b.rawLogDate}T${b.time || ''}|${b.createdAt || ''}|${b.id}`.localeCompare(`${a.rawLogDate}T${a.time || ''}|${a.createdAt || ''}|${a.id}`));
  for (const entry of sorted) {
    const kind = entry.rawData?.type === 'drink' ? 'drink' : 'food';
    if (!latest.has(kind)) latest.set(kind, entry);
  }
  const active = [...latest].filter(([, entry]) => Date.parse(entry.rawData?.routine_reminder?.dueAt) > now);
  if (!active.length) return null;
  return <div className="mb-4 grid gap-3 sm:grid-cols-2" aria-label="Food and drink timers">
    {active.map(([kind, entry]) => {
      const due = Date.parse(entry.rawData.routine_reminder.dueAt);
      const minutes = Math.ceil((due - now) / 60000);
      return <div key={kind} className="rounded-2xl border border-sky-200 bg-sky-50 p-4">
        <p className="font-bold text-slate-900">Next {kind} in {minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`}</p>
        <p className="mt-1 text-sm text-slate-600">Your chosen time: {new Date(due).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}. Reminder 30 minutes beforehand.</p>
        {onEdit && <button type="button" onClick={() => onEdit(entry)} className="mt-2 text-sm font-bold text-indigo-700 underline">View or cancel reminder</button>}
      </div>;
    })}
  </div>;
}
