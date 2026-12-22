import constants from '../../utils/constants.js'
import { getErrorSummary } from '../../utils/helpers.js'
import { maxLength } from '../../utils/validation.js'
import { questionSets } from '../../utils/question-sets.js'

const question = questionSets.FLOODING.questions.FLOOD_REPORT
const floodRiskQuestion = questionSets.FLOODING.questions.FLOOD_RISK

const baseAnswer = {
  questionId: question.questionId,
  questionAsked: question.text,
  questionResponse: true,
  answerId: question.answers.details.answerId
}

const guidanceByFloodRisk = {
  recent: [
    'if the water was inside your home',
    'where you think the water was coming from, for example your garden or the road',
    'any other information you think is important'
  ],
  other: [
    'if the flood water is inside your home',
    'where you think the water is coming from, for example your garden or the road',
    'the direction the water is flowing',
    'any other information you think is important'
  ]
}

const handlers = {
  get: async (request, h) => {
    const context = getContext(request)
    if (!context) {
      return h.redirect(constants.routes.FLOOD_RISK)
    }

    return h.view(constants.views.FLOOD_REPORT, context)
  },
  post: async (request, h) => {
    const context = getContext(request)
    if (!context) {
      return h.redirect(constants.routes.FLOOD_RISK)
    }

    const { description } = request.payload
    const errorSummary = validatePayload(description)
    if (errorSummary.errorList.length > 0) {
      return h.view(constants.views.FLOOD_REPORT, {
        ...context,
        answers: description,
        errorSummary
      })
    }

    request.yar.set(question.key, description
      ? [{ ...baseAnswer, otherDetails: description }]
      : [])

    return h.redirect(constants.routes.FLOOD_SOURCE)
  }
}

const getContext = request => {
  const floodRiskAnswer = request.yar.get(floodRiskQuestion.key)?.[0]
  const answerIsValid = Object.values(floodRiskQuestion.answers)
    .some(answer => answer.answerId === floodRiskAnswer?.answerId)

  if (!answerIsValid) {
    return null
  }

  return {
    question,
    pageTitle: 'Can you provide more detail about the flooding?',
    bulletPoints: floodRiskAnswer.answerId === floodRiskQuestion.answers.recent.answerId
      ? guidanceByFloodRisk.recent
      : guidanceByFloodRisk.other,
    answers: request.yar.get(question.key)?.[0]?.otherDetails || ''
  }
}

const validatePayload = description => {
  const errorSummary = getErrorSummary()
  if (maxLength(description, constants.otherInformationCharacterLimit)) {
    errorSummary.errorList.push({
      text: `The description must be ${constants.otherInformationCharacterLimit} characters or less`,
      href: '#description'
    })
  }
  return errorSummary
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_REPORT,
    handler: handlers.get
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_REPORT,
    handler: handlers.post
  }
]
