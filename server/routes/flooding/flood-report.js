import constants from '../../utils/constants.js'

const handlers = {
  get: async (_request, h) => h.view(constants.views.FLOOD_REPORT)
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_REPORT,
    handler: handlers.get
  }
]
