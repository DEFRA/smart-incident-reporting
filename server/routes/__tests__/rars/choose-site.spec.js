import { submitGetRequest, submitPostRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'
import { questionSets } from '../../../utils/question-sets.js'
import { findSitesNearby, SITE_SEARCH_KEY } from '../../../services/nearby-sites.js'

jest.mock('../../../services/nearby-sites.js', () => ({
  ...jest.requireActual('../../../services/nearby-sites.js'),
  findSitesNearby: jest.fn()
}))

const sites = [
  { id: 'EPR/AB1234CD', name: 'Acme Waste Ltd', address: '1, Industrial Estate, Testtown, TE1 0ST', distance: 0.1 },
  { id: 'WEX123456', name: 'Testco Recycling', address: '', distance: 1.2 }
]

const baseSession = {
  [constants.redisKeys.RARS_CONFIRM_ADDRESS]: {
    selectedAddress: [{ postcode: 'TE1 0ST', address: 'Test House, Testtown, TE1 0ST', x: 365739, y: 343015 }]
  },
  [constants.redisKeys.RARS_NEARBY_SITES]: sites
}

const problems = [
  { problem: 'smell', url: constants.routes.SMELL_CHOOSE_SITE, manualSite: constants.routes.SMELL_SOURCE_DETAILS, confirmSite: constants.routes.SMELL_CONFIRM_SITE },
  { problem: 'noise', url: constants.routes.NOISE_CHOOSE_SITE, manualSite: constants.routes.NOISE_SOURCE_DETAILS, confirmSite: constants.routes.NOISE_CONFIRM_SITE },
  { problem: 'dust', url: constants.routes.DUST_CHOOSE_SITE, manualSite: constants.routes.DUST_SOURCE_DETAILS, confirmSite: constants.routes.DUST_CONFIRM_SITE },
  { problem: 'litter', url: constants.routes.LITTER_CHOOSE_SITE, manualSite: constants.routes.LITTER_SOURCE_DETAILS, confirmSite: constants.routes.LITTER_CONFIRM_SITE },
  { problem: 'mud', url: constants.routes.MUD_CHOOSE_SITE, manualSite: constants.routes.MUD_SOURCE_DETAILS, confirmSite: constants.routes.MUD_CONFIRM_SITE },
  { problem: 'vermin/pests', url: constants.routes.PESTS_CHOOSE_SITE, manualSite: constants.routes.PESTS_SOURCE_DETAILS, confirmSite: constants.routes.PESTS_CONFIRM_SITE }
]

describe('RARS Choose Site Routes', () => {
  describe.each(problems)('$problem choose site', ({ url, manualSite, confirmSite }) => {
    describe('GET', () => {
      it('shows the loading state instead of the site form before requesting addresses', async () => {
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, {
          ...baseSession,
          [SITE_SEARCH_KEY]: { point: [365739, 343015] }
        })

        expect(response.payload).toContain(`http-equiv="refresh" content="1;url=${url}/results"`)
        expect(response.payload).toContain('<div class="hods-loading-spinner" role="status">')
        expect(response.payload).toContain('<div class="hods-loading-spinner__spinner" aria-hidden="true"></div>')
        expect(response.payload).toContain('<p class="govuk-body govuk-!-font-weight-bold">Getting site addresses</p>')
        expect(response.payload).not.toContain('<form')
        expect(response.payload).not.toContain('Acme Waste Ltd')
        expect(response.payload).not.toContain('Enter site address manually')
        expect(findSitesNearby).not.toHaveBeenCalled()
      })

      it('Happy: lists nearby sites', async () => {
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, baseSession)
        expect(response.payload).toContain('<b>2</b> addresses found within <b>3 kilometres</b> of <b>TE1 0ST</b>.')
        expect(response.payload).toContain('Acme Waste Ltd, 1, Industrial Estate, Testtown, TE1 0ST')
        expect(response.payload).toContain('- <b>0.10 kilometres</b>')
        expect(response.payload).toContain('- <b>1.20 kilometres</b>')
        expect(response.payload).toContain('value="1"')
        expect(response.payload).toContain(`href="${manualSite}"`)
        expect(response.payload).not.toContain('hods-loading-spinner')
        expect(response.payload).not.toContain('http-equiv="refresh"')
      })

      describe('GET results', () => {
        let pendingSession

        beforeEach(() => {
          pendingSession = {
            ...baseSession,
            [constants.redisKeys.RARS_SITE_FINDER_API_DOWN]: false,
            [SITE_SEARCH_KEY]: { point: [365739, 343015] }
          }
        })

        it('stores successful results and continues through site selection', async () => {
          findSitesNearby.mockResolvedValueOnce({ sites, apiDown: false })
          const result = await submitGetRequest({ url: `${url}/results` }, null, constants.statusCodes.REDIRECT, pendingSession)

          expect(result.headers.location).toBe(url)
          expect(findSitesNearby).toHaveBeenCalledWith(365739, 343015)
          expect(result.request.yar.get(SITE_SEARCH_KEY)).toBeFalsy()
          expect(result.request.yar.get(constants.redisKeys.RARS_SITE_FINDER_API_DOWN)).toBe(false)
          const response = await submitGetRequest({ url }, 'Choose the site you want to report')
          expect(response.payload).toContain('Acme Waste Ltd')
        })

        it('redirects failed lookups to manual entry with a notification', async () => {
          findSitesNearby.mockResolvedValueOnce({ sites: [], apiDown: true })
          const result = await submitGetRequest({ url: `${url}/results` }, null, constants.statusCodes.REDIRECT, pendingSession)

          expect(result.headers.location).toBe(manualSite)
          expect(result.request.yar.get(constants.redisKeys.RARS_SITE_FINDER_API_DOWN)).toBe(true)
          expect(result.request.yar.get(SITE_SEARCH_KEY)).toBeFalsy()
          const response = await submitGetRequest({ url: manualSite })
          expect(response.payload).toContain('Unable to load site addresses. Enter details manually')
          expect(response.payload).toContain('govuk-notification-banner')
        })

        it('keeps successful empty map results on the normal site selection page', async () => {
          findSitesNearby.mockResolvedValueOnce({ sites: [], apiDown: false })
          const response = await submitGetRequest({ url: `${url}/results` }, null, constants.statusCodes.REDIRECT, pendingSession)
          expect(response.headers.location).toBe(url)
        })

        it('does not repeat a completed lookup when results are refreshed', async () => {
          const response = await submitGetRequest({ url: `${url}/results` }, null, constants.statusCodes.REDIRECT, baseSession)
          expect(response.headers.location).toBe(url)
          expect(findSitesNearby).not.toHaveBeenCalled()
        })
      })

      it('redirects to enter site details manually when the site finder API is down', async () => {
        const response = await submitGetRequest(
          { url },
          null,
          constants.statusCodes.REDIRECT,
          { [constants.redisKeys.RARS_SITE_FINDER_API_DOWN]: true }
        )

        expect(response.headers.location).toBe(manualSite)
      })

      it('displays the selected address postcode in capitals', async () => {
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, {
          ...baseSession,
          [constants.redisKeys.RARS_CONFIRM_ADDRESS]: {
            selectedAddress: [{ postcode: 'te1 0st', address: 'Test House, Testtown, te1 0st', x: 365739, y: 343015 }]
          }
        })

        expect(response.payload).toContain('<b>2</b> addresses found within <b>3 kilometres</b> of <b>TE1 0ST</b>.')
      })

      it('handles missing nearby sites in session (uses empty array fallback)', async () => {
        const sessionWithoutSites = {
          [constants.redisKeys.RARS_CONFIRM_ADDRESS]: {
            selectedAddress: [{ postcode: 'TE1 0ST', address: 'Test House, Testtown, TE1 0ST', x: 365739, y: 343015 }]
          }
        }
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, sessionWithoutSites)
        expect(response.payload).toContain('<b>0</b> addresses found within <b>3 kilometres</b> of <b>TE1 0ST</b>.')
        expect(response.payload).toContain(`href="${manualSite}"`)
        expect(response.payload).not.toContain('type="radio"')
      })

      it('Happy: pre-selects a previously chosen site', async () => {
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, {
          ...baseSession,
          [constants.redisKeys.RARS_CONFIRM_SITE]: { selectedSite: sites[1] }
        })
        expect(response.payload).toMatch(/value="1"\s+checked/)
      })

      it('uses the manually entered postcode instead of an earlier searched postcode', async () => {
        const addressQuestion = questionSets.REPORT_REGULATED_SITE.questions.RARS_LOCATION_ADDRESS
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, {
          [constants.redisKeys.RARS_CONFIRM_ADDRESS]: {
            selectedAddress: [{ postcode: 'NE23 1RS', address: 'Earlier Search, NE23 1RS' }]
          },
          [constants.redisKeys.RARS_LOCATION_ADDRESS]: [{
            answerId: addressQuestion.answers.postcode.answerId,
            otherDetails: 'ne23 3as'
          }],
          [constants.redisKeys.RARS_NEARBY_SITES]: sites
        })

        expect(response.payload).toContain('<b>2</b> addresses found within <b>3 kilometres</b> of <b>NE23 3AS</b>.')
        expect(response.payload).toContain(`href="${manualSite}"`)
      })

      it.each([[[]], [sites]])('shows location provided for a map search', async (nearbySites) => {
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, {
          ...baseSession,
          [constants.redisKeys.RARS_NEARBY_SITES]: nearbySites,
          [constants.redisKeys.RARS_SITE_SEARCH_MAP_LOCATION]: true
        })

        expect(response.payload).toContain('of location provided.')
        expect(response.payload).not.toContain('of <b>TE1 0ST</b>.')
      })

      it('shows empty results and navigation when there are no nearby sites', async () => {
        const response = await submitGetRequest({ url }, 'Choose the site you want to report', constants.statusCodes.OK, {
          ...baseSession,
          [constants.redisKeys.RARS_NEARBY_SITES]: []
        })
        expect(response.payload).toContain('<b>0</b> addresses found within <b>3 kilometres</b> of <b>TE1 0ST</b>.')
        expect(response.payload).toContain(`href="${manualSite}"`)
        expect(response.payload).not.toContain('type="radio"')
        expect(response.payload).not.toContain('>Continue</button>')
      })
    })

    describe('POST', () => {
      it('Happy: stores selected site and redirects to confirm site', async () => {
        const options = { url, payload: { answerId: '0' } }
        const response = await submitPostRequest(options, constants.statusCodes.REDIRECT, baseSession)
        expect(response.headers.location).toEqual(confirmSite)
        expect(response.request.yar.get(constants.redisKeys.RARS_CONFIRM_SITE)).toEqual({ selectedSite: sites[0] })
      })

      it('handles missing nearby sites in session (uses empty array fallback)', async () => {
        const sessionWithoutSites = {
          [constants.redisKeys.RARS_CONFIRM_ADDRESS]: {
            selectedAddress: [{ postcode: 'TE1 0ST', address: 'Test House, Testtown, TE1 0ST', x: 365739, y: 343015 }]
          }
        }
        const options = { url, payload: { answerId: '0' } }
        const response = await submitPostRequest(options, constants.statusCodes.OK, sessionWithoutSites)
        expect(response.payload).toContain('Select a site')
        expect(response.payload).toContain('href="#answerId-1"')
      })

      it('Sad: shows an error when the selected site is not in the list', async () => {
        const options = { url, payload: { answerId: '5' } }
        const response = await submitPostRequest(options, constants.statusCodes.OK, baseSession)
        expect(response.payload).toContain('Select a site')
      })

      it('Sad: shows an error when no site is selected', async () => {
        const options = { url, payload: {} }
        const response = await submitPostRequest(options, constants.statusCodes.OK, baseSession)
        expect(response.payload).toContain('Select a site')
        expect(response.payload).toContain('href="#answerId-1"')
      })
    })
  })
})
