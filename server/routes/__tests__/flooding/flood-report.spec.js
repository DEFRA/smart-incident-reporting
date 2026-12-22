import { parse } from 'node-html-parser'
import { submitGetRequest } from '../../../__test-helpers__/server.js'
import constants from '../../../utils/constants.js'

describe(constants.routes.FLOOD_REPORT, () => {
  it('shows the FLOOD REPORT title', async () => {
    const response = await submitGetRequest({ url: constants.routes.FLOOD_REPORT }, 'FLOOD REPORT')
    expect(parse(response.payload).querySelector('h1').textContent).toBe('FLOOD REPORT')
  })
})
