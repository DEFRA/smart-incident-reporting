import constants from '../utils/constants.js'
import { getServiceDetails } from '../utils/helpers.js'

const handlers = {
  get: async (request, h) => {
    const reportSentPageData = request.yar.get(constants.redisKeys.REPORT_SENT_PAGE_DATA)
    request.yar.reset()
    const context = getContext(reportSentPageData)

    return h.view(constants.views.REPORT_SENT, context)
  }
}

const getContext = (photoUploadDetails) => {
  const isFlood = photoUploadDetails?.isFlood === true
  let serviceDetails

  // TODO: we should get service details for other journeys too as they default to
  // Report an environmental problem on the report sent page
  if (isFlood) {
    serviceDetails = {
      serviceName: constants.serviceNames.FLOOD,
      pageTitleServiceName: constants.serviceNames.FLOOD,
      serviceUrl: process.env.REGISTER_START_ROUTES === 'true' ? '/' : constants.urls.GOV_UK_FLOOD
    }
  } else if (photoUploadDetails?.problem) {
    serviceDetails = getServiceDetails(photoUploadDetails.problem)
  }

  return {
    hideBackLink: true,
    photoUploadDetails,
    showBluePanel: !!(photoUploadDetails?.userAgreedForImages || (isFlood && photoUploadDetails?.userAgreedForVideos)),
    problem: isFlood ? undefined : photoUploadDetails?.problem,
    ...serviceDetails
  }
}

export default [
  {
    method: 'GET',
    path: constants.routes.REPORT_SENT,
    handler: handlers.get
  }
]
