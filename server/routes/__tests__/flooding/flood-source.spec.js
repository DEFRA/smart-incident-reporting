import { parse } from 'node-html-parser'
import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'

const url = constants.routes.FLOOD_SOURCE
const question = questionSets.FLOODING.questions.FLOOD_SOURCE
const floodRiskQuestion = questionSets.FLOODING.questions.FLOOD_RISK
const locationOptionTitle = questionSets.FLOODING.questions.FLOOD_LOCATION_OPTION.text.replace('?', '')
let sessionData
const baseAnswer = {
  questionId: question.questionId,
  questionAsked: 'Where is the flooding from?',
  questionResponse: true
}
const sources = [
  { answer: 'brookStreamOrSpring', redirectTo: constants.routes.FLOOD_LOCATION_OPTION, destinationTitle: locationOptionTitle },
  { answer: 'canal', redirectTo: constants.routes.FLOOD_CONTACT_CANAL_AND_RIVER_TRUST, destinationTitle: 'Contact the Canal & River Trust' },
  { answer: 'river', redirectTo: constants.routes.FLOOD_LOCATION_OPTION, destinationTitle: locationOptionTitle },
  { answer: 'blockedRoadDrainFloodedRoad', redirectTo: constants.routes.FLOOD_CONTACT_LOCAL_COUNCIL, destinationTitle: 'Contact your local council' },
  { answer: 'reservoirOrDam', redirectTo: constants.routes.FLOOD_LOCATION_OPTION, destinationTitle: locationOptionTitle },
  { answer: 'sewerBurstWaterMain', redirectTo: constants.routes.FLOOD_CONTACT_WATER_COMPANY, destinationTitle: 'Contact your water company' },
  { answer: 'sea', redirectTo: constants.routes.FLOOD_LOCATION_OPTION, destinationTitle: locationOptionTitle },
  { answer: 'unknown', redirectTo: constants.routes.FLOOD_CONTACT_EA_OR_LOCAL_COUNCIL, destinationTitle: 'Contact the Environment Agency or your local council' }
]

describe(url, () => {
  beforeEach(() => {
    sessionData = {
      [floodRiskQuestion.key]: [{ answerId: floodRiskQuestion.answers.now.answerId }]
    }
  })

  describe('GET', () => {
    it.each([
      { answer: 'now', title: 'Where is the flooding from?' },
      { answer: 'soon', title: 'Where is the flooding from?' },
      { answer: 'recent', title: 'Where was the flooding from?' },
      { answer: 'iDontKnow', title: 'Where is the flooding from?' }
    ])('Should display "$title" after selecting $answer', async ({ answer, title }) => {
      const answerId = floodRiskQuestion.answers[answer].answerId
      const riskResponse = await submitPostRequest({
        url: constants.routes.FLOOD_RISK,
        payload: { answerId: String(answerId) }
      })
      expect(riskResponse.headers.location).toBe(url)
      const response = await submitGetRequest(
        { url: riskResponse.headers.location },
        title,
        constants.statusCodes.OK,
        { [floodRiskQuestion.key]: riskResponse.request.yar.get(floodRiskQuestion.key) }
      )
      expect(parse(response.payload).querySelector('title').textContent).toContain(title)
    })

    it('Should display every source option from the question set', async () => {
      const response = await submitGetRequest({ url }, null, constants.statusCodes.OK, sessionData)
      const html = parse(response.payload)
      const radios = html.querySelectorAll('input[type="radio"]')
      expect(radios.map(radio => radio.getAttribute('value'))).toEqual(
        sources.map(({ answer }) => String(question.answers[answer].answerId))
      )
      sources.forEach(({ answer }) => {
        expect(html.textContent).toContain(question.answers[answer].text)
      })
      expect(html.querySelector('input[name="riverDetails"]')).not.toBeNull()
    })

    it.each(sources)('Should pre-select a saved $answer answer', async ({ answer }) => {
      const answerId = question.answers[answer].answerId
      const response = await submitGetRequest({ url }, null, constants.statusCodes.OK, {
        ...sessionData,
        [question.key]: [{ ...baseAnswer, answerId }]
      })
      expect(parse(response.payload).querySelector('input[checked]').getAttribute('value')).toBe(String(answerId))
    })

    it('Should restore saved river details', async () => {
      const response = await submitGetRequest({ url }, null, constants.statusCodes.OK, {
        ...sessionData,
        [question.key]: [
          { ...baseAnswer, answerId: question.answers.river.answerId },
          { ...baseAnswer, answerId: question.answers.riverDetails.answerId, otherDetails: 'River Test' }
        ]
      })
      expect(parse(response.payload).querySelector('input[name="riverDetails"]').getAttribute('value')).toBe('River Test')
    })
  })

  describe('Journey prerequisite', () => {
    it.each([undefined, 999])('Should redirect GET and POST to flood risk for an absent or invalid answer (%s)', async (answerId) => {
      const invalidSession = { [floodRiskQuestion.key]: answerId ? [{ answerId }] : [] }
      const getResponse = await submitGetRequest({ url }, null, constants.statusCodes.REDIRECT, invalidSession)
      expect(getResponse.headers.location).toBe(constants.routes.FLOOD_RISK)
      const postResponse = await submitPostRequest({
        url,
        payload: { answerId: question.answers.canal.answerId }
      }, constants.statusCodes.REDIRECT)
      expect(postResponse.headers.location).toBe(constants.routes.FLOOD_RISK)
      expect(postResponse.request.yar.get(question.key)).toBeNull()
    })
  })

  describe('POST', () => {
    it.each(sources)('Should save $answer and render the destination at $redirectTo', async ({ answer, redirectTo, destinationTitle }) => {
      const answerId = question.answers[answer].answerId
      const response = await submitPostRequest({
        url,
        payload: { answerId: String(answerId) }
      }, constants.statusCodes.REDIRECT, sessionData)
      expect(response.headers.location).toBe(redirectTo)
      expect(response.request.yar.get(question.key)).toEqual([{ ...baseAnswer, answerId }])
      const destination = await submitGetRequest({ url: response.headers.location })
      expect(parse(destination.payload).querySelector('title').textContent).toContain(destinationTitle)
    })

    it('Should save optional river details only for a river selection', async () => {
      const response = await submitPostRequest({
        url,
        payload: { answerId: question.answers.river.answerId, riverDetails: 'River Test' }
      }, constants.statusCodes.REDIRECT, sessionData)
      expect(response.request.yar.get(question.key)).toEqual([
        { ...baseAnswer, answerId: question.answers.river.answerId },
        { ...baseAnswer, answerId: question.answers.riverDetails.answerId, otherDetails: 'River Test' }
      ])
    })

    it('Should not save hidden river details when another source is selected', async () => {
      const response = await submitPostRequest({
        url,
        payload: { answerId: question.answers.canal.answerId, riverDetails: 'River Test' }
      }, constants.statusCodes.REDIRECT, sessionData)
      expect(response.request.yar.get(question.key)).toEqual([
        { ...baseAnswer, answerId: question.answers.canal.answerId }
      ])
    })

    it('Should save the past-tense question and river details for a recent flood', async () => {
      sessionData[floodRiskQuestion.key] = [{ answerId: floodRiskQuestion.answers.recent.answerId }]
      const response = await submitPostRequest({
        url,
        payload: { answerId: question.answers.river.answerId, riverDetails: 'River Test' }
      }, constants.statusCodes.REDIRECT, sessionData)
      expect(response.headers.location).toBe(constants.routes.FLOOD_LOCATION_OPTION)
      expect(response.request.yar.get(question.key)).toEqual([
        { ...baseAnswer, questionAsked: 'Where was the flooding from?', answerId: question.answers.river.answerId },
        { ...baseAnswer, questionAsked: 'Where was the flooding from?', answerId: question.answers.riverDetails.answerId, otherDetails: 'River Test' }
      ])
    })

    it('Should preserve the recent-flood title and saved selection on validation errors', async () => {
      sessionData[floodRiskQuestion.key] = [{ answerId: floodRiskQuestion.answers.recent.answerId }]
      const savedAnswers = [{
        ...baseAnswer,
        questionAsked: 'Where was the flooding from?',
        answerId: question.answers.canal.answerId
      }]
      sessionData[question.key] = savedAnswers
      const response = await submitPostRequest({ url, payload: {} }, constants.statusCodes.OK, sessionData)
      const html = parse(response.payload)
      expect(html.querySelector('h1').textContent).toContain('Where was the flooding from?')
      expect(html.querySelector('title').textContent).toContain('Where was the flooding from?')
      expect(html.querySelector('.govuk-error-summary')).not.toBeNull()
      expect(html.querySelector('input[checked]').getAttribute('value')).toBe(String(question.answers.canal.answerId))
      expect(response.request.yar.get(question.key)).toEqual(savedAnswers)
    })

    it.each([undefined, '', 'invalid', '999', String(question.answers.riverDetails.answerId)])('Should show a validation error without saving an invalid selection (%s)', async (answerId) => {
      const response = await submitPostRequest({
        url,
        payload: answerId === undefined ? {} : { answerId }
      }, constants.statusCodes.OK, sessionData)
      const html = parse(response.payload)
      expect(html.querySelector('h1').textContent).toContain('Where is the flooding from?')
      expect(html.querySelector('.govuk-error-summary').textContent).toContain(
        'Select where the flooding is from, or something else or you do not know'
      )
      expect(html.querySelector('.govuk-error-summary a').getAttribute('href')).toBe('#answerId')
      expect(response.request.yar.get(question.key)).toBeNull()
    })
  })
})
