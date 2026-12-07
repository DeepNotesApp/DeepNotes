<template>
  <div ref="container" />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
// Cloudflare Turnstile. It gives a token that works once, which the server
// checks with Cloudflare. A token is also lost when it expires or is used, so
// whoever uses this resets the widget after sending it.

const props = defineProps<{ siteKey: string }>();

const emit = defineEmits<{
  /** `null` when the token is gone (expired, or the check failed) */
  (event: 'token', token: string | null): void;
  /** The widget could not start, such as when a blocker removed its script */
  (event: 'unavailable'): void;
}>();

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      theme: 'auto';
      callback: (token: string) => void;
      'expired-callback': () => void;
      'error-callback': () => void;
    },
  ): string;
  reset(widgetId: string): void;
  remove(widgetId: string): void;
}

const SCRIPT_URL =
  'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';

let scriptPromise: Promise<TurnstileApi> | null = null;

function loadScript() {
  scriptPromise ??= new Promise<TurnstileApi>((resolve, reject) => {
    const script = document.createElement('script');

    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const { turnstile } = window as { turnstile?: TurnstileApi };

      if (turnstile == null) {
        reject(new Error('The Turnstile script did not define its API.'));
      } else {
        resolve(turnstile);
      }
    };
    script.onerror = () => {
      scriptPromise = null; // Allows trying again

      reject(new Error('The Turnstile script could not be loaded.'));
    };

    document.head.appendChild(script);
  });

  return scriptPromise;
}

const container = ref<HTMLElement>();

let api: TurnstileApi | null = null;
let widgetId: string | null = null;

onMounted(async () => {
  try {
    api = await loadScript();
  } catch {
    emit('unavailable');

    return;
  }

  if (container.value == null) {
    return;
  }

  widgetId = api.render(container.value, {
    sitekey: props.siteKey,
    theme: 'auto',
    callback: (token) => emit('token', token),
    'expired-callback': () => emit('token', null),
    'error-callback': () => emit('token', null),
  });
});

onBeforeUnmount(() => {
  if (api != null && widgetId != null) {
    api.remove(widgetId);
  }
});

function reset() {
  emit('token', null);

  if (api != null && widgetId != null) {
    api.reset(widgetId);
  }
}

defineExpose({ reset });
</script>
