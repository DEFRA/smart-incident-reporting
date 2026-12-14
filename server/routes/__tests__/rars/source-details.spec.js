import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'

const question = questionSets.REPORT_REGULATED_SITE.questions.RARS_SOURCE_DETAILS

const baseAnswer = {
  questionId: question.questionId,
  questionAsked: question.text,
  questionResponse: true
}

const payload = {
  answerId: 'yes',
  siteName: 'Site name',
  sourceAddress: 'Address Line',
  sourceTown: 'town or city',
  sourcePostcode: 'WA4 1HT'
}

const buildAnswers = (data, siteFinderResult = 'Site (suspected source) address entered manually') => ([
  {
    ...baseAnswer,
    answerId: question.answers.siteFinderUsed.answerId,
    otherDetails: siteFinderResult
  },
  {
    ...baseAnswer,
    answerId: question.answers.siteName.answerId,
    otherDetails: data.siteName
  },
  {
    ...baseAnswer,
    answerId: question.answers.sourceAddress.answerId,
    otherDetails: data.sourceAddress
  },
  {
    ...baseAnswer,
    answerId: question.answers.sourceTown.answerId,
    otherDetails: data.sourceTown
  },
  {
    ...baseAnswer,
    answerId: question.answers.sourcePostcode.answerId,
    otherDetails: data.sourcePostcode
  }
])

const problems = [
  {
    problem: 'smell',
    url: constants.routes.SMELL_SOURCE_DETAILS,
    header: 'Do you know the site or business responsible for the smell?',
    errorText: 'Select &#39;yes&#39; if you can give details about where the smell is coming from',
    redirect: {
      description: constants.routes.SMELL_DESCRIPTION,
      contactEnvironmentAgency: constants.routes.SMELL_CONTACT_ENVIRONMENT_AGENCY
    }
  },
  {
    problem: 'noise',
    url: constants.routes.NOISE_SOURCE_DETAILS,
    header: 'Do you know the site or business responsible for the noise?',
    errorText: 'Select &#39;yes&#39; if you can give details about where the noise is coming from',
    redirect: {
      description: constants.routes.NOISE_DESCRIPTION,
      contactEnvironmentAgency: constants.routes.NOISE_CONTACT_ENVIRONMENT_AGENCY
    }
  },
  {
    problem: 'dust',
    url: constants.routes.DUST_SOURCE_DETAILS,
    header: 'Do you know the site or business responsible for the dust?',
    errorText: 'Select &#39;yes&#39; if you can give details about where the dust is coming from',
    redirect: {
      description: constants.routes.DUST_DESCRIPTION,
      contactEnvironmentAgency: constants.routes.DUST_CONTACT_ENVIRONMENT_AGENCY
    }
  },
  {
    problem: 'litter',
    url: constants.routes.LITTER_SOURCE_DETAILS,
    header: 'Do you know the site or business responsible for the litter?',
    errorText: 'Select &#39;yes&#39; if you can give details about where the litter is coming from',
    redirect: {
      description: constants.routes.LITTER_DESCRIPTION,
      contactEnvironmentAgency: constants.routes.LITTER_CONTACT_ENVIRONMENT_AGENCY
    }
  },
  {
    problem: 'mud',
    url: constants.routes.MUD_SOURCE_DETAILS,
    header: 'Do you know the site or business responsible for the mud?',
    errorText: 'Select &#39;yes&#39; if you can give details about where the mud is coming from',
    redirect: {
      description: constants.routes.MUD_DESCRIPTION,
      contactEnvironmentAgency: constants.routes.MUD_CONTACT_ENVIRONMENT_AGENCY
    }
  },
  {
    problem: 'vermin/pests',
    url: constants.routes.PESTS_SOURCE_DETAILS,
    header: 'Do you know the site or business responsible for the vermin/pests?',
    errorText: 'Select &#39;yes&#39; if you can give details about where the vermin/pests are coming from',
    redirect: {
      recurring: constants.routes.PESTS_RECURRING,
      contactEnvironmentAgency: constants.routes.PESTS_CONTACT_ENVIRONMENT_AGENCY
    }
  }
]

describe('RARS Source Details Routes', () => {
  describe.each(problems)('$problem source details', ({ problem, url, header }) => {
    describe('GET', () => {
      it('Should return success response and correct view', async () => {
        const sessionData = problem === 'vermin/pests'
          ? { [constants.redisKeys.PESTS_TYPE_SELECTED]: 'vermin/pests' }
          : {}

        const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, sessionData)
        expect(response.payload).not.toContain('govuk-notification-banner')
      })

      it('displays the failure banner on the site or business responsible page', async () => {
        const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
          [constants.redisKeys.RARS_SITE_FINDER_API_DOWN]: true,
          [constants.redisKeys.PESTS_TYPE_SELECTED]: 'vermin/pests'
        })
        expect(response.payload).toContain('govuk-notification-banner')
        expect(response.payload).toContain('Unable to load site addresses. Enter details manually')
      })

      it('keeps the failure notification when manual details need correcting', async () => {
        const response = await submitPostRequest({ url, payload: { answerId: 'yes' } }, constants.statusCodes.OK, {
          [constants.redisKeys.RARS_SITE_FINDER_API_DOWN]: true
        })
        expect(response.payload).toContain('Unable to load site addresses. Enter details manually')
        expect(response.payload).toContain('Enter a name')
      })
    })
  })

  describe.each(problems)('$problem source details sad path', ({ url, errorText }) => {
    describe('POST', () => {
      it('Sad: errors on no fields provided', async () => {
        const options = { url, payload: {} }
        const response = await submitPostRequest(options, constants.statusCodes.OK)
        expect(response.payload).toContain('There is a problem')
        expect(response.payload).toContain(errorText)
      })

      it('Sad: valid answerId yes but errors on no fields provided', async () => {
        const options = { url, payload: { answerId: 'yes' } }
        const response = await submitPostRequest(options, constants.statusCodes.OK)
        expect(response.payload).toContain('There is a problem')
        expect(response.payload).toContain('Enter a name')
        expect(response.payload).toContain('Enter a town or city')
      })

      it('Sad: errors on invalid postcode provided', async () => {
        const options = {
          url,
          payload: { ...payload, sourcePostcode: 'sdgfsfdgfdsgfdg' }
        }
        const response = await submitPostRequest(options, constants.statusCodes.OK)
        expect(response.payload).toContain('There is a problem')
        expect(response.payload).toContain('Enter a full UK postcode')
      })
    })
  })

  describe.each(problems)('$problem source details redirect', ({ problem, url, redirect }) => {
    describe('POST', () => {
      it('Happy: accepts valid answerId no and redirects to contact environment agency', async () => {
        const options = { url, payload: { answerId: 'no' } }
        const response = await submitPostRequest(options)
        expect(response.headers.location).toEqual(redirect.contactEnvironmentAgency)
      })

      it('Happy: accepts valid answerId yes and complete address with valid postcode', async () => {
        const options = { url, payload }
        const response = await submitPostRequest(options)
        expect(response.headers.location).toEqual(problem === 'vermin/pests' ? redirect.recurring : redirect.description)
        expect(response.request.yar.get(constants.redisKeys.RARS_SOURCE_DETAILS)).toEqual(buildAnswers(payload))
      })

      it('Happy: accepts valid answerId yes and partial address with mandatory fields only', async () => {
        const partialPayload = { ...payload, sourceAddress: '' }
        const options = { url, payload: partialPayload }
        const response = await submitPostRequest(options)
        expect(response.headers.location).toEqual(problem === 'vermin/pests' ? redirect.recurring : redirect.description)
        expect(response.request.yar.get(constants.redisKeys.RARS_SOURCE_DETAILS)).toEqual(buildAnswers(partialPayload))
      })

      it('Happy: records that the site finder api was down when the search failed', async () => {
        const response = await submitPostRequest(
          { url, payload },
          constants.statusCodes.REDIRECT,
          { [constants.redisKeys.RARS_SITE_FINDER_API_DOWN]: true }
        )
        expect(response.request.yar.get(constants.redisKeys.RARS_SOURCE_DETAILS)).toEqual(
          buildAnswers(payload, 'Site finder API down (public services register)')
        )
      })

      it('Happy: strips special characters from postcode', async () => {
        const dirtyPayload = { ...payload, sourcePostcode: 'WA4 &^%$%$--1HT' }
        const options = { url, payload: dirtyPayload }
        const response = await submitPostRequest(options)
        expect(response.headers.location).toEqual(problem === 'vermin/pests' ? redirect.recurring : redirect.description)
        expect(response.request.yar.get(constants.redisKeys.RARS_SOURCE_DETAILS)).toEqual(buildAnswers({ ...dirtyPayload, sourcePostcode: 'WA4 1HT' }))
      })
    })
  })
})
