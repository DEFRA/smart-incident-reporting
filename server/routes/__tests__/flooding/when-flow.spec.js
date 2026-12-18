import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'
import moment from 'moment'

const { recent, now } = questionSets.FLOODING.questions.FLOOD_RISK.answers
const sessionFor = answer => ({ [constants.redisKeys.FLOOD_RISK]: [{ answerId: answer.answerId }] })

describe('flooding when flow', () => {
  it('GET /flooding/when renders', async () => {
    await submitGetRequest({ url: constants.routes.FLOOD_WHEN }, 'When did the flooding happen?')
  })
  it('GET /flooding/date-and-time renders with the 7 day guidance', async () => {
    const response = await submitGetRequest({ url: constants.routes.FLOOD_DATE_AND_TIME }, 'Date and time')
    expect(response.payload).toContain('You can only report a flood that happened in the last 7 days.')
  })
  it('GET /flooding/when pre-selects the saved option', async () => {
    const response = await submitGetRequest({ url: constants.routes.FLOOD_WHEN }, 'When did the flooding happen?', constants.statusCodes.OK, { 'date-time-option': 3 })
    expect(response.payload).toContain('type="radio" value="3" checked')
  })
  it('when option 1 saves the time', async () => {
    const response = await submitPostRequest({ url: constants.routes.FLOOD_WHEN, payload: { answerId: 1 } })
    expect(new Date(response.request.yar.get(constants.redisKeys.FLOOD_WHEN)).getTime()).not.toBeNaN()
  })
  it('date-and-time rejects a time later today', async () => {
    const d = moment().add(1, 'minutes')
    const payload = { 'date-day': d.format('D'), 'date-month': d.format('M'), 'date-year': d.format('YYYY'), time: d.format('h:mma') }
    const response = await submitPostRequest({ url: constants.routes.FLOOD_DATE_AND_TIME, payload }, constants.statusCodes.OK)
    expect(response.payload).toContain('Enter a time in the past')
  })
  it('date-and-time rejects an invalid time', async () => {
    const d = moment().subtract(1, 'days')
    const payload = { 'date-day': d.format('D'), 'date-month': d.format('M'), 'date-year': d.format('YYYY'), time: 'abc' }
    const response = await submitPostRequest({ url: constants.routes.FLOOD_DATE_AND_TIME, payload }, constants.statusCodes.OK)
    expect(response.payload).toContain('Enter a real time')
  })
  it('yesterday rejects an invalid time', async () => {
    const response = await submitPostRequest({ url: constants.routes.FLOOD_YESTERDAY, payload: { time: 'abc' } }, constants.statusCodes.OK)
    expect(response.payload).toContain('Enter a real time')
  })
  it('GET what-risk and what-flooded render', async () => {
    await submitGetRequest({ url: constants.routes.FLOOD_WHAT_RISK }, 'What is at risk from flooding?')
    await submitGetRequest({ url: constants.routes.FLOOD_WHAT_FLOODED }, 'What flooded?')
  })
  it.each([
    [1, constants.routes.FLOOD_WHAT_FLOODED, now],
    [1, constants.routes.FLOOD_WHAT_RISK, recent],
    [2, constants.routes.FLOOD_YESTERDAY, recent],
    [3, constants.routes.FLOOD_DATE_AND_TIME, recent]
  ])('when option %s redirects to %s', async (answerId, location, answer) => {
    const response = await submitPostRequest({ url: constants.routes.FLOOD_WHEN, payload: { answerId } }, constants.statusCodes.REDIRECT, sessionFor(answer))
    expect(response.headers.location).toEqual(location)
  })
  it('when shows error without an answer', async () => {
    await submitPostRequest({ url: constants.routes.FLOOD_WHEN, payload: {} }, constants.statusCodes.OK)
  })
  it.each([
    [recent, constants.routes.FLOOD_WHAT_RISK],
    [now, constants.routes.FLOOD_WHAT_FLOODED]
  ])('yesterday redirects correctly', async (answer, location) => {
    const response = await submitPostRequest({ url: constants.routes.FLOOD_YESTERDAY, payload: { time: '9:30am' } }, constants.statusCodes.REDIRECT, sessionFor(answer))
    expect(response.headers.location).toEqual(location)
  })
  it.each([
    [recent, constants.routes.FLOOD_WHAT_RISK],
    [now, constants.routes.FLOOD_WHAT_FLOODED]
  ])('date-and-time redirects correctly', async (answer, location) => {
    const d = moment().subtract(3, 'days')
    const payload = { 'date-day': d.format('D'), 'date-month': d.format('M'), 'date-year': d.format('YYYY'), time: '9:30am' }
    const response = await submitPostRequest({ url: constants.routes.FLOOD_DATE_AND_TIME, payload }, constants.statusCodes.REDIRECT, sessionFor(answer))
    expect(response.headers.location).toEqual(location)
  })
  it.each([8, 400])('date-and-time rejects a date %s days ago', async days => {
    const d = moment().subtract(days, 'days')
    const payload = { 'date-day': d.format('D'), 'date-month': d.format('M'), 'date-year': d.format('YYYY'), time: '9:30am' }
    const response = await submitPostRequest({ url: constants.routes.FLOOD_DATE_AND_TIME, payload }, constants.statusCodes.OK)
    expect(response.payload).toContain('Date must be within the last 7 days')
  })
  it('date-and-time accepts a date 7 days ago', async () => {
    const d = moment().subtract(7, 'days')
    const payload = { 'date-day': d.format('D'), 'date-month': d.format('M'), 'date-year': d.format('YYYY'), time: '9:30am' }
    await submitPostRequest({ url: constants.routes.FLOOD_DATE_AND_TIME, payload })
  })
  it('date-and-time shows date and time errors together', async () => {
    const response = await submitPostRequest({ url: constants.routes.FLOOD_DATE_AND_TIME, payload: { 'date-day': '', 'date-month': '', 'date-year': '' } }, constants.statusCodes.OK)
    expect(response.payload).toContain('Enter a date')
    expect(response.payload).toContain('Enter a time')
  })
})
