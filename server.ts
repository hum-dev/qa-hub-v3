import { createServer } from 'http'
import { parse } from 'url'
import next from 'next'
import { Server as SocketIOServer } from 'socket.io'
import { registerSocketHandlers, setIO } from './lib/socket'
import { initInsights } from './lib/insights'

const dev  = process.env.NODE_ENV !== 'production'
const port = Number(process.env.PORT) || 3000

initInsights()

const app    = next({ dev })
const handle = app.getRequestHandler()

app.prepare().then(() => {
  const httpServer = createServer((req, res) => {
    const parsedUrl = parse(req.url!, true)
    handle(req, res, parsedUrl)
  })

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io',
    cors: {
      origin: process.env.NEXTAUTH_URL ?? `http://localhost:${port}`,
      credentials: true,
    },
    transports: ['websocket', 'polling'],
  })

  // Store globally so API route handlers can emit events
  setIO(io)
  registerSocketHandlers(io)

  httpServer.listen(port, () => {
    console.log(`\n🚀 QA Hub ready at http://localhost:${port}`)
    console.log(`   Mode:      ${dev ? 'development' : 'production'}`)
    console.log(`   Socket.io: ws://localhost:${port}/socket.io\n`)
  })
})
