'use client'
import { useEffect, useRef } from 'react'
import { io, Socket } from 'socket.io-client'

let globalSocket: Socket | null = null

export function useSocket(): Socket | null {
  const ref = useRef<Socket | null>(null)

  useEffect(() => {
    if (!globalSocket) {
      globalSocket = io({ path: '/socket.io', transports: ['websocket', 'polling'] })
    }
    ref.current = globalSocket
    return () => { /* singleton — do not disconnect on unmount */ }
  }, [])

  return ref.current
}
