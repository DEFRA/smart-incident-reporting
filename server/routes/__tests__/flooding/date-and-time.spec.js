import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import moment from 'moment'

const url = constants.routes.FLOOD_DATE_AND_TIME
const header = 'Date and time'

const getDateTime = (date, time) => {
  const timeParts = time.split(':')
  const hour = timeParts[0]
  const minute = timeParts[1].slice(0, -2)
  const period = timeParts[1].slice(-2)
  return moment(`${date.format('YYYY-MM-DD')} ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} ${period.toLowerCase()}`, 'YYYY-MM-DD hh:mm a')
}

describe(url, () => {
  describe('GET', () => {
    it('Should return success response and correct view', async () => {
      const response = await submitGetRequest({ url }, header)
      expect(response.statusCode).toBe(constants.statusCodes.OK)
      expect(response.payload).toContain('You can only report a flood that happened in the last 7 days.')
    })

    it('Should prefill saved date and time', async () => {
      const sessionData = {
        [constants.redisKeys.FLOOD_DATE_AND_TIME]: {
          dateString: '2026-12-20',
          time: '9:30am',
          payload: { day: '20', month: '12', year: '2026' }
        }
      }
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, sessionData)
      expect(response.payload).toContain('value="20"')
      expect(response.payload).toContain('value="12"')
      expect(response.payload).toContain('value="2026"')
      expect(response.payload).toContain('value="9:30am"')
    })
  })

  describe('POST', () => {
    it('Should accept a valid date and time and redirect to flood impact', async () => {
      const date = moment().subtract(3, 'days')
      const payload = {
        'date-day': date.format('D'),
        'date-month': date.format('M'),
        'date-year': date.format('YYYY'),
        time: '9:30am'
      }
      const response = await submitPostRequest({ url, payload })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_IMPACT)
      expect(response.request.yar.get(constants.redisKeys.FLOOD_DATE_AND_TIME)).toEqual({
        dateString: date.format('YYYY-MM-DD'),
        time: '9:30am',
        payload: {
          day: payload['date-day'],
          month: payload['date-month'],
          year: payload['date-year']
        }
      })
      expect(response.request.yar.get(constants.redisKeys.FLOOD_WHEN)).toEqual(getDateTime(date, '9:30am').toISOString())
    })

    it('Should accept a date 7 days ago', async () => {
      const date = moment().subtract(7, 'days')
      const payload = {
        'date-day': date.format('D'),
        'date-month': date.format('M'),
        'date-year': date.format('YYYY'),
        time: '9:30am'
      }
      const response = await submitPostRequest({ url, payload })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_IMPACT)
    })

    it('Should reject a date more than 7 days ago', async () => {
      const date = moment().subtract(8, 'days')
      const payload = {
        'date-day': date.format('D'),
        'date-month': date.format('M'),
        'date-year': date.format('YYYY'),
        time: '9:30am'
      }
      const response = await submitPostRequest({ url, payload }, constants.statusCodes.OK)
      expect(response.payload).toContain('Date must be within the last 7 days')
    })

    it('Should reject a time later today', async () => {
      const date = moment()
      const time = date.add(1, 'minutes').format('h:mma')
      const payload = {
        'date-day': date.format('D'),
        'date-month': date.format('M'),
        'date-year': date.format('YYYY'),
        time
      }
      const response = await submitPostRequest({ url, payload }, constants.statusCodes.OK)
      expect(response.payload).toContain('Enter a time in the past')
    })

    it('Should reject an invalid time', async () => {
      const date = moment().subtract(1, 'days')
      const payload = {
        'date-day': date.format('D'),
        'date-month': date.format('M'),
        'date-year': date.format('YYYY'),
        time: 'abc'
      }
      const response = await submitPostRequest({ url, payload }, constants.statusCodes.OK)
      expect(response.payload).toContain('Enter a real time')
    })

    it('Should show date and time errors together', async () => {
      const response = await submitPostRequest({
        url,
        payload: { 'date-day': '', 'date-month': '', 'date-year': '', time: '' }
      }, constants.statusCodes.OK)
      expect(response.payload).toContain('There is a problem')
      expect(response.payload).toContain('Enter a date')
      expect(response.payload).toContain('Enter a time')
    })
  })
})
