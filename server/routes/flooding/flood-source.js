import constants from '../../utils/constants.js'
import { getErrorSummary } from '../../utils/helpers.js'
import { questionSets } from '../../utils/question-sets.js'

const question = questionSets.FLOODING.questions.FLOOD_SOURCE
const floodRiskQuestion = questionSets.FLOODING.questions.FLOOD_RISK

const baseAnswer = {
  questionId: question.questionId,
  questionResponse: true
}

const handlers = {
  get: async (request, h) => {
    const context = getContext(request)

    if (!context) {
      return h.redirect(constants.routes.FLOOD_RISK)
    }

    return h.view(constants.views.FLOOD_SOURCE, context)
  },
  post: async (request, h) => {
    const context = getContext(request)
    if (!context) {
      return h.redirect(constants.routes.FLOOD_RISK)
    }

    let { answerId } = request.payload

    const errorSummary = validatePayload(answerId)
    if (errorSummary.errorList.length > 0) {
      return h.view(constants.views.FLOOD_SOURCE, {
        ...context,
        errorSummary
      })
    }

    answerId = Number(answerId)

    request.yar.set(constants.redisKeys.FLOOD_SOURCE, buildAnswers(answerId, request, context.pageTitle))

    if (answerId === question.answers.canal.answerId) {
      return h.redirect(constants.routes.FLOOD_CONTACT_CANAL_AND_RIVER_TRUST)
    } else if (answerId === question.answers.blockedRoadDrainFloodedRoad.answerId) {
      return h.redirect(constants.routes.FLOOD_CONTACT_LOCAL_COUNCIL)
    } else if (answerId === question.answers.sewerBurstWaterMain.answerId) {
      return h.redirect(constants.routes.FLOOD_CONTACT_WATER_COMPANY)
    } else if (answerId === question.answers.unknown.answerId) {
      return h.redirect(constants.routes.FLOOD_CONTACT_EA_OR_LOCAL_COUNCIL)
    } else {
      return h.redirect(constants.routes.FLOOD_LOCATION_OPTION)
    }
  }
}

const getContext = request => {
  const answer = request.yar.get(constants.redisKeys.FLOOD_RISK)?.[0]

  if (!Object.values(floodRiskQuestion.answers).some(option => option.answerId === answer?.answerId)) {
    return null
  }

  return {
    question,
    pageTitle: answer.answerId === floodRiskQuestion.answers.recent.answerId
      ? 'Where was the flooding from?'
      : question.text,
    answers: request.yar.get(question.key)
  }
}

const validatePayload = answerId => {
  const errorSummary = getErrorSummary()
  const validSelection = Object.entries(question.answers).some(([key, answer]) => {
    return key !== 'riverDetails' && answer.answerId === Number(answerId)
  })
  if (!validSelection) {
    errorSummary.errorList.push({
      text: 'Select where the flooding is from, or something else or you do not know',
      href: '#answerId'
    })
  }
  return errorSummary
}

const buildAnswers = (answerId, request, questionAsked) => {
  const answers = [{
    ...baseAnswer,
    questionAsked,
    answerId
  }]
  const { riverDetails } = request.payload
  if (answerId === question.answers.river.answerId && riverDetails) {
    answers.push({
      ...baseAnswer,
      questionAsked,
      answerId: question.answers.riverDetails.answerId,
      otherDetails: riverDetails
    })
  }
  return answers
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_SOURCE,
    handler: handlers.get
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_SOURCE,
    handler: handlers.post
  }
]
