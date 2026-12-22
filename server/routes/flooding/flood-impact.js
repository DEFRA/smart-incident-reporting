import constants from '../../utils/constants.js'

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_IMPACT,
    handler: async (_request, h) => h.view(constants.views.FLOOD_IMPACT)
  }
]
