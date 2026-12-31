import {ensureFamilyExperienceSchema} from "./services/familyExperienceSchema.js";
import { createApp } from "./app.js";
import { config, requireConfig } from "./config.js";
import { runDueReminderScan } from "./services/pushNotifications.js";
import { runAdminDigest } from "./services/adminDigest.js";
import { ensureActivation, runActivationReminders } from './services/activation.js';

requireConfig();

const app = createApp();
ensureFamilyExperienceSchema().catch(()=>console.error("Routine and feedback schema setup failed; existing care logging remains available."));
ensureActivation().catch(() => console.error('Guided activation unavailable; care logging is unaffected.'));

const scanAdminDigest = () => runAdminDigest().catch(() => console.error('Admin digest scan failed; inspect owner insights status.'));
setInterval(scanAdminDigest, 60 * 1000);
setTimeout(scanAdminDigest, 15 * 1000);

app.listen(config.port, () => {
  console.log(`FamilyTrack API listening on http://localhost:${config.port}`);
});

if (config.notificationSchedulerEnabled) {
  let activationRunning = false;
  const activationScan = async () => {
    if (activationRunning) return;
    activationRunning = true;
    try { await runActivationReminders(); }
    catch { console.error('Guided activation reminder scan failed.'); }
    finally { activationRunning = false; }
  };
  setInterval(activationScan, 5 * 60 * 1000);
  setTimeout(activationScan, 45000);
  let isRunningReminderScan = false;
  const runScan = async () => {
    if (isRunningReminderScan) return;
    isRunningReminderScan = true;
    try {
      const result = await runDueReminderScan();
      if (
        result.medication ||
        result.appointments ||
        result.foodDrink ||
        result.hydration ||
        result.noLogsToday ||
        result.trialEmails
      ) {
        console.log("FamilyTrack reminders sent", result);
      }
    } catch (error) {
      console.error("FamilyTrack reminder scan failed", error);
    } finally {
      isRunningReminderScan = false;
    }
  };

  setInterval(runScan, 5 * 60 * 1000);
  setTimeout(runScan, 30 * 1000);
}
