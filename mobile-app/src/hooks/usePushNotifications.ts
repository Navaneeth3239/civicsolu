import { useCallback, useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import type { MeResponse, NotificationItem } from '@shared/types/api';
import { mobileApi } from '../lib/api';

export type PushPermissionState = 'prompt' | 'granted' | 'denied' | 'unsupported';

export function usePushNotifications(user: MeResponse | null, notifications: NotificationItem[]) {
  const [permission, setPermission] = useState<PushPermissionState>('prompt');
  const seenIdsRef = useRef<Set<string>>(new Set());
  const initializedRef = useRef(false);

  const registerDeviceToken = useCallback(
    async (token: string, platform: string) => {
      if (!user) return;
      try {
        await mobileApi.registerPushToken({
          token,
          platform,
          device_label: Capacitor.isNativePlatform() ? 'CivicSolu Android App' : 'Mobile Web',
        });
      } catch {
        // non-blocking
      }
    },
    [user],
  );

  const requestPushAccess = useCallback(async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        const localPerm = await LocalNotifications.requestPermissions();
        if (localPerm.display === 'granted') {
          setPermission('granted');
          await LocalNotifications.createChannel({
            id: 'civicsolu_jobs',
            name: 'CivicSolu Job Alerts',
            description: 'Urgent and eligible apartment service job alerts',
            importance: 5,
            visibility: 1,
          }).catch(() => {});
        }
      } catch {
        // ignore if channel unsupported
      }

      if (Capacitor.isPluginAvailable('PushNotifications')) {
        try {
          const perm = await PushNotifications.requestPermissions();
          if (perm.receive === 'granted') {
            setPermission('granted');
            await PushNotifications.register();
            return;
          }
          setPermission('denied');
          return;
        } catch {
          // Firebase google-services.json not configured yet -> fallback local token
        }
      }
      if (user) {
        await registerDeviceToken(`local:${user.id}:android`, 'android');
      }
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      const perm = await window.Notification.requestPermission();
      setPermission(perm === 'default' ? 'prompt' : perm);
      if (perm === 'granted' && user) {
        if ('serviceWorker' in navigator) {
          await navigator.serviceWorker.register('/sw.js').catch(() => {});
        }
        await registerDeviceToken(`web:${user.id}`, 'web');
      }
    } else {
      setPermission('unsupported');
    }
  }, [registerDeviceToken, user]);

  // Register listeners once for native Capacitor push
  useEffect(() => {
    if (!user) {
      initializedRef.current = false;
      seenIdsRef.current.clear();
      return;
    }

    if (Capacitor.isNativePlatform()) {
      if (Capacitor.isPluginAvailable('PushNotifications')) {
        PushNotifications.checkPermissions()
          .then((res) => {
            if (res.receive === 'granted') {
              setPermission('granted');
              void PushNotifications.register();
            } else if (res.receive === 'denied') {
              setPermission('denied');
            }
          })
          .catch(() => {});

        const regListener = PushNotifications.addListener('registration', (token) => {
          void registerDeviceToken(token.value, 'android');
        });
        const errListener = PushNotifications.addListener('registrationError', () => {
          void registerDeviceToken(`local:${user.id}:android`, 'android');
        });
        return () => {
          void regListener.then((h) => h.remove());
          void errListener.then((h) => h.remove());
        };
      }
      void registerDeviceToken(`local:${user.id}:android`, 'android');
      return;
    }

    if (typeof window !== 'undefined' && 'Notification' in window) {
      const cur = window.Notification.permission;
      setPermission(cur === 'default' ? 'prompt' : cur);
      if (cur === 'granted') {
        if ('serviceWorker' in navigator) {
          void navigator.serviceWorker.register('/sw.js').catch(() => {});
        }
        void registerDeviceToken(`web:${user.id}`, 'web');
      }
    } else {
      setPermission('unsupported');
    }
  }, [registerDeviceToken, user]);

  // Fire local/system notification whenever a brand-new unread notification arrives
  useEffect(() => {
    if (!user || !notifications.length) return;
    if (!initializedRef.current) {
      notifications.forEach((n) => seenIdsRef.current.add(n.id));
      initializedRef.current = true;
      return;
    }

    const fresh = notifications.filter((n) => !n.is_read && !seenIdsRef.current.has(n.id));
    fresh.forEach((n) => seenIdsRef.current.add(n.id));
    if (!fresh.length || permission !== 'granted') return;

    const latest = fresh[0];
    if (Capacitor.isNativePlatform()) {
      void LocalNotifications.schedule({
        notifications: [
          {
            id: Math.floor(Date.now() % 2147483000),
            title: latest.title,
            body: latest.message,
            channelId: 'civicsolu_jobs',
            extra: { complaint_id: latest.complaint_id },
          },
        ],
      }).catch(() => {});
    } else if (typeof window !== 'undefined' && 'Notification' in window) {
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.ready
          .then((reg) =>
            reg.showNotification(latest.title, {
              body: latest.message,
              icon: '/app-logo.png',
            }),
          )
          .catch(() => new window.Notification(latest.title, { body: latest.message }));
      } else {
        new window.Notification(latest.title, { body: latest.message });
      }
    }
  }, [notifications, permission, user]);

  return { permission, requestPushAccess };
}
