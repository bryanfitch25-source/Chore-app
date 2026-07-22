// @ts-nocheck
/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core'
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching'

const SNOOZE_MINUTES = 30

self.skipWaiting()
clientsClaim()

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

self.addEventListener('push', (event) => {
  let payload = { title: 'Family Chores', body: 'A chore needs attention.', url: '/', snoozeKey: null, nextSnoozeFee: 0 }
  try {
    if (event.data) payload = { ...payload, ...event.data.json() }
  } catch {
    // fall back to the default payload above
  }

  const snoozeLabel =
    payload.nextSnoozeFee > 0 ? `Snooze ${SNOOZE_MINUTES} min (-${payload.nextSnoozeFee} pts)` : `Snooze ${SNOOZE_MINUTES} min`
  const actions = payload.snoozeKey ? [{ action: 'snooze', title: snoozeLabel }] : []

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/icon-192.png',
      badge: '/icon-192.png',
      data: { url: payload.url, snoozeKey: payload.snoozeKey },
      actions,
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const { url = '/', snoozeKey } = event.notification.data ?? {}

  const targetUrl =
    event.action === 'snooze' && snoozeKey
      ? `/?snooze=${encodeURIComponent(snoozeKey)}&minutes=${SNOOZE_MINUTES}`
      : url

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client && 'navigate' in client) {
          client.navigate(targetUrl)
          return client.focus()
        }
      }
      return self.clients.openWindow(targetUrl)
    }),
  )
})
