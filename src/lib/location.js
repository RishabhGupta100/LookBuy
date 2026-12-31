const PROBLEMS = {
  1: 'Location is blocked for this site. Type an area or pincode instead.',
  2: 'Your device could not find its location. Type an area or pincode instead.',
  3: 'Finding your location took too long. Try again, or type an area or pincode.',
};

/** Asks the browser where the device is. digits: 3 is about 100 metres, enough to sort stores without knowing a house. */
export function currentPosition({ digits = 3, exact = false } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('This browser cannot share a location. Type an area or pincode instead.'));
      return;
    }
    const round = (value) => Number(value.toFixed(digits));
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: round(coords.latitude), lng: round(coords.longitude), accuracy: coords.accuracy }),
      ({ code }) => reject(new Error(PROBLEMS[code] ?? PROBLEMS[2])),
      { enableHighAccuracy: exact, timeout: 12_000, maximumAge: exact ? 0 : 300_000 },
    );
  });
}
