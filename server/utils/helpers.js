import fs from 'fs'
import constants from './constants.js'
import Ajv from 'ajv'
import addFormats from 'ajv-formats'
import dirname from '../../dirname.cjs'

const sirpSchema = JSON.parse(fs.readFileSync(`${dirname}/server/schemas/sirp-schema.json`))
const feedbackSchema = JSON.parse(fs.readFileSync(`${dirname}/server/schemas/feedback-schema.json`))

const getErrorSummary = () => {
  return JSON.parse(JSON.stringify(constants.errorSummary))
}

const validatePayload = (payload, feedback = false) => {
  const schema = !feedback ? sirpSchema : feedbackSchema
  const ajv = new Ajv({ strict: false })
  addFormats(ajv)
  const valid = ajv.validate(schema, payload)
  if (!valid) {
    console.error(ajv.errors)
  }
  return valid
}

// Borrowed from https://github.com/DEFRA/biodiversity-net-gain-service/blob/master/packages/webapp/src/utils/helpers.js#L487
const validateEmail = email => {
  const maxLength = 255
  const domainPartMaxLength = 63
  const tester = /^[-!#$%&'*+\0-9=?A-Z^_a-z`{|}~](\.?[-!#$%&'*+\0-9=?A-Z^_a-z`{|}~])*@[a-zA-Z0-9](-*\.?[a-zA-Z0-9])*\.[a-zA-Z](-?[a-zA-Z0-9])+$/
  // https://en.wikipedia.org/wiki/Email_address  The format of an email address is local-part@domain, where the
  // local part may be up to 64 octets long and the domain may have a maximum of 255 octets.
  if (!email || email.length === 0 || email.length > maxLength) {
    return false
  }

  const emailParts = email.split('@')

  if (emailParts.length !== 2 || !tester.test(email)) {
    return false
  }

  const account = emailParts[0]
  const address = emailParts[1]
  if (account.length > 64 || address.length > maxLength) {
    return false
  }

  const domainParts = address.split('.')

  // https://en.wikipedia.org/wiki/Email_address#Domain
  // It must match the requirements for a hostname, a list of dot-separated DNS labels, each label being limited to a length of 63 characters
  const domainIssue = domainParts.some(part => {
    return part.length > domainPartMaxLength
  })

  return !domainIssue
}

const getServiceDetails = (problem) => {
  const serviceNameMap = {
    smell: constants.serviceNames.SMELL,
    noise: constants.serviceNames.NOISE,
    dust: constants.serviceNames.DUST,
    flooding: constants.serviceNames.FLOOD,
    litter: constants.serviceNames.LITTER,
    mud: constants.serviceNames.MUD,
    'vermin/pests': constants.serviceNames.PESTS
  }

  const urlMap = {
    smell: constants.urls.GOV_UK_SMELL,
    noise: constants.urls.GOV_UK_NOISE,
    dust: constants.urls.GOV_UK_DUST,
    litter: constants.urls.GOV_UK_LITTER,
    mud: constants.urls.GOV_UK_MUD,
    flooding: constants.urls.GOV_UK_FLOOD,
    'vermin/pests': constants.urls.GOV_UK_PESTS
  }

  const serviceName = serviceNameMap[problem]
  const govUkUrl = urlMap[problem]
  const serviceUrl = govUkUrl && process.env.REGISTER_START_ROUTES === 'true' ? '/' : govUkUrl

  return {
    serviceName,
    pageTitleServiceName: serviceName,
    serviceUrl
  }
}

const titleHelper = (request, questionText, verminPestsQuestion, problem) => {
  const isVerminOrPests = problem === 'vermin/pests'
  const selectedVerminOrPests = request.yar.get(constants.redisKeys.PESTS_TYPE_SELECTED)
  const title = isVerminOrPests
    ? verminPestsQuestion.replace('{vermin/pests}', selectedVerminOrPests)
    : questionText.replace('{problem}', problem)

  return {
    title,
    pageTitle: title.replace('?', '')
  }
}

export {
  getErrorSummary,
  validatePayload,
  validateEmail,
  getServiceDetails,
  titleHelper
}
