import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { findByPostcode } from '../../../services/find-location.js'

jest.mock('../../../services/find-location.js', () => ({
  findByPostcode: jest.fn()
}))

const url = constants.routes.FLOOD_CHOOSE_ADDRESS
const search = { buildingDetails: 'Test House', postcode: 'TE1 0ST' }
const selectedAddress = {
  uprn: '10001150001',
  postcode: 'TE1 0ST',
  address: 'Test House, Testtown, TE1 0ST'
}
const result = {
  resultsFound: true,
  ...search,
  showFullResults: false,
  resultsData: [selectedAddress],
  resultlength: 1
}
const apiPayload = {
  header: { totalresults: 2 },
  results: [
    { DPA: { UPRN: '10001150001', ADDRESS: 'TEST HOUSE, TESTTOWN, TE1 0ST', POSTCODE: 'TE1 0ST' } },
    { DPA: { UPRN: '10001150002', ADDRESS: 'TEST HOUSE, EXAMPLE STREET, TESTTOWN, TE1 0ST', POSTCODE: 'TE1 0ST' } }
  ]
}

describe('Flooding Choose Address Routes', () => {
  describe('GET', () => {
    it('Happy: Should return success response and display matching addresses', async () => {
      findByPostcode.mockResolvedValueOnce({ payload: apiPayload })
      const response = await submitGetRequest({ url }, 'Choose an address', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: search
      })
      expect(findByPostcode).toHaveBeenCalledWith('TE1 0ST')
      expect(response.payload).toContain('Test House, Testtown, TE1 0ST')
      expect(response.payload).toContain('Test House, Example Street, Testtown, TE1 0ST')
      expect(response.payload).toContain('2 addresses found for')
    })

    it('Happy: Should show postcode results when building details are omitted', async () => {
      findByPostcode.mockResolvedValueOnce({ payload: apiPayload })
      const response = await submitGetRequest({ url }, 'Choose an address', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: { postcode: search.postcode }
      })
      const cachedResult = response.request.yar.get(constants.redisKeys.FLOOD_CHOOSE_ADDRESS)
      expect(findByPostcode).toHaveBeenCalledWith(search.postcode)
      expect(cachedResult.buildingDetails).toBe('')
      expect(cachedResult.resultsData).toHaveLength(2)
      expect(response.payload).toContain('Test House, Testtown, TE1 0ST')
    })

    it('Happy: Should deduplicate addresses with the same UPRN', async () => {
      const duplicatePayload = { ...apiPayload, results: [...apiPayload.results, apiPayload.results[0]] }
      findByPostcode.mockResolvedValueOnce({ payload: duplicatePayload })
      const response = await submitGetRequest({ url }, 'Choose an address', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: search
      })
      expect(response.request.yar.get(constants.redisKeys.FLOOD_CHOOSE_ADDRESS).resultsData).toHaveLength(2)
      expect(response.payload).toContain('2 addresses found for')
    })

    it('Happy: Should use cached postcode data when only building details change', async () => {
      const response = await submitGetRequest({ url }, 'Choose an address', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: { ...search, buildingDetails: 'Test House' },
        [constants.redisKeys.FLOOD_CHOOSE_ADDRESS]: { ...result, buildingDetails: 'Other House' },
        'flooding-postcode-details': apiPayload
      })
      expect(response.payload).toContain('Test House, Testtown, TE1 0ST')
      expect(findByPostcode).not.toHaveBeenCalled()
    })

    it('Sad: Should display no address found when postcode returns no results', async () => {
      findByPostcode.mockResolvedValueOnce({ payload: { header: { totalresults: 0 } } })
      const response = await submitGetRequest({ url }, 'No address found', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: search
      })
      expect(response.payload).toContain('Check you have entered the correct postcode.')
      expect(response.payload).toContain(`href="${constants.routes.FLOOD_LOCATION_ADDRESS}"`)
    })

    it('Happy: Should show all results when building details do not match any address', async () => {
      findByPostcode.mockResolvedValueOnce({ payload: apiPayload })
      const response = await submitGetRequest({ url }, 'Choose an address', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: { ...search, buildingDetails: 'Other House' }
      })
      expect(response.payload).toContain('We could not find an address that matches')
      expect(response.payload).toContain('Test House, Testtown, TE1 0ST')
    })

    it('Happy: Should return cached results when postcode and building details are unchanged', async () => {
      const response = await submitGetRequest({ url }, 'Choose an address', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: search,
        [constants.redisKeys.FLOOD_CHOOSE_ADDRESS]: result
      })
      expect(response.payload).toContain('Test House, Testtown, TE1 0ST')
      expect(findByPostcode).not.toHaveBeenCalled()
    })

    it('Happy: Should preselect previously chosen address when returning to the page', async () => {
      const response = await submitGetRequest({ url }, 'Choose an address', constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_FIND_ADDRESS]: search,
        [constants.redisKeys.FLOOD_CHOOSE_ADDRESS]: result,
        [constants.redisKeys.FLOOD_CONFIRM_ADDRESS]: { selectedAddress: [selectedAddress] }
      })
      expect(response.payload).toContain('value="10001150001" checked')
    })
  })

  describe('POST', () => {
    it('Happy: accepts valid selection and redirects to confirm address', async () => {
      const response = await submitPostRequest({ url, payload: { answerId: selectedAddress.uprn } }, constants.statusCodes.REDIRECT, {
        [constants.redisKeys.FLOOD_CHOOSE_ADDRESS]: result
      })
      expect(response.headers.location).toBe(constants.routes.FLOOD_CONFIRM_ADDRESS)
      expect(response.request.yar.get(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)).toEqual({ selectedAddress: [selectedAddress] })
    })

    it('Happy: accepts a string selection for a numeric UPRN', async () => {
      const numericAddress = { ...selectedAddress, uprn: Number(selectedAddress.uprn) }
      const response = await submitPostRequest({ url, payload: { answerId: selectedAddress.uprn } }, constants.statusCodes.REDIRECT, {
        [constants.redisKeys.FLOOD_CHOOSE_ADDRESS]: { ...result, resultsData: [numericAddress] }
      })
      expect(response.headers.location).toBe(constants.routes.FLOOD_CONFIRM_ADDRESS)
      expect(response.request.yar.get(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)).toEqual({ selectedAddress: [numericAddress] })
    })

    it('Sad: rejects a selection when the search returned no results', async () => {
      const response = await submitPostRequest({ url, payload: { answerId: selectedAddress.uprn } }, constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_CHOOSE_ADDRESS]: { resultsFound: false, ...search }
      })
      expect(response.payload).toContain('Select an address')
      expect(response.request.yar.get(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)).toBeNull()
    })

    it.each([undefined, '99999999999'])('Sad: rejects an absent or unknown selection: %s', async answerId => {
      const payload = answerId ? { answerId } : {}
      const response = await submitPostRequest({ url, payload }, constants.statusCodes.OK, {
        [constants.redisKeys.FLOOD_CHOOSE_ADDRESS]: result
      })
      expect(response.payload).toContain('There is a problem')
      expect(response.payload).toContain('Select an address')
      expect(response.request.yar.get(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)).toBeNull()
    })
  })

  it('redirects to search when there are no search details or results', async () => {
    const getResponse = await submitGetRequest({ url }, null, constants.statusCodes.REDIRECT)
    expect(getResponse.headers.location).toBe(constants.routes.FLOOD_FIND_ADDRESS)
    const postResponse = await submitPostRequest({ url, payload: { answerId: selectedAddress.uprn } })
    expect(postResponse.headers.location).toBe(constants.routes.FLOOD_FIND_ADDRESS)
  })
})
