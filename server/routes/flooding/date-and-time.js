import constants from '../../utils/constants.js'
import { getErrorSummary } from '../../utils/helpers.js'
import { formatTime } from '../../utils/time-helpers.js'
import { getNextRouteAfterWhen } from '../../utils/flood-helpers.js'
import {
  dateValidateAndError,
  fieldErrorClasses,
  getDateErrors,
  validatePayload as validateDate
} from '../../utils/date-helpers.js'
import moment from 'moment'

const maxDaysAgo = 7

const handlers = {
  get: async (request, h) => {
    return h.view(constants.views.FLOOD_DATE_AND_TIME, {
      fieldErrorClasses,
      getDateErrors,
      validateAndError: dateValidateAndError(),
      ...getContext(request)
    })
  },
  post: async (request, h) => {
    const validateAndError = dateValidateAndError()
    const payload = {
      day: request.payload['date-day'],
      month: request.payload['date-month'],
      year: request.payload['date-year']
    }
    const { time } = request.payload

    const errorSummary = getErrorSummary()
    const { errorSummary: dateErrors, date } = validateDate(payload, validateAndError, maxDaysAgo)
    errorSummary.errorList.push(...dateErrors.errorList)

    const formattedTime = time ? formatTime(time) : undefined
    let dateTime
    if (!time) {
      errorSummary.errorList.push({ text: 'Enter a time', href: '#time' })
    } else if (formattedTime === 'INVALID_TIME_FORMAT') {
      errorSummary.errorList.push({ text: 'Enter a real time, for example 11:35am or 2:35pm', href: '#time' })
    } else if (date) {
      dateTime = getDateTime(date, formattedTime)
      if (!dateTime.isBefore(moment())) {
        errorSummary.errorList.push({ text: 'Enter a time in the past', href: '#time' })
      }
    }

    if (errorSummary.errorList.length > 0) {
      return h.view(constants.views.FLOOD_DATE_AND_TIME, {
        errorSummary,
        validateAndError,
        fieldErrorClasses,
        getDateErrors,
        ...payload,
        time
      })
    }

    const dateString = date.format('YYYY-MM-DD')
    request.yar.set(constants.redisKeys.FLOOD_DATE_AND_TIME, { dateString, time: formattedTime, payload })
    request.yar.set(constants.redisKeys.FLOOD_WHEN, dateTime.toISOString())
    return h.redirect(getNextRouteAfterWhen(request))
  }
}

const getContext = request => {
  const answers = request.yar.get(constants.redisKeys.FLOOD_DATE_AND_TIME)
  return {
    day: answers?.payload.day || '',
    month: answers?.payload.month || '',
    year: answers?.payload.year || '',
    time: answers?.time || ''
  }
}

const getDateTime = (date, time) => {
  const minusTwo = -2
  const timeParts = time.split(':')
  const hour = timeParts[0]
  const minute = timeParts[1].slice(0, minusTwo)
  const period = timeParts[1].slice(minusTwo)
  return moment(`${date.format('YYYY-MM-DD')} ${hour.padStart(2, '0')}:${minute.padStart(2, '0')} ${period.toLowerCase()}`, 'YYYY-MM-DD hh:mm a')
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_DATE_AND_TIME,
    handler: handlers.get
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_DATE_AND_TIME,
    handler: handlers.post
  }
]
