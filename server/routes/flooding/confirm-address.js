import constants from '../../utils/constants.js'
import { questionSets } from '../../utils/question-sets.js'

const addressQuestion = questionSets.FLOODING.questions.FLOOD_LOCATION_ADDRESS

const handlers = {
  get: async (request, h) => {
    const selectedAddress = request.yar.get(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)?.selectedAddress
    if (!selectedAddress?.[0]?.address) {
      return h.redirect(constants.routes.FLOOD_FIND_ADDRESS)
    }

    return h.view(constants.views.FLOOD_CONFIRM_ADDRESS, {
      ...formatAddress(selectedAddress[0].address),
      chooseAddress: constants.routes.FLOOD_CHOOSE_ADDRESS,
      enterAddress: constants.routes.FLOOD_LOCATION_ADDRESS
    })
  },
  post: async (request, h) => {
    const selectedAddress = request.yar.get(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)?.selectedAddress
    if (!selectedAddress?.[0]?.address) {
      return h.redirect(constants.routes.FLOOD_FIND_ADDRESS)
    }

    request.yar.set(constants.redisKeys.FLOOD_LOCATION_ADDRESS, buildAddressAnswers(selectedAddress))
    return h.redirect(constants.routes.FLOOD_WHEN)
  }
}

const formatAddress = address => {
  const MAX_LINE_LENGTH = 60
  const addressParts = address.split(',').map(part => part.trim())
  const n = 2
  const baseSegments = addressParts.slice(0, -n)
  const townOrCity = addressParts[addressParts.length - 2]
  const postcode = addressParts[addressParts.length - 1]
  let addressLine1 = ''
  let addressLine2 = ''
  const joinSegment = (line, segment) => line + (line ? ', ' : '') + segment

  for (const segment of baseSegments) {
    const nextLine = joinSegment(addressLine1, segment)
    if (nextLine.length <= MAX_LINE_LENGTH) {
      addressLine1 = nextLine
    } else {
      addressLine2 = joinSegment(addressLine2, segment)
    }
  }

  return { addressLine1, addressLine2, townOrCity, postcode }
}

const buildAddressAnswers = selectedAddress => {
  const address = { ...formatAddress(selectedAddress[0].address), county: '' }
  return Object.entries(addressQuestion.answers).map(([field, answer]) => ({
    questionId: addressQuestion.questionId,
    questionAsked: addressQuestion.text,
    questionResponse: true,
    answerId: answer.answerId,
    otherDetails: address[field]
  }))
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_CONFIRM_ADDRESS,
    handler: handlers.get
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_CONFIRM_ADDRESS,
    handler: handlers.post
  }
]
