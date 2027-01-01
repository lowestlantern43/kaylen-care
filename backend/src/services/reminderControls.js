// Controls affect alerts only; care logs and medication schedules are unchanged.
export function reminderControl(controls, id, familyId, childId, now = Date.now()) {
  const value = controls?.[id];
  if (!value || value.familyId !== familyId || value.childId !== childId || !Number.isFinite(value.expiresAt) || value.expiresAt <= now) return null;
  if (value.action === 'cancel') return value;
  return value.action === 'snooze' && Number.isFinite(value.until) ? value : null;
}
export function reminderDelivery(controls, id, familyId, childId, originalAt, now = Date.now()) {
  const control = reminderControl(controls, id, familyId, childId, now);
  if (control?.action === 'cancel') return {ready:false};
  const at = control?.until ?? originalAt;
  return {ready:Number.isFinite(at) && now >= at && now - at <= 1200000, at,
    suffix:control ? `:snooze:${control.until}` : ''};
}
