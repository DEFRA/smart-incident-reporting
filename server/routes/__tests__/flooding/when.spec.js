<<<<<<< HEAD
import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'

describe('when', () => {
  it('GET /flooding/when renders', async () => {
    await submitGetRequest({ url: constants.routes.FLOOD_WHEN }, 'When did the flooding happen?')
  })
  it('GET /flooding/when pre-selects the saved option', async () => {
    const response = await submitGetRequest({ url: constants.routes.FLOOD_WHEN }, 'When did the flooding happen?', constants.statusCodes.OK, { 'date-time-option': 3 })
    expect(response.payload).toContain('type="radio" value="3" checked')
  })
  it('when option 1 saves the time', async () => {
    const response = await submitPostRequest({ url: constants.routes.FLOOD_WHEN, payload: { answerId: 1 } })
    expect(new Date(response.request.yar.get(constants.redisKeys.FLOOD_WHEN)).getTime()).not.toBeNaN()
  })
  it.each([
    [1, constants.routes.FLOOD_IMPACT],
    [2, constants.routes.FLOOD_YESTERDAY],
    [3, constants.routes.FLOOD_DATE_AND_TIME]
  ])('when option %s redirects to %s', async (answerId, location) => {
    const response = await submitPostRequest({ url: constants.routes.FLOOD_WHEN, payload: { answerId } }, constants.statusCodes.REDIRECT)
    expect(response.headers.location).toEqual(location)
  })
  it('when shows error without an answer', async () => {
    await submitPostRequest({ url: constants.routes.FLOOD_WHEN, payload: {} }, constants.statusCodes.OK)
=======
import { submitGetRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'

const url = constants.routes.FLOOD_WHEN
const header = 'WHEN'

describe(url, () => {
  describe('GET', () => {
    it(`Should return success response and correct view for ${url}`, async () => {
      await submitGetRequest({ url }, header)
    })
>>>>>>> flood
  })
})
