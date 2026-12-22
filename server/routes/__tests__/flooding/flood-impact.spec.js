import { parse } from 'node-html-parser'
import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'

const url = constants.routes.FLOOD_IMPACT
const question = questionSets.FLOODING.questions.FLOOD_IMPACT
const floodRiskQuestion = questionSets.FLOODING.questions.FLOOD_RISK
const riskAnswer = floodRiskQuestion.answers.now.answerId
const baseAnswer = {
  questionId: question.questionId,
  questionAsked: 'What is at risk from flooding?',
  questionResponse: true
}
const sessionData = {
  [floodRiskQuestion.key]: [{ answerId: riskAnswer }],
  [question.key]: []
}

describe(url, () => {
  describe('GET', () => {
    it('shows the at-risk heading, helper text and all impact options', async () => {
      const response = await submitGetRequest({ url }, null, constants.statusCodes.OK, sessionData)
      const html = parse(response.payload)
      const checkboxes = html.querySelectorAll('input[type="checkbox"]')

      expect(html.querySelector('h1').textContent).toContain('What is at risk from flooding?')
      expect(html.textContent).toContain('Select all that apply')
      expect(checkboxes).toHaveLength(9)
      Object.values(question.answers).forEach(answer => {
        expect(html.textContent).toContain(answer.text)
      })
      expect(html.textContent).not.toContain('textarea')
    })

    it('shows the past-tense heading for a recent flood', async () => {
      const response = await submitGetRequest({ url }, null, constants.statusCodes.OK, {
        [floodRiskQuestion.key]: [{ answerId: floodRiskQuestion.answers.recent.answerId }]
      })
      expect(parse(response.payload).querySelector('h1').textContent).toContain('What flooded?')
    })

    it.each([undefined, 999])('redirects to flood risk when the prerequisite answer is invalid (%s)', async answerId => {
      const invalidSession = answerId === undefined
        ? { [floodRiskQuestion.key]: [] }
        : { [floodRiskQuestion.key]: [{ answerId }] }
      const response = await submitGetRequest({ url }, null, constants.statusCodes.REDIRECT, invalidSession)
      expect(response.headers.location).toBe(constants.routes.FLOOD_RISK)
    })
  })

  describe('POST', () => {
    it.each([undefined, 999])('redirects to flood risk when the prerequisite answer is invalid (%s)', async answerId => {
      const invalidSession = {
        [floodRiskQuestion.key]: answerId === undefined ? [] : [{ answerId }],
        [question.key]: []
      }
      const response = await submitPostRequest({
        url,
        payload: { answerId: String(question.answers.yourHome.answerId) }
      }, constants.statusCodes.REDIRECT, invalidSession)

      expect(response.headers.location).toBe(constants.routes.FLOOD_RISK)
      expect(response.request.yar.get(question.key)).toEqual([])
    })

    it('saves multiple selected answers and continues to the flood report page', async () => {
      const selected = [question.answers.yourHome.answerId, question.answers.farmlandOrCountryside.answerId]
      const response = await submitPostRequest({
        url,
        payload: { answerId: selected.map(String) }
      }, constants.statusCodes.REDIRECT, sessionData)

      expect(response.headers.location).toBe(constants.routes.FLOOD_REPORT)
      expect(response.request.yar.get(question.key)).toEqual(selected.map(answerId => ({
        ...baseAnswer,
        answerId
      })))
    })

    it('keeps I don’t know exclusive even if other answers are submitted', async () => {
      const response = await submitPostRequest({
        url,
        payload: {
          answerId: [
            String(question.answers.yourHome.answerId),
            String(question.answers.iDontKnow.answerId)
          ]
        }
      }, constants.statusCodes.REDIRECT, sessionData)

      expect(response.request.yar.get(question.key)).toEqual([{
        ...baseAnswer,
        answerId: question.answers.iDontKnow.answerId
      }])
    })

    it('saves the dynamic question text for recently flooded property', async () => {
      const recentSession = {
        [floodRiskQuestion.key]: [{ answerId: floodRiskQuestion.answers.recent.answerId }]
      }
      const response = await submitPostRequest({
        url,
        payload: { answerId: String(question.answers.yourHome.answerId) }
      }, constants.statusCodes.REDIRECT, recentSession)

      expect(response.request.yar.get(question.key)[0].questionAsked).toBe('What flooded?')
    })

    it('shows an error and does not continue when no answer is selected', async () => {
      const response = await submitPostRequest({ url, payload: {} }, constants.statusCodes.OK, sessionData)
      const html = parse(response.payload)

      expect(html.querySelector('.govuk-error-summary').textContent).toContain('Select at least one option')
    })
  })
})
