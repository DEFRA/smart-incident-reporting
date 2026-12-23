const originalEnv = process.env

beforeEach(() => {
  jest.resetAllMocks()
})

afterEach(() => {
  process.env = { ...originalEnv }
})
