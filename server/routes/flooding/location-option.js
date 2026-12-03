import constants from '../../utils/constants.js'

const handlers = {
  get: async (_request, h) => {
    return h.view(constants.views.FLOOD_LOCATION_OPTION)
  }
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_LOCATION_OPTION,
    handler: handlers.get
  }
]
