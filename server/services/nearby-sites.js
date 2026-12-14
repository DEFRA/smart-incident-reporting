import { get } from '../utils/util.js'
import constants from '../utils/constants.js'

const SITE_SEARCH_KEY = 'rars/site-search'
const PUBLIC_REGISTER_URL = 'https://environment.data.gov.uk/public-register'
const REGISTERS = [
  'industrial-installations',
  'waste-operations'
]
const SEARCH_RADIUS_KM = 3
const MAX_RESULTS = 2000
const LOOKUP_TIMEOUT_MS = 10000

const searchRegister = async (register, query) => {
  const url = `${PUBLIC_REGISTER_URL}/${register}/registration.json?${query}`
  const { items } = await get(url, {
    json: true,
    timeout: LOOKUP_TIMEOUT_MS
  }, true)

  if (!Array.isArray(items)) {
    throw new Error(`Invalid public register response for ${register}`)
  }
  return items
}

const searchRegisters = async query => {
  try {
    const results = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Public register lookup timed out after 10 seconds')), LOOKUP_TIMEOUT_MS)
      Promise.all(REGISTERS.map(register => searchRegister(register, query)))
        .finally(() => clearTimeout(timeout))
        .then(resolve, reject)
    })
    return { items: results.flat(), apiDown: false }
  } catch (e) {
    console.log('Error occurred while calling public register api: ' + e)
    return { items: [], apiDown: true }
  }
}

// the town or city is what remains of the full address after the street address and the trailing postcode are removed
const getTown = ({ address = '', street_address: streetAddress = '', postcode = '' } = {}) => {
  let town = address
  if (streetAddress && town.startsWith(streetAddress)) {
    town = town.slice(streetAddress.length)
  }
  if (postcode && town.endsWith(postcode)) {
    town = town.slice(0, -postcode.length)
  }
  return town.split(',').map(part => part.trim()).filter(Boolean).join(', ')
}

// the api returns a single object instead of an array when there is only one activity
const getPrimaryActivity = activity => [activity ?? []].flat()
  .find(({ primaryActivityFlag }) => primaryActivityFlag === 1)?.comment || ''

// mobile plant permits have no fixed site address
const isMobilePlant = siteAddress => /mobile plant/i.test(siteAddress?.street_address || '')

const findSitesNearby = async (easting, northing) => {
  const query = new URLSearchParams({
    easting: Math.round(easting),
    northing: Math.round(northing),
    dist: SEARCH_RADIUS_KM,
    _limit: MAX_RESULTS
  })
  const { items, apiDown } = await searchRegisters(query)

  const sites = new Map()
  items
    .toSorted((a, b) => a.distance - b.distance)
    .forEach(item => {
      const siteAddress = item.site?.siteAddress
      const name = item.holder?.name || siteAddress?.organization_name
      const address = siteAddress?.address || ''
      const key = `${name}|${address}`
      if (name && !isMobilePlant(siteAddress) && !sites.has(key)) {
        // registration numbers are not unique across registers, so use the item URI
        sites.set(key, {
          id: item['@id'],
          name,
          address,
          streetAddress: siteAddress?.street_address || '',
          town: getTown(siteAddress),
          postcode: siteAddress?.postcode || '',
          registrationNumber: item.registrationNumber || '',
          primaryActivity: getPrimaryActivity(item.activity),
          distance: item.distance
        })
      }
    })
  return { sites: [...sites.values()], apiDown }
}

const prepareSiteSearch = (request, point, noSitesRedirect) => {
  request.yar.set(constants.redisKeys.RARS_NEARBY_SITES, [])
  request.yar.set(constants.redisKeys.RARS_SITE_FINDER_API_DOWN, false)
  request.yar.clear(SITE_SEARCH_KEY)
  if (point) {
    request.yar.set(SITE_SEARCH_KEY, { point, noSitesRedirect })
  }
}

export {
  findSitesNearby,
  prepareSiteSearch,
  SITE_SEARCH_KEY
}
