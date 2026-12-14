import constants from '../../utils/constants.js'

const handlers = {
  get: async (_request, h) => {
    return h.view(constants.views.FLOOD_EXCEEDED_ATTEMPTS, {
      enterAddress: constants.routes.FLOOD_LOCATION_ADDRESS
    })
  }
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_EXCEEDED_ATTEMPTS,
    handler: handlers.get
  }
]
