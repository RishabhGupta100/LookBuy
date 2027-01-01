const PROBLEMS = {
  1: 'Location is blocked for this site. Type an area or pincode instead.',
  2: 'Your device could not find its location. Type an area or pincode instead.',
  3: 'Finding your location took too long. Try again, or type an area or pincode.',
};

/** Asks the browser where the device is. digits: 3 is about 100 metres, enough to sort stores without knowing a house. */
export function currentPosition({ digits = 3 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This browser cannot share a location. Type an area or pincode instead.'));
      return;
    }
    const round = (value) => Number(value.toFixed(digits));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: round(coords.latitude), lng: round(coords.longitude), accuracy: coords.accuracy }),
      ({ code }) => reject(new Error(PROBLEMS[code] ?? PROBLEMS[2])),
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 300_000 },
    );
  });
}

const GOOD_ENOUGH = 15; // metres
const LISTEN_MS = 15_000;

/**
 * The exact spot, for placing a store on the map. The first answer of a phone is often a rough one from the network, and GPS
 * gets better over some seconds, so this listens for a while and keeps the best answer.
 */
export function precisePosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This browser cannot share a location. Type the address instead.'));
      return;
    }
    let best = null;
    let problem = 3;
    let watch;
    const finish = () => {
      clearTimeout(timer);
      navigator.geolocation.clearWatch(watch);
      if (best) resolve({ lat: Number(best.latitude.toFixed(6)), lng: Number(best.longitude.toFixed(6)), accuracy: best.accuracy });
      else reject(new Error(problem === 1 ? 'Location is blocked for this site. Allow it in the browser, or type the address.' : 'Your device could not find its location. Try again, or type the address.'));
    };
    const timer = setTimeout(finish, LISTEN_MS);
    watch = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (!best || coords.accuracy < best.accuracy) best = coords;
        if (best.accuracy <= GOOD_ENOUGH) finish();
      },
      ({ code }) => {
        problem = code;
        if (code === 1) finish(); // Blocked. Other problems can pass while it listens.
      },
      { enableHighAccuracy: true, timeout: LISTEN_MS, maximumAge: 0 },
    );
  });
}
