import * as Location from 'expo-location';
import type { VisitDraft } from '../features/visits/visit';

type Coordinates = NonNullable<VisitDraft['location']>;

// A single foreground fix. Remove the subscription even if native setup finishes after timeout.
export function getVisitLocation(): Promise<Coordinates> {
  return new Promise((resolve, reject) => {
    let subscription: Location.LocationSubscription | undefined;
    let finished = false;

    function finish(point?: Coordinates) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      subscription?.remove();
      if (point) resolve(point);
      else reject(new Error('Location unavailable'));
    }

    const timer = setTimeout(() => finish(), 12000);
    Location.watchPositionAsync(
      { accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false },
      ({ coords, timestamp }) => {
        if (Date.now() - timestamp > 30000) return;
        finish({ latitude: coords.latitude, longitude: coords.longitude });
      },
      () => finish(),
    ).then(handle => {
      if (finished) handle.remove();
      else subscription = handle;
    }).catch(() => finish());
  });
}
