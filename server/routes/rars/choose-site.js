import constants from '../../utils/constants.js'
import { getErrorSummary, getServiceDetails } from '../../utils/helpers.js'
import { questionSets } from '../../utils/question-sets.js'
import { findSitesNearby, SITE_SEARCH_KEY } from '../../services/nearby-sites.js'

const addressQuestion = questionSets.REPORT_REGULATED_SITE.questions.RARS_LOCATION_ADDRESS

const createChooseSiteRoutes = ({ problem, route, redirect }) => {
  const serviceDetails = getServiceDetails(problem)

  const handlers = {
    get: async (request, h) => {
      if (request.yar.get(constants.redisKeys.RARS_SITE_FINDER_API_DOWN) === true) {
        return h.redirect(redirect.manualSite)
      }

      if (request.yar.get(SITE_SEARCH_KEY)) {
        return h.view(constants.views.RARS_CHOOSE_SITE, {
          ...serviceDetails,
          isLoading: true,
          resultsUrl: `${route}/results`,
          hideBackLink: true
        })
      }

      const sites = request.yar.get(constants.redisKeys.RARS_NEARBY_SITES) || []
      return h.view(constants.views.RARS_CHOOSE_SITE, {
        ...serviceDetails,
        ...getContext(request, sites, redirect)
      })
    },
    results: async (request, h) => {
      const search = request.yar.get(SITE_SEARCH_KEY)
      if (!search) {
        return h.redirect(route)
      }

      const { sites, apiDown } = await findSitesNearby(...search.point)
      request.yar.set(constants.redisKeys.RARS_NEARBY_SITES, sites)
      request.yar.set(constants.redisKeys.RARS_SITE_FINDER_API_DOWN, apiDown)
      request.yar.clear(SITE_SEARCH_KEY)

      if (apiDown) {
        return h.redirect(redirect.manualSite)
      }
      return h.redirect(sites.length === 0 && search.noSitesRedirect ? search.noSitesRedirect : route)
    },
    post: async (request, h) => {
      const { answerId } = request.payload
      const sites = request.yar.get(constants.redisKeys.RARS_NEARBY_SITES) || []
      // the option value is the list position, as a url in the form body can be blocked by the web application firewall
      const selectedSite = /^\d+$/.test(answerId) ? sites[Number(answerId)] : undefined

      if (!selectedSite) {
        const errorSummary = getErrorSummary()
        errorSummary.errorList.push({
          text: 'Select a site',
          href: '#answerId-1'
        })
        return h.view(constants.views.RARS_CHOOSE_SITE, {
          ...serviceDetails,
          ...getContext(request, sites, redirect),
          errorSummary
        })
      }

      request.yar.set(constants.redisKeys.RARS_CONFIRM_SITE, { selectedSite })

      return h.redirect(redirect.confirmSite)
    }
  }

  return [
    { method: 'GET', path: route, handler: handlers.get },
    { method: 'GET', path: `${route}/results`, handler: handlers.results },
    { method: 'POST', path: route, handler: handlers.post }
  ]
}

const getContext = (request, sites, redirect) => {
  const mapLocation = request.yar.get(constants.redisKeys.RARS_SITE_SEARCH_MAP_LOCATION)
  const manualAddress = request.yar.get(constants.redisKeys.RARS_LOCATION_ADDRESS)
  const selectedAddress = request.yar.get(constants.redisKeys.RARS_CONFIRM_ADDRESS)?.selectedAddress
  const postcode = (manualAddress?.find(
    answer => answer.answerId === addressQuestion.answers.postcode.answerId
  )?.otherDetails || selectedAddress?.[0]?.postcode)?.toUpperCase()
  const confirmedSite = request.yar.get(constants.redisKeys.RARS_CONFIRM_SITE)
  return {
    sites,
    resultlength: sites.length,
    postcode,
    mapLocation,
    answer: sites.findIndex(site => site.id === confirmedSite?.selectedSite.id),
    manualSite: redirect.manualSite
  }
}

export default createChooseSiteRoutes
