import constants from '../../utils/constants.js'

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_WHAT_RISK,
    handler: async (request, h) => h.view(constants.views.FLOOD_WHAT_RISK)
  }
]
