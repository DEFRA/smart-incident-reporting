import constants from './constants.js'
import { questionSets } from './question-sets.js'

const floodRiskAnswers = questionSets.FLOODING.questions.FLOOD_RISK.answers

// Where to go once the flood date/time has been captured
const getNextRouteAfterWhen = request => {
  const answers = request.yar.get(constants.redisKeys.FLOOD_RISK)
  const recentFlood = answers?.some(a => a.answerId === floodRiskAnswers.recent.answerId)
  return recentFlood ? constants.routes.FLOOD_WHAT_RISK : constants.routes.FLOOD_WHAT_FLOODED
}

export { getNextRouteAfterWhen }
