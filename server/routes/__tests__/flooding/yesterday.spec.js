import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import moment from 'moment'

const url = constants.routes.FLOOD_YESTERDAY
const header = 'What time yesterday?'

const getDateTime = time => {
  const yesterday = moment().subtract(1, 'days').format('YYYY-MM-DD')
  const timeParts = time.split(':')
  const hour = timeParts[0]
  const minute = timeParts[1].slice(0, -2)
  const period = timeParts[1].slice(-2)
  return moment(`${yesterday} ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} ${period.toLowerCase()}`, 'YYYY-MM-DD hh:mm a')
}

describe(url, () => {
  describe('GET', () => {
    it('Should return success response and correct view', async () => {
      await submitGetRequest({ url }, header)
    })

    it('Should prefill saved time', async () => {
      const sessionData = {
        [constants.redisKeys.FLOOD_YESTERDAY]: '9:30am'
      }
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, sessionData)
      expect(response.payload).toContain('value="9:30am"')
    })
  })

  describe('POST', () => {
    it('Should accept a valid time and redirect to flood impact', async () => {
      const time = '9:30am'
      const response = await submitPostRequest({ url, payload: { time } })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_IMPACT)
      expect(response.request.yar.get(constants.redisKeys.FLOOD_YESTERDAY)).toEqual('9:30am')
      expect(response.request.yar.get(constants.redisKeys.FLOOD_WHEN)).toEqual(getDateTime(time).toISOString())
    })

    it('Should normalize a single-digit minute', async () => {
      const response = await submitPostRequest({ url, payload: { time: '1:5am' } })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_IMPACT)
      expect(response.request.yar.get(constants.redisKeys.FLOOD_YESTERDAY)).toEqual('1:05am')
    })

    it('Should normalize an uppercase period', async () => {
      const response = await submitPostRequest({ url, payload: { time: '12:30AM' } })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_IMPACT)
      expect(response.request.yar.get(constants.redisKeys.FLOOD_YESTERDAY)).toEqual('12:30am')
    })

    it('Should return an error when no time is provided', async () => {
      const response = await submitPostRequest({ url, payload: {} }, constants.statusCodes.OK)
      expect(response.payload).toContain('There is a problem')
      expect(response.payload).toContain('Enter a time')
    })

    it('Should return an error for an invalid time', async () => {
      const response = await submitPostRequest({ url, payload: { time: 'abc' } }, constants.statusCodes.OK)
      expect(response.payload).toContain('There is a problem')
      expect(response.payload).toContain('Enter a real time')
    })

    it('Should reject minutes outside 0 to 59', async () => {
      const response = await submitPostRequest({ url, payload: { time: '10:75am' } }, constants.statusCodes.OK)
      expect(response.payload).toContain('There is a problem')
      expect(response.payload).toContain('Enter a real time')
    })
  })
})
