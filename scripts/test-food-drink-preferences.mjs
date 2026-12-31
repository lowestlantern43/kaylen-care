import assert from 'node:assert/strict';
import {FOOD_DRINK_DEFAULTS_KEY, loadFoodDrinkIntervals, saveFoodDrinkIntervals, normaliseFoodDrinkIntervals} from '../src/foodDrinkReminderPreferences.js';

const stored = new Map();
let notificationSaves = 0;
const legacyApi = {
  getPreference: async key => structuredClone(stored.get(key) || {}),
  updatePreference: async (key,value) => {stored.set(key,structuredClone(value));return structuredClone(value);},
  updateNotificationSettings: async () => {notificationSaves++;return {pushEnabled:true};},
};
assert.deepEqual(await loadFoodDrinkIntervals(legacyApi),{food:180,drink:120});
await saveFoodDrinkIntervals(legacyApi,{food:60,drink:90});
assert.deepEqual(await loadFoodDrinkIntervals(legacyApi),{food:60,drink:90},'a fresh load must retain the chosen intervals');
await legacyApi.updateNotificationSettings({pushEnabled:true});
assert.deepEqual(await loadFoodDrinkIntervals(legacyApi),{food:60,drink:90},'an older notification API must not reset intervals');
await saveFoodDrinkIntervals(legacyApi,{food:240,drink:90});
assert.deepEqual(stored.get(FOOD_DRINK_DEFAULTS_KEY),{food:240,drink:90},'changing food preserves drink');
assert.deepEqual(normaliseFoodDrinkIntervals({food:-1,drink:'45'}),{food:180,drink:45});
await assert.rejects(saveFoodDrinkIntervals({...legacyApi,updatePreference:async()=>({})},{food:60,drink:90}),/not saved/);
await assert.rejects(saveFoodDrinkIntervals({...legacyApi,updatePreference:async()=>{throw Error('Offline');}},{food:60,drink:90}),/Offline/);
assert.equal(notificationSaves,1);
console.log('PASS: food/drink intervals persist across reloads and legacy notification saves; invalid values and save failures are handled');
