'use client'
import { useEffect, useState } from 'react'
import { useSocket } from './useSocket'

export interface PresenceUser {
  userId:   string
  userName: string
  online:   boolean
}

export function usePresence(moduleId: string | null, currentUserId: string, currentUserName: string) {
  const socket = useSocket()
  const [present, setPresent] = useState<PresenceUser[]>([])

  useEffect(() => {
    if (!socket || !moduleId) return

    socket.emit('join:module', moduleId)
    socket.emit('presence:enter', { moduleId, userId: currentUserId, userName: currentUserName })

    socket.on('module:presence', ({ userId, userName, online }: PresenceUser) => {
      setPresent((prev) => {
        const without = prev.filter((u) => u.userId !== userId)
        return online ? [...without, { userId, userName, online }] : without
      })
    })

    return () => {
      socket.emit('leave:module', moduleId)
      socket.off('module:presence')
    }
  }, [socket, moduleId, currentUserId, currentUserName])

  return present
}
