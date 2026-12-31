export const validLiveActivityToken = token => typeof token === 'string' && /^[a-f0-9]{64,256}$/i.test(token);

export function liveActivityPayload(payload, now=Date.now()) {
  const activity=payload.routineActivity;
  const dueAt=Number(activity?.dueAt);
  const current=Math.floor(now/1000);
  const medication=activity?.kind==='medication';
  const validTime=Number.isFinite(dueAt) && (medication ? dueAt<=current && current-dueAt<=1200 : dueAt>current && dueAt-current<=1800);
  if (!activity || !['food','drink','medication'].includes(activity.kind) || !validTime || typeof activity.id!=='string' || activity.id.length>160 || typeof activity.childId!=='string' || activity.childId.length>80) {
    throw new Error('Invalid Live Activity reminder.');
  }
  return JSON.stringify({aps:{
    timestamp:current, event:'start',
    'attributes-type':'FoodDrinkActivityAttributes',
    attributes:{reminderId:activity.id,childId:activity.childId,kind:activity.kind,
      ...(typeof activity.familyId==='string' ? {familyId:activity.familyId.slice(0,80)} : {}),
      ...(typeof activity.profileName==='string' && activity.profileName.trim() ? {profileName:activity.profileName.trim().slice(0,80)} : {}),
      ...(medication && typeof activity.medicineLabel==='string' ? {medicineLabel:activity.medicineLabel.trim().slice(0,120)} : {})},
    'content-state':{startedAt:dueAt-1800,dueAt},
    'stale-date':medication?dueAt+1200:dueAt,
    'relevance-score':medication?100:50,
    alert:{title:payload.title,body:payload.body,sound:'default'},
  }});
}
