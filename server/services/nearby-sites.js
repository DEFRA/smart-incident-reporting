import { getJson } from '../utils/util.js'

const PUBLIC_REGISTER_URL = 'https://environment.data.gov.uk/public-register'
const INSTALLATIONS = 'industrial-installations'
const WASTE = 'waste-operations'
const REGISTERS = [INSTALLATIONS, WASTE]
const SEARCH_RADIUS_KM = 3
const MAX_RESULTS = 2000

const searchRegister = async (register, query) => {
  try {
    const { items } = await getJson(`${PUBLIC_REGISTER_URL}/${register}/registration.json?${query}`, true)
    return { items }
  } catch (e) {
    console.log(`Error occurred while calling public register api for ${register}` + e)
    return { items: [], failed: true }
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

// installations carry an EPR/ prefix on the permit reference that the waste register omits
const normaliseRegistration = registrationNumber => (registrationNumber || '').toUpperCase().replace(/^EPR\//, '')

// installation addresses can repeat a line or end with the permit reference
const tidyAddress = address => {
  const parts = address.split(',').map(part => part.replace(/\s*-\s*EPR\/\w+$/i, '').trim())
  return parts
    .filter((part, index) => part && part.toLowerCase() !== parts[index - 1]?.toLowerCase())
    .join(', ')
}

const getNgr = ({ easting, northing } = {}) => (easting && northing ? `${easting}|${northing}` : undefined)

// Installations are always shown. A waste record is hidden when it is the same permit as, or at the same
// grid reference as, an installation. Remaining waste records at one grid reference are shown once.
const refineSites = entries => {
  const installations = entries.filter(entry => entry.register === INSTALLATIONS)
  const registrations = new Set(installations.map(entry => entry.registration))
  const ngrs = new Set(installations.map(entry => entry.ngr).filter(Boolean))
  const seenNgrs = new Set()
  const waste = entries
    .filter(entry => entry.register === WASTE && !(entry.registration && registrations.has(entry.registration)) && !ngrs.has(entry.ngr))
    .toSorted((a, b) => a.site.distance - b.site.distance || a.registration.localeCompare(b.registration))
    .filter(entry => {
      if (!entry.ngr) {
        return true
      }
      const isNew = !seenNgrs.has(entry.ngr)
      seenNgrs.add(entry.ngr)
      return isNew
    })
  return [...installations, ...waste]
    .toSorted((a, b) => a.site.distance - b.site.distance)
    .map(({ site }) => ({ ...site, address: tidyAddress(site.address) }))
}

const findSitesNearby = async (easting, northing) => {
  const query = new URLSearchParams({
    easting: Math.round(easting),
    northing: Math.round(northing),
    dist: SEARCH_RADIUS_KM,
    _limit: MAX_RESULTS
  })
  const results = await Promise.all(REGISTERS.map(register => searchRegister(register, query)))
  const items = results.flatMap((result, index) => result.items.map(item => ({ item, register: REGISTERS[index] })))
  const apiDown = results.some(result => result.failed)

  const sites = new Map()
  items
    .toSorted((a, b) => a.item.distance - b.item.distance)
    .forEach(({ item, register }) => {
      const siteAddress = item.site?.siteAddress
      const name = item.holder?.name || siteAddress?.organization_name
      const address = siteAddress?.address || ''
      const key = `${name}|${address}`
      if (name && !isMobilePlant(siteAddress) && !sites.has(key)) {
        // registration numbers are not unique across registers, so use the item URI
        sites.set(key, {
          register,
          registration: normaliseRegistration(item.registrationNumber),
          ngr: getNgr(item.site?.location),
          site: {
            id: item['@id'],
            name,
            address,
            streetAddress: siteAddress?.street_address || '',
            town: getTown(siteAddress),
            postcode: siteAddress?.postcode || '',
            registrationNumber: item.registrationNumber || '',
            primaryActivity: getPrimaryActivity(item.activity),
            distance: item.distance
          }
        })
      }
    })
  const entries = [...sites.values()]
  return { sites: refineSites(entries), allSites: entries.map(({ site }) => site), apiDown }
}

export {
  findSitesNearby
}
