import { useEffect, useState } from 'react';

export default function FoodDrinkTimers({ entries, childId, kind }) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const sorted = entries.filter(entry => entry.childId === childId && entry.rawCategory === 'food' && !entry.rawData?.feeding && (entry.rawData?.type === 'drink' ? 'drink' : 'food') === kind)
    .sort((a, b) => `${b.rawLogDate}T${b.time || ''}|${b.createdAt || ''}|${b.id}`.localeCompare(`${a.rawLogDate}T${a.time || ''}|${a.createdAt || ''}|${a.id}`));
  const due = Date.parse(sorted[0]?.rawData?.routine_reminder?.dueAt);
  if (!Number.isFinite(due)) return null;
  const minutes = Math.max(0, Math.ceil((due - now) / 60000));
  const countdown = minutes >= 60 ? `${Math.floor(minutes / 60)}h ${minutes % 60}m` : `${minutes}m`;
  return <span aria-label={minutes ? `Next ${kind} in ${countdown}` : `${kind} reminder due now`} className="mt-2 inline-flex max-w-full rounded-lg bg-white/80 px-2 py-1 text-xs font-black tabular-nums text-indigo-800">
    {minutes ? `Next in ${countdown}` : 'Due now'}
  </span>;
}
