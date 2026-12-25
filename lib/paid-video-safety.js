// A paid-capable video provider must remain disabled unless the owner opts in explicitly.
// Do not treat values such as "1", "yes", or a present API key as authorization.
export function isPaidVideoApiEnabled(value = process.env.ALLOW_PAID_VIDEO_APIS) {
  return value === 'true';
}
