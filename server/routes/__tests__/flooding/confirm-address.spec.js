import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'

const url = constants.routes.FLOOD_CONFIRM_ADDRESS
const question = questionSets.FLOODING.questions.FLOOD_LOCATION_ADDRESS
const baseAnswer = {
  questionId: question.questionId,
  questionAsked: question.text,
  questionResponse: true
}
const selectedAddress = [{
  uprn: '10001150001',
  address: 'Test House, 5, Example Street, Testtown, TE1 0ST',
  postcode: 'TE1 0ST'
}]
const session = { [constants.redisKeys.FLOOD_CONFIRM_ADDRESS]: { selectedAddress } }

describe('Flooding confirm address', () => {
  it('displays the selected address and alternative links', async () => {
    const response = await submitGetRequest({ url }, 'Confirm address', constants.statusCodes.OK, session)
    expect(response.payload).toContain('Test House, 5, Example Street<br>Testtown<br>TE1 0ST')
    expect(response.payload).toContain(`href="${constants.routes.FLOOD_CHOOSE_ADDRESS}"`)
    expect(response.payload).toContain(`href="${constants.routes.FLOOD_LOCATION_ADDRESS}"`)
  })

  it('splits a long address across two lines', async () => {
    const longAddress = {
      [constants.redisKeys.FLOOD_CONFIRM_ADDRESS]: {
        selectedAddress: [{
          address: 'Testco Ltd, Unit 5, The Business Quarter, Long Lane, Meadow Court, Testville, TE2 1LP'
        }]
      }
    }
    const response = await submitGetRequest({ url }, 'Confirm address', constants.statusCodes.OK, longAddress)
    expect(response.payload).toContain('Testco Ltd, Unit 5, The Business Quarter, Long Lane<br>Meadow Court<br>Testville<br>TE2 1LP')
  })

  it('saves the confirmed address and continues to when', async () => {
    const response = await submitPostRequest({ url }, constants.statusCodes.REDIRECT, session)
    expect(response.headers.location).toBe(constants.routes.FLOOD_WHEN)
    expect(response.request.yar.get(question.key)).toEqual([{
      ...baseAnswer,
      answerId: question.answers.addressLine1.answerId,
      otherDetails: 'Test House, 5, Example Street'
    }, {
      ...baseAnswer,
      answerId: question.answers.addressLine2.answerId,
      otherDetails: ''
    }, {
      ...baseAnswer,
      answerId: question.answers.townOrCity.answerId,
      otherDetails: 'Testtown'
    }, {
      ...baseAnswer,
      answerId: question.answers.county.answerId,
      otherDetails: ''
    }, {
      ...baseAnswer,
      answerId: question.answers.postcode.answerId,
      otherDetails: 'TE1 0ST'
    }])
  })

  it('returns to address search when no address is selected', async () => {
    const getResponse = await submitGetRequest({ url }, null, constants.statusCodes.REDIRECT)
    expect(getResponse.headers.location).toBe(constants.routes.FLOOD_FIND_ADDRESS)
    const postResponse = await submitPostRequest({ url })
    expect(postResponse.headers.location).toBe(constants.routes.FLOOD_FIND_ADDRESS)
  })
})
