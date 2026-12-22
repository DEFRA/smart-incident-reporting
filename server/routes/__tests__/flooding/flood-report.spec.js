import { parse } from 'node-html-parser'
import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'

const url = constants.routes.FLOOD_REPORT
const question = questionSets.FLOODING.questions.FLOOD_REPORT
const floodRiskQuestion = questionSets.FLOODING.questions.FLOOD_RISK
const baseAnswer = {
  questionId: question.questionId,
  questionAsked: question.text,
  questionResponse: true,
  answerId: question.answers.details.answerId
}

const sessionForRisk = answer => ({
  [floodRiskQuestion.key]: [{
    questionId: floodRiskQuestion.questionId,
    answerId: floodRiskQuestion.answers[answer].answerId
  }]
})

describe(url, () => {
  describe('GET', () => {
    it.each([
      ['now', 'if the flood water is inside your home'],
      ['soon', 'the direction the water is flowing'],
      ['iDontKnow', 'where you think the water is coming from, for example your garden or the road'],
      ['recent', 'if the water was inside your home']
    ])('shows the appropriate guidance for %s', async (answer, expectedGuidance) => {
      const response = await submitGetRequest(
        { url },
        'Can you provide more detail about the flooding?',
        constants.statusCodes.OK,
        sessionForRisk(answer)
      )
      const html = parse(response.payload)
      expect(html.textContent).toContain(expectedGuidance)
      expect(html.querySelector('.govuk-character-count[data-maxlength="500"] textarea#description')).not.toBeNull()
      expect(html.querySelector('#back-link')).not.toBeNull()
    })

    it('restores saved description text', async () => {
      const response = await submitGetRequest({ url }, null, constants.statusCodes.OK, {
        ...sessionForRisk('now'),
        [question.key]: [{ ...baseAnswer, otherDetails: 'Flood details' }]
      })
      expect(parse(response.payload).querySelector('textarea#description').textContent).toBe('Flood details')
    })

    it.each([undefined, 999])('redirects when no valid flood type is in session (%s)', async answerId => {
      const sessionData = {
        [floodRiskQuestion.key]: answerId ? [{ answerId }] : []
      }
      const response = await submitGetRequest({ url }, null, constants.statusCodes.REDIRECT, sessionData)
      expect(response.headers.location).toBe(constants.routes.FLOOD_RISK)
    })
  })

  describe('POST', () => {
    it('saves an optional description and continues to flood source', async () => {
      const description = 'Water is flowing towards the house'
      const response = await submitPostRequest({
        url,
        payload: { description }
      }, constants.statusCodes.REDIRECT, sessionForRisk('now'))

      expect(response.headers.location).toBe(constants.routes.FLOOD_SOURCE)
      expect(response.request.yar.get(question.key)).toEqual([{
        ...baseAnswer,
        otherDetails: description
      }])
    })

    it('continues without a description', async () => {
      const response = await submitPostRequest({
        url,
        payload: {}
      }, constants.statusCodes.REDIRECT, sessionForRisk('now'))

      expect(response.headers.location).toBe(constants.routes.FLOOD_SOURCE)
      expect(response.request.yar.get(question.key)).toEqual([])
    })

    it('rejects descriptions over 500 characters and preserves the text', async () => {
      const description = 'x'.repeat(501)
      const response = await submitPostRequest({
        url,
        payload: { description }
      }, constants.statusCodes.OK, sessionForRisk('recent'))
      const html = parse(response.payload)

      expect(html.querySelector('.govuk-error-summary').textContent)
        .toContain('The description must be 500 characters or less')
      expect(html.querySelector('textarea#description').textContent).toBe(description)
      expect(response.request.yar.get(question.key)).toBeNull()
    })

    it('allows a description of exactly 500 characters', async () => {
      const response = await submitPostRequest({
        url,
        payload: { description: 'x'.repeat(500) }
      }, constants.statusCodes.REDIRECT, sessionForRisk('now'))

      expect(response.headers.location).toBe(constants.routes.FLOOD_SOURCE)
      expect(response.request.yar.get(question.key)[0].otherDetails).toHaveLength(500)
    })

    it('redirects when no valid flood type is in session', async () => {
      const response = await submitPostRequest({
        url,
        payload: { description: 'Flood details' }
      }, constants.statusCodes.REDIRECT)
      expect(response.headers.location).toBe(constants.routes.FLOOD_RISK)
      expect(response.request.yar.get(question.key)).toBeNull()
    })
  })
})
