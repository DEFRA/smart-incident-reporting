import constants from '../constants.js'
import { questionSets } from '../question-sets.js'
import { getNextRouteAfterWhen } from '../flood-helpers.js'

const { answers } = questionSets.FLOODING.questions.FLOOD_RISK

const requestWith = floodRisk => ({
  yar: { get: key => (key === constants.redisKeys.FLOOD_RISK ? floodRisk : undefined) }
})

describe('getNextRouteAfterWhen', () => {
  it('goes to what-risk for a recent flood', () => {
    expect(getNextRouteAfterWhen(requestWith([{ answerId: answers.recent.answerId }]))).toEqual(constants.routes.FLOOD_WHAT_RISK)
  })
  it.each(['now', 'soon', 'iDontKnow'])('goes to what-flooded for %s', key => {
    expect(getNextRouteAfterWhen(requestWith([{ answerId: answers[key].answerId }]))).toEqual(constants.routes.FLOOD_WHAT_FLOODED)
  })
  it('goes to what-flooded when there is no flood-risk answer', () => {
    expect(getNextRouteAfterWhen(requestWith(undefined))).toEqual(constants.routes.FLOOD_WHAT_FLOODED)
  })
})
