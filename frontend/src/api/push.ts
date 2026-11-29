import { apiClient } from './client';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export const pushApi = {
  getVapidPublicKey: async (): Promise<string> => {
    const res = await apiClient.get<{ public_key: string }>('/push/vapid-public-key');
    return res.data.public_key;
  },

  subscribeToServer: async (subscription: PushSubscription, language: string): Promise<void> => {
    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      throw new Error('Invalid browser push subscription keys.');
    }
    await apiClient.post('/push/subscribe', {
      endpoint: json.endpoint,
      keys: {
        p256dh: json.keys.p256dh,
        auth: json.keys.auth,
      },
      language,
    });
  },

  getStats: async (): Promise<{ active_subscribers: number }> => {
    const res = await apiClient.get<{ active_subscribers: number }>('/push/stats');
    return res.data;
  },

  broadcast: async (payload: {
    title: string;
    body: string;
    url?: string;
    image_url?: string;
  }): Promise<{ status: string; sent: number; failed: number; deactivated: number }> => {
    const res = await apiClient.post('/push/broadcast', payload);
    return res.data;
  },
};

export async function registerAndSubscribePush(language: string): Promise<'subscribed' | 'denied' | 'unsupported'> {
  if (!isPushSupported()) {
    return 'unsupported';
  }

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') {
    return 'denied';
  }

  const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
  await registration.update().catch(() => {});
  await navigator.serviceWorker.ready;

  const publicKey = await pushApi.getVapidPublicKey();
  const applicationServerKey = urlBase64ToUint8Array(publicKey);

  let subscription = await registration.pushManager.getSubscription();
  if (subscription && subscription.options?.applicationServerKey) {
    const existingKey = new Uint8Array(subscription.options.applicationServerKey);
    const keyMismatch =
      existingKey.length !== applicationServerKey.length ||
      existingKey.some((byte, idx) => byte !== applicationServerKey[idx]);
    if (keyMismatch) {
      await subscription.unsubscribe().catch(() => {});
      subscription = null;
    }
  }

  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: applicationServerKey.buffer as ArrayBuffer,
    });
  }

  await pushApi.subscribeToServer(subscription, language);
  return 'subscribed';
}

