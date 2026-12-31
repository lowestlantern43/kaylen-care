export const routinePictures = {
  food: {symbol:'🍽️', label:'Food'}, drink:{symbol:'🥤', label:'Drink'},
  play:{symbol:'🧸',label:'Play'}, wash:{symbol:'🛁',label:'Wash'},
  dress:{symbol:'👕',label:'Get dressed'}, school:{symbol:'🎒',label:'School'},
  home:{symbol:'🏠',label:'Home'}, sleep:{symbol:'🛏️',label:'Bedtime'},
  toilet:{symbol:'🚽',label:'Toilet'}, quiet:{symbol:'🎧',label:'Quiet time'},
  book:{symbol:'📖',label:'Read'}, outside:{symbol:'🌳',label:'Outside'},
};
export const starterRoutine = [{icon:'food',label:'Snack'}, {icon:'play',label:'Play'}, {icon:'drink',label:'Drink'}];
export function moveRoutineCard(steps, from, to) {
  if (from < 0 || from >= steps.length || to < 0 || to >= steps.length) return steps;
  const next = [...steps];
  next.splice(to, 0, next.splice(from, 1)[0]);
  return next;
}
