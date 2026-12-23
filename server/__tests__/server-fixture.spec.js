import { getServer } from '../__test-helpers__/server-fixture.js'

describe('server fixture', () => {
  let previousServer

  beforeEach(() => {
    expect(getServer()).not.toBe(previousServer)
    expect(getServer().app.testMarker).toBeUndefined()
    previousServer = getServer()
  })

  it.each([1, 2])('provides a fresh initialized server for test %i', () => {
    expect(getServer().listener.listening).toBe(false)
    getServer().app.testMarker = true
  })
})
