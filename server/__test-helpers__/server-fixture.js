import { createServer, init } from '../index.js'
import serverOptions from './server-options.js'

let server

beforeEach(async () => {
  server = await createServer(serverOptions)
  await init(server, { listen: false })
})

afterEach(async () => {
  if (server) {
    await server.stop()
    server = undefined
  }
})

const getServer = () => server

export { getServer }
