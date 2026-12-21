import constants from '../../utils/constants.js'

const handlers = {
  get: async (_request, h) => {
    return h.view(constants.views.FLOOD_WHEN)
  }
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_WHEN,
    handler: handlers.get
  }
]
