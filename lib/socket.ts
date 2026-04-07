import type { Server, Socket } from 'socket.io'

// ─── Global singleton so API routes can emit ────────────────────────────────

declare global {
  // eslint-disable-next-line no-var
  var __io: Server | undefined
}

export function setIO(io: Server) {
  global.__io = io
}

export function getIO(): Server | undefined {
  return global.__io
}

// ─── Emit helpers (called from API route handlers) ──────────────────────────

export function emitToModule(moduleId: string, event: string, payload: unknown) {
  global.__io?.to(`module-${moduleId}`).emit(event, payload)
}

export function emitToProject(projectId: string, event: string, payload: unknown) {
  global.__io?.to(`project-${projectId}`).emit(event, payload)
}

export function emitToUser(userId: string, event: string, payload: unknown) {
  global.__io?.to(`user-${userId}`).emit(event, payload)
}

export function emitActivity(projectId: string, text: string, actor: string) {
  global.__io?.to(`project-${projectId}`).emit('activity:new', {
    text,
    actor,
    timestamp: new Date().toISOString(),
  })
}

// ─── Socket event handlers (registered once on server start) ────────────────

export function registerSocketHandlers(io: Server) {
  io.on('connection', (socket: Socket) => {
    // ── Room joining ────────────────────────────────────────────────────────
    socket.on('join:module',  (moduleId: string)  => {
      socket.join(`module-${moduleId}`)
    })
    socket.on('join:project', (projectId: string) => {
      socket.join(`project-${projectId}`)
    })
    socket.on('join:user',    (userId: string)    => {
      socket.join(`user-${userId}`)
    })
    socket.on('leave:module', (moduleId: string)  => {
      socket.leave(`module-${moduleId}`)
    })

    // ── Presence ────────────────────────────────────────────────────────────
    socket.on('presence:enter', ({ moduleId, userId, userName }: {
      moduleId: string
      userId: string
      userName: string
    }) => {
      socket.data.moduleId  = moduleId
      socket.data.userId    = userId
      socket.data.userName  = userName

      socket.to(`module-${moduleId}`).emit('module:presence', {
        userId,
        userName,
        online: true,
      })
    })

    socket.on('disconnecting', () => {
      const { moduleId, userId, userName } = socket.data as {
        moduleId?: string
        userId?: string
        userName?: string
      }
      if (moduleId && userId) {
        socket.to(`module-${moduleId}`).emit('module:presence', {
          userId,
          userName,
          online: false,
        })
      }
    })
  })
}
