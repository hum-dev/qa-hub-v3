'use client'
import { useEffect, useState, useCallback } from 'react'
import { useSocket } from './useSocket'
import { toast } from 'sonner'

export interface AppNotification {
  id:        string
  message:   string
  type:      string
  link:      string | null
  read:      boolean
  createdAt: string
}

export function useNotifications(userId: string | undefined) {
  const socket = useSocket()
  const [notifications, setNotifications] = useState<AppNotification[]>([])
  const [unreadCount,   setUnreadCount]   = useState(0)

  const fetchNotifications = useCallback(async () => {
    if (!userId) return
    try {
      const res  = await fetch('/api/notifications')
      const data = await res.json()
      setNotifications(data.notifications ?? [])
      setUnreadCount(data.unreadCount ?? 0)
    } catch { /* silent */ }
  }, [userId])

  useEffect(() => {
    fetchNotifications()
  }, [fetchNotifications])

  useEffect(() => {
    if (!socket || !userId) return
    socket.emit('join:user', userId)

    socket.on('notification:new', (notif: { message: string; link: string | null }) => {
      setUnreadCount((n) => n + 1)
      setNotifications((prev) => [
        { id: Date.now().toString(), ...notif, type: 'mention', read: false, createdAt: new Date().toISOString() },
        ...prev,
      ])
      toast(notif.message, {
        action: notif.link
          ? { label: 'View', onClick: () => { window.location.href = notif.link! } }
          : undefined,
      })
    })

    return () => { socket.off('notification:new') }
  }, [socket, userId])

  const markAllRead = useCallback(async () => {
    await fetch('/api/notifications', { method: 'PATCH' })
    setUnreadCount(0)
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }, [])

  return { notifications, unreadCount, markAllRead, refetch: fetchNotifications }
}
