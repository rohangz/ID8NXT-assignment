import * as Background from 'expo-background-task';
import * as Tasks from 'expo-task-manager';
import { syncVisits } from './syncVisits';

const task = 'field-visits-upload';

Tasks.defineTask(task, async () => {
  try {
    const { connected, queue } = await syncVisits();
    if (!connected && queue?.pending) return Background.BackgroundTaskResult.Failed;
    return Background.BackgroundTaskResult.Success;
  } catch {
    return Background.BackgroundTaskResult.Failed;
  }
});

export async function registerBackgroundSync() {
  if (await Background.getStatusAsync() !== Background.BackgroundTaskStatus.Available) return;
  if (!await Tasks.isTaskRegisteredAsync(task)) {
    await Background.registerTaskAsync(task, { minimumInterval: 15 });
  }
}
