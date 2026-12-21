import { submitGetRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'

const url = constants.routes.FLOOD_IMPACT

describe(url, () => {
  it('Should return success response and correct view', async () => {
    const response = await submitGetRequest({ url }, 'FLOOD IMPACT')
    expect(response.statusCode).toBe(constants.statusCodes.OK)
  })
})
