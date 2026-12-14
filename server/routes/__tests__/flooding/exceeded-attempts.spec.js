import { submitGetRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'

describe('Flooding exceeded attempts', () => {
  it('explains the limit and links to manual address entry', async () => {
    const response = await submitGetRequest(
      { url: constants.routes.FLOOD_EXCEEDED_ATTEMPTS },
      'You have made too many searches'
    )
    expect(response.payload).toContain('You cannot search for more addresses right now.')
    expect(response.payload).toContain(`href="${constants.routes.FLOOD_LOCATION_ADDRESS}"`)
    expect(response.payload).toContain('Enter address manually')
  })
})
