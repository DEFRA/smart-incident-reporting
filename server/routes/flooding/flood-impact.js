import constants from '../../utils/constants.js'
import { getErrorSummary } from '../../utils/helpers.js'
import { questionSets } from '../../utils/question-sets.js'

const question = questionSets.FLOODING.questions.FLOOD_IMPACT
const floodRiskQuestion = questionSets.FLOODING.questions.FLOOD_RISK
const answerOptions = Object.values(question.answers)

const getPageTitle = request => {
  const selectedRisk = request.yar.get(floodRiskQuestion.key)?.[0]?.answerId
  return selectedRisk === floodRiskQuestion.answers.recent.answerId
    ? 'What flooded?'
    : 'What is at risk from flooding?'
}

const getContext = request => {
  const selectedRisk = request.yar.get(floodRiskQuestion.key)?.[0]?.answerId
  if (!Object.values(floodRiskQuestion.answers).some(answer => answer.answerId === selectedRisk)) {
    return null
  }

  return {
    question,
    pageTitle: getPageTitle(request),
    answers: request.yar.get(question.key)
  }
}

const validatePayload = answerIds => {
  const validIds = new Set(answerOptions.map(answer => String(answer.answerId)))
  const errorSummary = getErrorSummary()
  if (answerIds.length === 0 || answerIds.some(id => !validIds.has(id))) {
    errorSummary.errorList.push({
      text: 'Select at least one option',
      href: '#answerId'
    })
  }
  return errorSummary
}

const buildAnswers = (answerIds, pageTitle) => {
  const unknownAnswerId = String(question.answers.iDontKnow.answerId)
  const selectedIds = answerIds.includes(unknownAnswerId)
    ? [unknownAnswerId]
    : answerOptions
      .filter(answer => answerIds.includes(String(answer.answerId)))
      .map(answer => String(answer.answerId))

  return selectedIds.map(answerId => ({
    questionId: question.questionId,
    questionAsked: pageTitle,
    questionResponse: true,
    answerId: Number(answerId)
  }))
}

const handlers = {
  get: async (request, h) => {
    const context = getContext(request)
    if (!context) {
      return h.redirect(constants.routes.FLOOD_RISK)
    }

    return h.view(constants.views.FLOOD_IMPACT, context)
  },
  post: async (request, h) => {
    const context = getContext(request)
    if (!context) {
      return h.redirect(constants.routes.FLOOD_RISK)
    }

    let { answerId } = request.payload
    if (!Array.isArray(answerId)) {
      answerId = answerId === undefined ? [] : [answerId]
    }
    const answerIds = answerId.map(String)
    const errorSummary = validatePayload(answerIds)
    if (errorSummary.errorList.length > 0) {
      return h.view(constants.views.FLOOD_IMPACT, {
        ...context,
        errorSummary
      })
    }

    request.yar.set(question.key, buildAnswers(answerIds, context.pageTitle))
    return h.redirect(constants.routes.FLOOD_REPORT)
  }
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_IMPACT,
    handler: handlers.get
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_IMPACT,
    handler: handlers.post
  }
]
