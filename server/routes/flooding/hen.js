import constants from '../../utils/constants.js'
import { getErrorSummary } from '../../utils/helpers.js'
import { formatTime } from '../../utils/time-helpers.js'
import { getNextRouteAfterWhen } from '../../utils/flood-helpers.js'
import moment from 'moment'

const handlers = {
  get: async (request, h) => {
    return h.view(constants.views.FLOOD_YESTERDAY, {
      ...getContext(request)
    })
  },
  post: async (request, h) => {
    const { time } = request.payload

    const errorSummary = validatePayload(time)
    if (errorSummary.errorList.length > 0) {
      return h.view(constants.views.FLOOD_YESTERDAY, {
        errorSummary,
        ...request.payload
      })
    }
    const formattedTime = formatTime(time)
    const dateTime = getDateTime(formattedTime)
    request.yar.set(constants.redisKeys.FLOOD_YESTERDAY, formattedTime)
    request.yar.set(constants.redisKeys.FLOOD_WHEN, dateTime.toISOString())
    return h.redirect(request.yar.get(constants.redisKeys.REFERER) || getNextRouteAfterWhen(request))
  }
}

const validatePayload = (time) => {
  const errorSummary = getErrorSummary()
  if (!time) {
    errorSummary.errorList.push({
      text: 'Enter a time',
      href: '#time'
    })
  } else if (formatTime(time) === 'INVALID_TIME_FORMAT') {
    errorSummary.errorList.push({
      text: 'Enter a real time, for example 11:35am or 2:35pm',
      href: '#time'
    })
  }
  return errorSummary
}

const getContext = request => {
  const time = request.yar.get(constants.redisKeys.FLOOD_YESTERDAY)
  return {
    time
  }
}

const getDateTime = (time) => {
  const minusTwo = -2
  const yesterday = moment().subtract(1, 'days').format('YYYY-MM-DD')
  const timeParts = time.split(':')
  const hour = timeParts[0]
  const minute = timeParts[1].slice(0, minusTwo)
  const period = timeParts[1].slice(minusTwo)
  return moment(`${yesterday} ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} ${period.toLowerCase()}`, 'YYYY-MM-DD hh:mm a')
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_YESTERDAY,
    handler: handlers.get
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_YESTERDAY,
    handler: handlers.post
  }
]
