import {Capacitor, registerPlugin} from '@capacitor/core';
const bridge = registerPlugin('WidgetBridge');
const isIOS = () => Capacitor.getPlatform() === 'ios';

export async function liveActivityRegistration() {
  if (!isIOS()) return {};
  try {
    const status = await bridge.liveActivityStatus();
    return status.enabled && status.token ? {liveActivityToken:status.token} : {};
  } catch { return {}; }
}
export async function listenForLiveActivityToken(onToken) {
  if (!isIOS()) return {remove:async()=>{}};
  return bridge.addListener('liveActivityTokenChanged', async ({token}) => {
    const current = await liveActivityRegistration();
    if (current.liveActivityToken === token) await onToken(token);
  });
}
export async function endNativeLiveActivities() {
  if (isIOS()) await bridge.endLiveActivities().catch(()=>{});
}
export function foodDrinkActivityReminders(entries, childId, now=Date.now()) {
  const latest = new Map();
  const sorted = entries.filter(entry=>entry.childId===childId && entry.rawCategory==='food' && !entry.rawData?.feeding)
    .sort((a,b)=>`${b.rawLogDate}T${b.time||''}|${b.createdAt||''}|${b.id}`.localeCompare(`${a.rawLogDate}T${a.time||''}|${a.createdAt||''}|${a.id}`));
  for (const entry of sorted) {
    const kind = entry.rawData?.type==='drink'?'drink':'food';
    if (!latest.has(kind)) latest.set(kind,entry);
  }
  return [...latest].flatMap(([kind,entry])=>{
    const dueAt=Date.parse(entry.rawData?.routine_reminder?.dueAt);
    if (!Number.isFinite(dueAt)||dueAt<=now||dueAt-now>1800000) return [];
    const logId=String(entry.id).replace(/^care-/,'');
    return [{id:`${logId}:${new Date(dueAt).toISOString()}`,kind,dueAt:dueAt/1000}];
  });
}
export async function syncFoodDrinkActivity(entries,childId) {
  if (!isIOS()) return;
  await bridge.syncFoodDrinkActivity({childId,reminders:foodDrinkActivityReminders(entries,childId)}).catch(()=>{});
}
