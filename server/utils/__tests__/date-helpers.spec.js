import moment from 'moment'
import { dateValidateAndError, validatePayload } from '../date-helpers.js'

const toPayload = date => ({
  day: date.format('D'),
  month: date.format('M'),
  year: date.format('YYYY')
})

const validate = (daysAgo, maxDaysAgo) =>
  validatePayload(toPayload(moment().subtract(daysAgo, 'days')), dateValidateAndError(), maxDaysAgo)

describe('date-helpers validatePayload', () => {
  describe('without maxDaysAgo', () => {
    it('accepts a date within the past year', () => {
      expect(validate(30).errorSummary.errorList).toHaveLength(0)
    })
    it('rejects a date older than a year', () => {
      expect(validate(400).errorSummary.errorList[0].text).toEqual('Date must be in the past year')
    })
    it('rejects a future date', () => {
      expect(validate(-2).errorSummary.errorList[0].text).toEqual('Date must be today or in the past year')
    })
  })

  describe('with maxDaysAgo', () => {
    const maxDaysAgo = 7
    it.each([0, 1, 7])('accepts a date %s days ago', daysAgo => {
      const { errorSummary, date } = validate(daysAgo, maxDaysAgo)
      expect(errorSummary.errorList).toHaveLength(0)
      expect(date.isValid()).toBe(true)
    })
    it.each([8, 400])('rejects a date %s days ago', daysAgo => {
      expect(validate(daysAgo, maxDaysAgo).errorSummary.errorList[0].text).toEqual('Date must be within the last 7 days')
    })
    it('rejects a future date', () => {
      expect(validate(-2, maxDaysAgo).errorSummary.errorList[0].text).toEqual('Date must be today or in the last 7 days')
    })
    it('marks the date fields as invalid when too old', () => {
      const validateAndError = dateValidateAndError()
      validatePayload(toPayload(moment().subtract(10, 'days')), validateAndError, maxDaysAgo)
      expect(validateAndError.day.isValid).toBe(false)
      expect(validateAndError.month.isValid).toBe(false)
      expect(validateAndError.year.isValid).toBe(false)
    })
  })
})
