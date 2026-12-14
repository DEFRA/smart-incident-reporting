import constants from '../../utils/constants.js'
import { getErrorSummary } from '../../utils/helpers.js'
import { findByPostcode } from '../../services/find-location.js'

const postcodeDetailsKey = 'flooding-postcode-details'

const handlers = {
  get: async (request, h) => {
    if (!request.yar.get(constants.redisKeys.FLOOD_FIND_ADDRESS)) {
      return h.redirect(constants.routes.FLOOD_FIND_ADDRESS)
    }

    const result = await findAddresses(request)
    request.yar.set(constants.redisKeys.FLOOD_CHOOSE_ADDRESS, result)
    return h.view(constants.views.FLOOD_CHOOSE_ADDRESS, {
      ...result,
      ...getContext(request)
    })
  },
  post: async (request, h) => {
    const result = request.yar.get(constants.redisKeys.FLOOD_CHOOSE_ADDRESS)
    if (!result) {
      return h.redirect(constants.routes.FLOOD_FIND_ADDRESS)
    }

    const { answerId } = request.payload
    const selectedAddress = result.resultsData?.filter(item => String(item.uprn) === String(answerId)) || []
    if (selectedAddress.length === 0) {
      const errorSummary = getErrorSummary()
      errorSummary.errorList.push({
        text: 'Select an address',
        href: '#answerId-1'
      })
      return h.view(constants.views.FLOOD_CHOOSE_ADDRESS, {
        ...result,
        ...getContext(request),
        errorSummary
      })
    }

    request.yar.set(constants.redisKeys.FLOOD_CONFIRM_ADDRESS, { selectedAddress })
    return h.redirect(constants.routes.FLOOD_CONFIRM_ADDRESS)
  }
}

const getContext = request => {
  const selectedAddress = request.yar.get(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)?.selectedAddress
  return {
    answer: selectedAddress?.[0]?.uprn,
    findAddress: constants.routes.FLOOD_FIND_ADDRESS,
    confirmAddress: constants.routes.FLOOD_CONFIRM_ADDRESS,
    enterAddress: constants.routes.FLOOD_LOCATION_ADDRESS
  }
}

const findAddresses = async request => {
  const cachedResult = request.yar.get(constants.redisKeys.FLOOD_CHOOSE_ADDRESS)
  const search = request.yar.get(constants.redisKeys.FLOOD_FIND_ADDRESS)
  const buildingDetails = search.buildingDetails || ''
  const { postcode } = search
  const isPostcodeCached = cachedResult?.postcode === postcode
  const isBuildingDetailsCached = cachedResult?.buildingDetails === buildingDetails

  if (cachedResult && isPostcodeCached && isBuildingDetailsCached) {
    return cachedResult
  }

  request.yar.clear(constants.redisKeys.FLOOD_CONFIRM_ADDRESS)
  let payload
  const cachedPayload = request.yar.get(postcodeDetailsKey)
  if (isPostcodeCached && !isBuildingDetailsCached && cachedPayload) {
    payload = cachedPayload
  } else {
    const apiResults = await findByPostcode(postcode)
    payload = apiResults.payload
    request.yar.set(postcodeDetailsKey, payload)
  }

  if (payload.header.totalresults === 0) {
    return { resultsFound: false, buildingDetails, postcode }
  }

  const { results, fullResults } = processPayload(payload, buildingDetails)
  const resultsData = results.map(item => ({
    uprn: item.UPRN,
    postcode: item.POSTCODE,
    address: capitaliseAddress(item.ADDRESS),
    x: item.X_COORDINATE,
    y: item.Y_COORDINATE
  }))

  return {
    resultsFound: true,
    buildingDetails,
    postcode,
    showFullResults: fullResults,
    resultsData,
    resultlength: resultsData.length
  }
}

const processPayload = (payload, buildingDetails) => {
  const results = []
  const filteredItems = payload.results.map(item => item.DPA).filter(item => filterResults(item.ADDRESS, buildingDetails))
  const fullResults = filteredItems.length === 0
  const allItems = fullResults ? payload.results.map(item => item.DPA) : filteredItems
  allItems.forEach(item => {
    if (!results.some(result => result.UPRN === item.UPRN)) {
      results.push(item)
    }
  })

  results.sort((a, b) => a.ADDRESS.localeCompare(b.ADDRESS, 'en-GB', { numeric: true, sensitivity: 'base' }))
  return { results, fullResults }
}

const filterResults = (address, buildingDetails) => {
  const addressParts = address.toLowerCase().split(', ')
  const n = 2
  const addressLine1 = addressParts.slice(0, -n)
  return addressLine1.includes(buildingDetails.toLowerCase())
}

const capitaliseAddress = address => {
  const components = address.split(', ')
  for (let i = 0; i < components.length - 1; i++) {
    const words = components[i].split(' ')
    for (let j = 0; j < words.length; j++) {
      words[j] = words[j].charAt(0).toUpperCase() + words[j].slice(1).toLowerCase()
    }
    components[i] = words.join(' ')
  }
  return components.join(', ')
}

export default [
  {
    method: 'GET',
    path: constants.routes.FLOOD_CHOOSE_ADDRESS,
    handler: handlers.get
  },
  {
    method: 'POST',
    path: constants.routes.FLOOD_CHOOSE_ADDRESS,
    handler: handlers.post
  }
]
