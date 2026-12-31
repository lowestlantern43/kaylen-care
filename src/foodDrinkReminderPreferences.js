export const FOOD_DRINK_DEFAULTS_KEY = 'food-drink-reminder-defaults';
export const DEFAULT_FOOD_DRINK_INTERVALS = {food:180, drink:120};
export const FOOD_DRINK_INTERVALS = [45,60,90,120,150,180,240,300,360,480,720];

export function normaliseFoodDrinkIntervals(value) {
  return Object.fromEntries(Object.entries(DEFAULT_FOOD_DRINK_INTERVALS).map(([kind,fallback]) => {
    const minutes = Number(value?.[kind]);
    return [kind, FOOD_DRINK_INTERVALS.includes(minutes) ? minutes : fallback];
  }));
}

// Use the existing account-preferences endpoint: older notification backends
// discard unfamiliar fields when they normalise notification settings.
export async function loadFoodDrinkIntervals(api) {
  return normaliseFoodDrinkIntervals(await api.getPreference(FOOD_DRINK_DEFAULTS_KEY));
}
export async function saveFoodDrinkIntervals(api, value) {
  const next = normaliseFoodDrinkIntervals(value);
  const saved = await api.updatePreference(FOOD_DRINK_DEFAULTS_KEY,next);
  if (saved?.food !== next.food || saved?.drink !== next.drink) {
    throw new Error('The reminder intervals were not saved. Please try again.');
  }
  return next;
}
