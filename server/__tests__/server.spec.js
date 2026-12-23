import { createServer, init } from '../index.js'
import serverOptions from '../__test-helpers__/server-options.js'

describe('server initialization', () => {
  let server

  afterEach(async () => {
    if (server) {
      await server.stop()
    }
  })

  it('initializes without listening when requested', async () => {
    server = await createServer({ ...serverOptions, port: 0 })
    await init(server, { listen: false })

    expect(server.listener.listening).toBe(false)
    const response = await server.inject('/water-pollution/health')
    expect(response.statusCode).toBe(200)
    expect(response.result).toEqual({ status: 'ok' })
  })

  it('listens by default', async () => {
    const log = jest.spyOn(console, 'log').mockImplementation(() => {})
    try {
      server = await createServer({ ...serverOptions, port: 0 })
      await init(server)

      expect(server.listener.listening).toBe(true)
      expect(log).toHaveBeenCalled()
    } finally {
      log.mockRestore()
    }
  })
})
