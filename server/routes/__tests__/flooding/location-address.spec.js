import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'

const url = constants.routes.FLOOD_LOCATION_ADDRESS
const question = questionSets.FLOODING.questions.FLOOD_LOCATION_ADDRESS
const baseAnswer = {
  questionId: question.questionId,
  questionAsked: question.text,
  questionResponse: true
}

const payload = {
  addressLine1: 'Address Line 1',
  addressLine2: 'Address Line 2',
  townOrCity: 'Testtown',
  county: 'Testshire',
  postcode: 'TE1 0ST'
}

describe('Flooding Location Address Routes', () => {
  describe('GET', () => {
    it('Should return success response and correct view', async () => {
      await submitGetRequest({ url }, question.text)
    })
  })

  describe('POST', () => {
    it('Happy: accepts a complete address with valid postcode', async () => {
      const response = await submitPostRequest({ url, payload })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_WHEN)
      expect(response.request.yar.get(question.key)).toEqual([{
        ...baseAnswer,
        answerId: question.answers.addressLine1.answerId,
        otherDetails: payload.addressLine1
      }, {
        ...baseAnswer,
        answerId: question.answers.addressLine2.answerId,
        otherDetails: payload.addressLine2
      }, {
        ...baseAnswer,
        answerId: question.answers.townOrCity.answerId,
        otherDetails: payload.townOrCity
      }, {
        ...baseAnswer,
        answerId: question.answers.county.answerId,
        otherDetails: payload.county
      }, {
        ...baseAnswer,
        answerId: question.answers.postcode.answerId,
        otherDetails: payload.postcode
      }])
    })

    it('Happy: accepts a partial address with only mandatory fields', async () => {
      const { addressLine1, townOrCity, postcode } = payload
      const response = await submitPostRequest({ url, payload: { addressLine1, townOrCity, postcode } })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_WHEN)
      expect(response.request.yar.get(question.key)).toEqual([{
        ...baseAnswer,
        answerId: question.answers.addressLine1.answerId,
        otherDetails: addressLine1
      }, {
        ...baseAnswer,
        answerId: question.answers.townOrCity.answerId,
        otherDetails: townOrCity
      }, {
        ...baseAnswer,
        answerId: question.answers.postcode.answerId,
        otherDetails: postcode
      }])
    })

    it('Happy: strips special characters from postcode', async () => {
      const response = await submitPostRequest({ url, payload: { ...payload, postcode: 'TE1 &^%--0ST' } })
      expect(response.headers.location).toEqual(constants.routes.FLOOD_WHEN)
      expect(response.request.yar.get(question.key)).toEqual(
        expect.arrayContaining([expect.objectContaining({
          answerId: question.answers.postcode.answerId,
          otherDetails: 'TE1 0ST'
        })])
      )
    })

    it('Sad: errors when no fields provided', async () => {
      const response = await submitPostRequest({ url, payload: {} }, constants.statusCodes.OK)
      expect(response.payload).toContain('There is a problem')
      expect(response.payload).toContain('Enter the first line of the address, for example house number and street')
      expect(response.payload).toContain('Enter a town or city')
      expect(response.payload).toContain('Enter a postcode')
      expect(response.request.yar.get(question.key)).toBeNull()
    })

    it('Sad: errors on invalid postcode and retains entered fields', async () => {
      const response = await submitPostRequest(
        { url, payload: { ...payload, postcode: 'INVALID123' } },
        constants.statusCodes.OK
      )
      expect(response.payload).toContain('There is a problem')
      expect(response.payload).toContain('Enter a full postcode, for example W1 8QS')
      expect(response.payload).toContain('value="Address Line 1"')
    })
  })
})
