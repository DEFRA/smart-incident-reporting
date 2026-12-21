import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import captchaCheck from '../../../services/captchaCheck.js'

jest.mock('../../../services/captchaCheck.js', () => ({
  validate: jest.fn()
}))

const url = constants.routes.FLOOD_FIND_ADDRESS
const payload = {
  buildingDetails: 'Test House',
  postcode: 'TE1 0ST',
  'frc-captcha-response': 'test-response'
}

describe('Flooding find address', () => {
  it('displays the search form and captcha widget', async () => {
    const response = await submitGetRequest({ url }, 'Find your address')
    expect(response.payload).toContain('id="friendly-captcha"')
  })

  it('displays the search form with saved search details', async () => {
    const response = await submitGetRequest({ url }, 'Find your address', constants.statusCodes.OK, {
      [constants.redisKeys.FLOOD_FIND_ADDRESS]: { buildingDetails: 'Test House', postcode: 'TE1 0ST' }
    })
    expect(response.payload).toContain('value="Test House"')
    expect(response.payload).toContain('value="TE1 0ST"')
    expect(response.payload).toContain(`href="${constants.routes.FLOOD_LOCATION_ADDRESS}"`)
  })

  it('displays the search form when the counter already has a value', async () => {
    const response = await submitGetRequest({ url }, 'Find your address', constants.statusCodes.OK, {
      [constants.redisKeys.COUNTER]: 5
    })
    expect(response.payload).toContain('Find your address')
  })

  it('validates captcha, saves the sanitised search and continues', async () => {
    captchaCheck.validate.mockResolvedValueOnce('success')
    const response = await submitPostRequest({
      url,
      payload: { ...payload, postcode: 'TE1 &-0ST' }
    }, constants.statusCodes.REDIRECT, { [constants.redisKeys.COUNTER]: 0 })
    expect(captchaCheck.validate).toHaveBeenCalledWith('test-response', undefined)
    expect(response.headers.location).toBe(constants.routes.FLOOD_CHOOSE_ADDRESS)
    expect(response.request.yar.get(constants.redisKeys.FLOOD_FIND_ADDRESS)).toEqual({
      buildingDetails: 'Test House',
      postcode: 'TE1 0ST'
    })
    expect(response.request.yar.get(constants.redisKeys.FRIENDLY_CAPTCHA_COMPLETED)).toBe(true)
    expect(response.request.yar.get(constants.redisKeys.COUNTER)).toBe(1)
  })

  it('accepts a valid postcode without building details', async () => {
    captchaCheck.validate.mockResolvedValueOnce('success')
    const response = await submitPostRequest({ url, payload: { ...payload, buildingDetails: '' } })
    expect(response.headers.location).toBe(constants.routes.FLOOD_CHOOSE_ADDRESS)
    expect(response.request.yar.get(constants.redisKeys.FLOOD_FIND_ADDRESS)).toEqual({
      buildingDetails: '',
      postcode: 'TE1 0ST'
    })
  })

  it.each([
    ['failed', 'TE1 0ST', 'You cannot continue until Friendly Captcha'],
    ['unavailable', 'TE1 0ST', 'You cannot continue until Friendly Captcha'],
    ['success', '', 'Enter a postcode'],
    ['success', 'INVALID', 'Enter a full postcode']
  ])('shows an error when captcha is %s and postcode is %s', async (captchaStatus, postcode, error) => {
    captchaCheck.validate.mockResolvedValueOnce(captchaStatus)
    const response = await submitPostRequest({ url, payload: { ...payload, postcode } }, constants.statusCodes.OK)
    expect(response.payload).toContain(error)
    expect(response.request.yar.get(constants.redisKeys.FLOOD_FIND_ADDRESS)).toBeNull()
    expect(response.request.yar.get(constants.redisKeys.FRIENDLY_CAPTCHA_COMPLETED)).toBeNull()
  })

  it('redirects to exceeded attempts when the search limit has been passed', async () => {
    captchaCheck.validate.mockResolvedValueOnce('success')
    const response = await submitPostRequest({ url, payload }, constants.statusCodes.REDIRECT, {
      [constants.redisKeys.COUNTER]: 11
    })
    expect(response.headers.location).toBe(constants.routes.FLOOD_EXCEEDED_ATTEMPTS)
    expect(response.request.yar.get(constants.redisKeys.FLOOD_FIND_ADDRESS)).toBeNull()
  })
})
