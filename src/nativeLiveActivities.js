import {Capacitor, registerPlugin} from '@capacitor/core';
import {reminderControl} from '../backend/src/services/reminderControls.js';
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
export function foodDrinkActivityReminders(entries, childId, now=Date.now(), profileName='', controls={}, familyId='') {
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
    const id=`${logId}:${new Date(dueAt).toISOString()}`;
    const control=reminderControl(controls,id,familyId,childId,now);
    if(control?.action==='cancel'||control?.until>now)return [];
    return [{id,kind,dueAt:dueAt/1000,profileName:String(profileName).trim().slice(0,80)}];
  });
}
export function medicationActivityReminders(medicines,childId,profileName,now=Date.now(),controls={},familyId='') {
  return medicines.filter(medicine=>typeof medicine.name==='string' && medicine.name.trim() && !medicine.window && Number.isFinite(medicine.timestamp) && medicine.timestamp*1000<=now).flatMap(medicine=>{
    const date=new Date(medicine.timestamp*1000);
    const day=`${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`;
    const time=`${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}`;
    const id=`med:${childId}:${day}:${time}:${String(medicine.name).slice(0,80)}`;
    const control=reminderControl(controls,id,familyId,childId,now);
    const dueAt=control?.until?control.until/1000:medicine.timestamp;
    if(control?.action==='cancel'||dueAt*1000>now||now-dueAt*1000>1200000)return [];
    return [{id,kind:'medication',dueAt,profileName:String(profileName).trim().slice(0,80),medicineLabel:[medicine.name,medicine.dose].filter(Boolean).join(' · ').slice(0,120)}];
  }).slice(0,6);
}
export async function syncFoodDrinkActivity(entries,childId,{profileName='',medicines=[],familyId='',controls={}}={}) {
  if (!isIOS()) return;
  const now=Date.now();
  await bridge.syncFoodDrinkActivity({childId,familyId,reminders:[...medicationActivityReminders(medicines,childId,profileName,now,controls,familyId),...foodDrinkActivityReminders(entries,childId,now,profileName,controls,familyId)]}).catch(()=>{});
}
