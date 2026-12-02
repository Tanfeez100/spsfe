const valueCache = new Map()
const inflightRequests = new Map()

export function getCachedValue(key, maxAgeMs = 5 * 60 * 1000) {
  const entry = valueCache.get(key)
  if (!entry) return null
  if (Date.now() - entry.updatedAt > maxAgeMs) {
    valueCache.delete(key)
    return null
  }
  return entry.data
}

export function isCacheFresh(key, ttlMs = 60 * 1000) {
  const entry = valueCache.get(key)
  if (!entry) return false
  return Date.now() - entry.updatedAt <= ttlMs
}

export function setCacheValue(key, data) {
  valueCache.set(key, {
    data,
    updatedAt: Date.now(),
  })
  return data
}

/**
 * Deduplicates concurrent identical requests and caches responses for ttlMs.
 */
export function cachedRequest(key, fetcher, { ttlMs = 60 * 1000, force = false } = {}) {
  if (!force && isCacheFresh(key, ttlMs)) {
    return Promise.resolve(valueCache.get(key).data)
  }

  if (!force && inflightRequests.has(key)) {
    return inflightRequests.get(key)
  }

  const promise = Promise.resolve()
    .then(() => fetcher())
    .then((result) => {
      setCacheValue(key, result)
      return result
    })
    .finally(() => {
      inflightRequests.delete(key)
    })

  inflightRequests.set(key, promise)
  return promise
}

export function invalidateCachePrefix(prefix) {
  for (const key of valueCache.keys()) {
    if (key.startsWith(prefix)) {
      valueCache.delete(key)
    }
  }
}

export function clearAllApiCache() {
  valueCache.clear()
  inflightRequests.clear()
}
