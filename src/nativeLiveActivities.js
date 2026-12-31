import {Capacitor, registerPlugin} from '@capacitor/core';
const bridge = registerPlugin('WidgetBridge');
const isIOS = () => Capacitor.getPlatform() === 'ios';

export async function liveActivityRegistration() {
  if (!isIOS()) return {};
  try {
    const status = await bridge.liveActivityStatus();
    return status.enabled && status.token ? {liveActivityToken:status.token,liveActivityVersion:status.version===2?2:1} : {};
  } catch { return {}; }
}
export async function listenForLiveActivityToken(onToken) {
  if (!isIOS()) return {remove:async()=>{}};
  return bridge.addListener('liveActivityTokenChanged', async ({token}) => {
    const current = await liveActivityRegistration();
    if (current.liveActivityToken === token) await onToken(token,current.liveActivityVersion);
  });
}
export async function endNativeLiveActivities() {
  if (isIOS()) await bridge.endLiveActivities().catch(()=>{});
}
export function foodDrinkActivityReminders(entries, childId, now=Date.now(), profileName='') {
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
    return [{id:`${logId}:${new Date(dueAt).toISOString()}`,kind,dueAt:dueAt/1000,profileName:String(profileName).trim().slice(0,80)}];
  });
}
export function medicationActivityReminders(medicines,childId,profileName,now=Date.now()) {
  return medicines.filter(medicine=>typeof medicine.name==='string' && medicine.name.trim() && !medicine.window && Number.isFinite(medicine.timestamp) && medicine.timestamp*1000<=now && now-medicine.timestamp*1000<=1200000).slice(0,6).map(medicine=>{
    const date=new Date(medicine.timestamp*1000);
    const day=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const time=`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
    return {id:`med:${childId}:${day}:${time}:${String(medicine.name).slice(0,80)}`,kind:'medication',dueAt:medicine.timestamp,profileName:String(profileName).trim().slice(0,80),medicineLabel:[medicine.name,medicine.dose].filter(Boolean).join(' · ').slice(0,120)};
  });
}
export async function syncFoodDrinkActivity(entries,childId,{profileName='',medicines=[],familyId=''}={}) {
  if (!isIOS()) return;
  const now=Date.now();
  await bridge.syncFoodDrinkActivity({childId,familyId,reminders:[...medicationActivityReminders(medicines,childId,profileName,now),...foodDrinkActivityReminders(entries,childId,now,profileName)]}).catch(()=>{});
}
