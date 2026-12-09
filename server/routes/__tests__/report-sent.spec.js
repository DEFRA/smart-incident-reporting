import { submitGetRequest } from '../../__test-helpers__/server.js'
import constants from '../../utils/constants.js'
import { parse } from 'node-html-parser'
import { questionSets } from '../../utils/question-sets.js'
import { buildDataForReportSentPage } from '../../services/send-report.js'
import reportSentRoutes from '../report-sent.js'

const url = constants.routes.REPORT_SENT
const header = 'Thank you'
const submissionTimestamp = '2026-04-09T09:00:00.000Z'
const sessionId = 'test-session-id'
const expectedMediaUploadLink = `/media/upload-photo?sirid=${sessionId}`

const renderSavedConfirmation = async (savedData) => {
  const sessionData = { [constants.redisKeys.REPORT_SENT_PAGE_DATA]: savedData }
  const get = jest.fn(key => sessionData[key])
  const reset = jest.fn(() => {
    delete sessionData[constants.redisKeys.REPORT_SENT_PAGE_DATA]
  })
  const view = jest.fn()

  await reportSentRoutes[0].handler({ yar: { get, reset } }, { view })

  return { view, reset, get }
}

const journeySessionData = {
  100: {
    contactDetails: {
      reporterEmailAddress: 'water@test.com'
    },
    imagesOrVideo: [{
      answerId: questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.yesPhotos.answerId
    },
    {
      answerId: questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.noVideo.answerId
    }]
  },
  300: {
    contactDetails: {
      reporterEmailAddress: 'blockage@test.com'
    },
    imagesOrVideo: [{
      answerId: questionSets.BLOCKAGE.questions.BLOCKAGE_IMAGES_OR_VIDEO.answers.yesPhotos.answerId
    },
    {
      answerId: questionSets.BLOCKAGE.questions.BLOCKAGE_IMAGES_OR_VIDEO.answers.noVideo.answerId
    }]
  },
  1800: {
    contactDetails: {
      reporterEmailAddress: 'fishing@test.com'
    },
    imagesOrVideo: [{
      answerId: questionSets.ILLEGAL_FISHING.questions.ILLEGAL_FISHING_IMAGES_OR_VIDEO.answers.yesPhotos.answerId
    },
    {
      answerId: questionSets.ILLEGAL_FISHING.questions.ILLEGAL_FISHING_IMAGES_OR_VIDEO.answers.noVideo.answerId
    }]
  }
}

const handler = async (questionSetID, overrides = {}) => {
  const view = jest.fn()

  const defaultJourneyData = journeySessionData[questionSetID] || {
    contactDetails: { reporterEmailAddress: '' },
    imagesOrVideo: []
  }

  const contactDetails = overrides.contactDetails !== undefined
    ? overrides.contactDetails
    : defaultJourneyData.contactDetails
  const imagesOrVideo = overrides.imagesOrVideo !== undefined
    ? overrides.imagesOrVideo
    : defaultJourneyData.imagesOrVideo

  const keyMap = {
    100: {
      contactDetailsKey: constants.redisKeys.WATER_POLLUTION_CONTACT_DETAILS,
      imagesOrVideoKey: constants.redisKeys.WATER_POLLUTION_IMAGES_OR_VIDEO
    },
    300: {
      contactDetailsKey: constants.redisKeys.BLOCKAGE_CONTACT_DETAILS,
      imagesOrVideoKey: constants.redisKeys.BLOCKAGE_IMAGES_OR_VIDEO
    },
    1800: {
      contactDetailsKey: constants.redisKeys.ILLEGAL_FISHING_CONTACT_DETAILS,
      imagesOrVideoKey: constants.redisKeys.ILLEGAL_FISHING_IMAGES_OR_VIDEO
    }
  }

  const journeyKeys = keyMap[questionSetID] || {}
  const reportSentPageData = buildDataForReportSentPage({
    id: sessionId,
    get: jest.fn(key => ({
      [journeyKeys.contactDetailsKey]: contactDetails,
      [journeyKeys.imagesOrVideoKey]: imagesOrVideo
    }[key]))
  }, questionSetID)

  await reportSentRoutes[0].handler({
    yar: {
      get: jest.fn(key => ({
        [constants.redisKeys.SUBMISSION_TIMESTAMP]: submissionTimestamp,
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: reportSentPageData,
        [journeyKeys.contactDetailsKey]: contactDetails,
        [journeyKeys.imagesOrVideoKey]: imagesOrVideo
      }[key])),
      id: sessionId,
      reset: jest.fn()
    }
  }, { view })

  return { view }
}

describe(url, () => {
  describe('GET', () => {
    it(`Should return success response and correct view for ${url}`, async () => {
      await submitGetRequest({ url }, header)
    })

    it.each([
      {
        photosAnswer: true,
        expectedBluePanel: true
      },
      {
        photosAnswer: false,
        expectedBluePanel: false
      }
    ])('should render the correct panel colour when userAgreedForImages is $photosAnswer', async ({ photosAnswer, expectedBluePanel }) => {
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          reportersEmail: 'test@example.com',
          hasPhoneNumber: false,
          userAgreedForVideos: false,
          userAgreedForImages: photosAnswer,
          mediaUploadLink: 'test'
        }
      })
      const html = parse(response.payload)
      const panel = html.querySelector('.govuk-panel')

      expect(panel.classList.contains('govuk-panel--confirmation')).toBe(true)
      expect(panel.classList.contains('govuk-panel--blue')).toBe(expectedBluePanel)
    })

    it('should pass mediaUploadLink in photoUploadDetails', async () => {
      const { view } = await handler(100)

      expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
        photoUploadDetails: expect.objectContaining({
          mediaUploadLink: expectedMediaUploadLink
        })
      }))
    })

    it.each([
      { photos: true, videos: false },
      { photos: false, videos: true },
      { photos: true, videos: true },
      { photos: false, videos: false }
    ])('should render flood confirmation for photos=$photos and videos=$videos', async ({ photos, videos }) => {
      const email = 'flood-reporter@example.com'
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          isFlood: true,
          reportersEmail: email,
          hasPhoneNumber: false,
          userAgreedForImages: photos,
          userAgreedForVideos: videos,
          mediaUploadLink: photos ? expectedMediaUploadLink : undefined
        }
      })
      const html = parse(response.payload)
      const panel = html.querySelector('.govuk-panel')
      const uploadLinks = html.querySelectorAll(`a[href="${expectedMediaUploadLink}"]`)

      expect(panel.classList.contains('govuk-panel--confirmation')).toBe(true)
      expect(panel.classList.contains('govuk-panel--blue')).toBe(photos || videos)
      expect(uploadLinks).toHaveLength(photos ? 2 : 0)
      expect(html.text.includes('Upload photos')).toBe(photos)
      expect(html.text.includes('We have also sent you this link by email.')).toBe(photos)
      expect(html.text.includes('Someone will contact you separately if we need to see any videos.')).toBe(videos)
      expect(html.text.includes('Photos and video')).toBe(photos || videos)
      expect(response.payload).not.toContain(email)
      expect(html.text).not.toContain('Report another problem')
      expect(html.text).toContain('What happens next')
      expect(html.text).toContain(constants.serviceNames.FLOOD)
      expect(html.querySelector('title').text).toContain(constants.serviceNames.FLOOD)
      expect(html.querySelector('#back-link')).toBeNull()
    })

    it('should render a green flood confirmation without media content when media data is missing', async () => {
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          isFlood: true,
          reportersEmail: '',
          hasPhoneNumber: false
        }
      })
      const html = parse(response.payload)

      expect(html.querySelector('.govuk-panel').classList.contains('govuk-panel--blue')).toBe(false)
      expect(html.text).not.toContain('Photos and video')
      expect(html.text).not.toContain('Upload photos')
      expect(html.text).not.toContain('Someone will contact you separately')
    })

    it.each([
      { reportersEmail: 'flood-reporter@example.com', hasPhoneNumber: false, expectedContact: true },
      { reportersEmail: '', hasPhoneNumber: true, expectedContact: true },
      { reportersEmail: '', hasPhoneNumber: false, expectedContact: false }
    ])('should preserve contact wording for flood with email="$reportersEmail" and phone=$hasPhoneNumber', async ({ reportersEmail, hasPhoneNumber, expectedContact }) => {
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          isFlood: true,
          reportersEmail,
          hasPhoneNumber,
          userAgreedForImages: false,
          userAgreedForVideos: false
        }
      })
      const html = parse(response.payload)

      expect(html.text.includes('We will only contact you if we need more information')).toBe(expectedContact)
      if (reportersEmail) {
        expect(response.payload).not.toContain(reportersEmail)
      }
    })

    it.each([
      { photos: true, videos: false },
      { photos: false, videos: true },
      { photos: true, videos: true },
      { photos: false, videos: false }
    ])('should preserve non-flood banner behaviour for photos=$photos and videos=$videos', async ({ photos, videos }) => {
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          reportersEmail: 'reporter@example.com',
          userAgreedForImages: photos,
          userAgreedForVideos: videos,
          mediaUploadLink: photos ? expectedMediaUploadLink : undefined
        }
      })
      const html = parse(response.payload)

      expect(html.querySelector('.govuk-panel').classList.contains('govuk-panel--blue')).toBe(photos)
      expect(response.payload).not.toContain('reporter@example.com')
    })

    it.each(['true', false, undefined])('should not treat isFlood=%s as explicit flood confirmation data', async (isFlood) => {
      const { view } = await renderSavedConfirmation({
        isFlood,
        userAgreedForImages: false,
        userAgreedForVideos: true
      })

      expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
        showBluePanel: false
      }))
    })

    it.each(['true', 'false'])('should preserve saved flood data after resetting the session with start routes=%s', async (registerStartRoutes) => {
      const originalValue = process.env.REGISTER_START_ROUTES
      process.env.REGISTER_START_ROUTES = registerStartRoutes
      try {
        const savedData = {
          isFlood: true,
          userAgreedForImages: false,
          userAgreedForVideos: true,
          problem: 'smell'
        }
        const { view, reset, get } = await renderSavedConfirmation(savedData)

        expect(get).toHaveBeenCalledTimes(1)
        expect(get).toHaveBeenCalledWith(constants.redisKeys.REPORT_SENT_PAGE_DATA)
        expect(reset).toHaveBeenCalledTimes(1)
        expect(reset.mock.invocationCallOrder[0]).toBeLessThan(view.mock.invocationCallOrder[0])
        expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
          photoUploadDetails: savedData,
          showBluePanel: true,
          hideBackLink: true,
          problem: undefined,
          serviceName: constants.serviceNames.FLOOD,
          pageTitleServiceName: constants.serviceNames.FLOOD,
          serviceUrl: registerStartRoutes === 'true' ? '/' : constants.urls.GOV_UK_FLOOD
        }))
      } finally {
        if (originalValue === undefined) {
          delete process.env.REGISTER_START_ROUTES
        } else {
          process.env.REGISTER_START_ROUTES = originalValue
        }
      }
    })

    it.each([
      { questionSetID: 100, email: 'water@test.com' },
      { questionSetID: 300, email: 'blockage@test.com' },
      { questionSetID: 1800, email: 'fishing@test.com' }
    ])('should pass photo upload details for questionSetID $questionSetID', async ({ questionSetID, email }) => {
      const { view } = await handler(questionSetID)

      expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
        photoUploadDetails: {
          mediaUploadLink: expectedMediaUploadLink,
          reportersEmail: email,
          hasPhoneNumber: false,
          userAgreedForVideos: false,
          userAgreedForImages: true
        }
      }))
    })

    it('should default photo upload details when contact details and image answer are missing', async () => {
      const { view } = await handler(100, {
        contactDetails: null,
        imagesOrVideo: null
      })

      expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
        photoUploadDetails: {
          mediaUploadLink: undefined,
          reportersEmail: '',
          hasPhoneNumber: false,
          userAgreedForVideos: false,
          userAgreedForImages: false
        }
      }))
    })

    it.each([
      { hasPhone: true, expectedHasPhoneNumber: true, description: 'phone provided' },
      { hasPhone: false, expectedHasPhoneNumber: false, description: 'phone not provided' }
    ])('should set hasPhoneNumber correctly when $description', async ({ hasPhone, expectedHasPhoneNumber }) => {
      const contactDetails = {
        reporterEmailAddress: 'water@test.com'
      }
      if (hasPhone) {
        contactDetails.reporterPhoneNumber = '01234567890'
      }
      const { view } = await handler(100, { contactDetails })

      expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
        photoUploadDetails: expect.objectContaining({
          hasPhoneNumber: expectedHasPhoneNumber
        })
      }))
    })

    it.each([
      {
        scenario: 'noPhotos/yesVideo',
        imageAnswers: [
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.noPhotos.answerId,
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.yesVideo.answerId
        ],
        expectedVideos: true,
        expectedImages: false
      },
      {
        scenario: 'yesPhotos/noVideo',
        imageAnswers: [
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.yesPhotos.answerId,
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.noVideo.answerId
        ],
        expectedVideos: false,
        expectedImages: true
      },
      {
        scenario: 'yesPhotos/yesVideo',
        imageAnswers: [
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.yesPhotos.answerId,
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.yesVideo.answerId
        ],
        expectedVideos: true,
        expectedImages: true
      },
      {
        scenario: 'noPhotos/noVideo',
        imageAnswers: [
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.noPhotos.answerId,
          questionSets.WATER_POLLUTION.questions.WATER_POLLUTION_IMAGES_OR_VIDEO.answers.noVideo.answerId
        ],
        expectedVideos: false,
        expectedImages: false
      }
    ])('should set media flags correctly when $scenario provided', async ({ imageAnswers, expectedVideos, expectedImages }) => {
      const imagesOrVideo = imageAnswers ? imageAnswers.map(answerId => ({ answerId })) : null
      const { view } = await handler(100, { imagesOrVideo })

      expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
        photoUploadDetails: expect.objectContaining({
          userAgreedForVideos: expectedVideos,
          userAgreedForImages: expectedImages
        })
      }))
    })

    it.each([
      { problem: 'smell', serviceName: constants.serviceNames.SMELL },
      { problem: 'noise', serviceName: constants.serviceNames.NOISE },
      { problem: 'dust', serviceName: constants.serviceNames.DUST },
      { problem: 'litter', serviceName: constants.serviceNames.LITTER },
      { problem: 'mud', serviceName: constants.serviceNames.MUD },
      { problem: 'vermin/pests', serviceName: constants.serviceNames.PESTS }
    ])('should pass service details for the $problem journey', async ({ problem, serviceName }) => {
      const view = jest.fn()

      await reportSentRoutes[0].handler({
        yar: {
          get: jest.fn(key => ({
            [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
              reportersEmail: `${problem}@test.com`,
              hasPhoneNumber: false,
              userAgreedForVideos: false,
              userAgreedForImages: true,
              mediaUploadLink: expectedMediaUploadLink,
              problem
            }
          }[key])),
          id: sessionId,
          reset: jest.fn()
        }
      }, { view })

      expect(view).toHaveBeenCalledWith(constants.views.REPORT_SENT, expect.objectContaining({
        serviceName,
        pageTitleServiceName: serviceName,
        photoUploadDetails: expect.objectContaining({
          problem
        })
      }))
    })

    it('should show links to report other issues', async () => {
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          reportersEmail: 'test@example.com',
          hasPhoneNumber: false,
          userAgreedForVideos: false,
          userAgreedForImages: false,
          problem: 'dust'
        }
      })
      const html = parse(response.payload)

      expect(html.querySelector('.govuk-inset-text').textContent).toContain('You can report other issues')
    })

    it.each([
      {
        registerStartRoutes: 'true',
        expectedLinks: [
          ['Dust', constants.routes.DUST_START],
          ['Litter', constants.routes.LITTER_START],
          ['Mud', constants.routes.MUD_START],
          ['Noise', constants.routes.NOISE_START],
          ['Vermin or pests', constants.routes.PESTS_START]
        ]
      },
      {
        registerStartRoutes: 'false',
        expectedLinks: [
          ['Dust', constants.urls.GOV_UK_DUST],
          ['Litter', constants.urls.GOV_UK_LITTER],
          ['Mud', constants.urls.GOV_UK_MUD],
          ['Noise', constants.urls.GOV_UK_NOISE],
          ['Vermin or pests', constants.urls.GOV_UK_PESTS]
        ]
      }
    ])('should render individual issue links except the current issue when REGISTER_START_ROUTES is $registerStartRoutes', async ({ registerStartRoutes, expectedLinks }) => {
      const originalRegisterStartRoutes = process.env.REGISTER_START_ROUTES
      process.env.REGISTER_START_ROUTES = registerStartRoutes

      try {
        const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
          [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
            reportersEmail: 'test@example.com',
            hasPhoneNumber: false,
            userAgreedForVideos: false,
            userAgreedForImages: false,
            problem: 'smell'
          }
        })
        const html = parse(response.payload)
        const links = html.querySelectorAll('.govuk-inset-text a')

        expect(links.map(link => [link.textContent, link.getAttribute('href')])).toEqual(expectedLinks)
      } finally {
        process.env.REGISTER_START_ROUTES = originalRegisterStartRoutes
      }
    })

    it.each([
      { problem: 'dust', label: 'Dust' },
      { problem: 'litter', label: 'Litter' },
      { problem: 'mud', label: 'Mud' },
      { problem: 'noise', label: 'Noise' },
      { problem: 'smell', label: 'Smell' },
      { problem: 'vermin/pests', label: 'Vermin or pests' }
    ])('should not link to the current $label journey', async ({ problem, label }) => {
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          reportersEmail: 'test@example.com',
          hasPhoneNumber: false,
          userAgreedForVideos: false,
          userAgreedForImages: false,
          problem
        }
      })
      const html = parse(response.payload)
      const links = html.querySelectorAll('.govuk-inset-text a')

      expect(links.map(link => link.textContent)).not.toContain(label)
    })

    it('should not show a link to report another problem when problem is not set', async () => {
      const response = await submitGetRequest({ url }, header, constants.statusCodes.OK, {
        [constants.redisKeys.REPORT_SENT_PAGE_DATA]: {
          reportersEmail: 'water@test.com',
          hasPhoneNumber: false,
          userAgreedForVideos: false,
          userAgreedForImages: false
        }
      })
      const html = parse(response.payload)

      expect(html.text).not.toContain('You can report other issues')
    })
  })
})
