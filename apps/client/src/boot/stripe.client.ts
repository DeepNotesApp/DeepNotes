// Stripe's script helps its fraud detection on every page, but nothing waits
// for it: load it when the browser is idle, not during startup.
const load = () => import('@stripe/stripe-js');

if ('requestIdleCallback' in window) {
  window.requestIdleCallback(load);
} else {
  setTimeout(load, 2000);
}
