import constants from '../../utils/constants.js'
import { getErrorSummary } from '../../utils/helpers.js'

const optionNow = 1
const optionYesterday = 2
const optionAnotherDay = 3

const handlers = {
  get: async (request, h) => {
    return h.view(constants.views.FLOOD_WHEN, {
      ...getContext(request)
    })
  },
  post: async (request, h) => {
    let { answerId } = request.payload

    const errorSummary = validatePayload(answerId)
    if (errorSummary.errorList.length > 0) {
      return h.view(constants.views.FLOOD_WHEN, {
        errorSummary,
        ...getContext(request)
      })
    }

    answerId = Number(answerId)
    request.yar.set(constants.redisKeys.DATE_TIME_OPTION, answerId)

    if (answerId === optionNow) {
      request.yar.set(constants.redisKeys.FLOOD_WHEN, (new Date()).toISOString())
      return h.redirect(constants.routes.FLOOD_IMPACT)
    } else if (answerId === optionYesterday) {
      return h.redirect(constants.routes.FLOOD_YESTERDAY)
    } else if (answerId === optionAnotherDay) {
      return h.redirect(constants.routes.FLOOD_DATE_AND_TIME)
    } else {
      // do nothing
    }
    return h.redirect(constants.routes.FLOOD_DATE_AND_TIME)
  }
}

const getContext = request => {
  const answer = request.yar.get(constants.redisKeys.DATE_TIME_OPTION)
  return {
    answer,
    optionNow,
    optionYesterday,
    optionAnotherDay
  }
}

const validatePayload = answerId => {
  const errorSummary = getErrorSummary()
  if (!answerId || ![optionNow, optionYesterday, optionAnotherDay].includes(Number(answerId))) {
    errorSummary.errorList.push({
      text: 'Select when the flooding happened',
      href: '#answerId'
    })
  }
  return errorSummary
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_WHEN,
    handler: handlers.get
<<<<<<< HEAD
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_WHEN,
    handler: handlers.post
=======
>>>>>>> flood
  }
]
