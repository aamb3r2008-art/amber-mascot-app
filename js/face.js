// Hook for facial recognition (interactions to be specified later).
// Plug in MediaPipe FaceLandmarker / face-api.js here and return { id, name } or null.
// Interactions can call:  const who = await identify(person, video);
export async function identify(person, video) { return null; }
