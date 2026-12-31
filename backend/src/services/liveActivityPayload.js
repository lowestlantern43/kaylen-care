export const validLiveActivityToken = token => typeof token === 'string' && /^[a-f0-9]{64,256}$/i.test(token);

export function liveActivityPayload(payload, now=Date.now()) {
  const activity=payload.routineActivity;
  const dueAt=Number(activity?.dueAt);
  const current=Math.floor(now/1000);
  if (!activity || !['food','drink'].includes(activity.kind) || !Number.isFinite(dueAt) || dueAt<=current || dueAt-current>1800 || typeof activity.id!=='string' || activity.id.length>160 || typeof activity.childId!=='string' || activity.childId.length>80) {
    throw new Error('Invalid Live Activity reminder.');
  }
  return JSON.stringify({aps:{
    timestamp:current, event:'start',
    'attributes-type':'FoodDrinkActivityAttributes',
    attributes:{reminderId:activity.id,childId:activity.childId,kind:activity.kind},
    'content-state':{startedAt:dueAt-1800,dueAt},
    'stale-date':dueAt,
    alert:{title:payload.title,body:payload.body,sound:'default'},
  }});
}
