export function applyLruOperation(cache, capacity, operation) {
  if (!Array.isArray(cache)) throw new TypeError("cache must be an array");
  if (!Number.isInteger(capacity) || capacity < 1) {
    throw new TypeError("capacity must be a positive integer");
  }
  if (cache.length > capacity) throw new TypeError("cache cannot exceed its capacity");
  if (
    !operation ||
    !["GET", "PUT"].includes(operation.type) ||
    typeof operation.key !== "string" ||
    !operation.key.trim() ||
    (operation.type === "PUT" && operation.value === undefined)
  ) {
    throw new TypeError("operation must be a valid GET or PUT with a key");
  }

  const nextCache = cache.map((entry) => {
    if (!entry || typeof entry.key !== "string" || entry.value === undefined) {
      throw new TypeError("cache entries must have a key and value");
    }
    return { key: entry.key, value: entry.value };
  });
  if (new Set(nextCache.map(({ key }) => key)).size !== nextCache.length) {
    throw new TypeError("cache keys must be unique");
  }

  const index = nextCache.findIndex((entry) => entry.key === operation.key);
  if (operation.type === "GET") {
    if (index === -1) return { cache: nextCache, result: { kind: "miss", key: operation.key } };
    const [entry] = nextCache.splice(index, 1);
    nextCache.push(entry);
    return {
      cache: nextCache,
      result: { kind: "hit", key: entry.key, value: entry.value },
    };
  }

  if (index !== -1) {
    const [entry] = nextCache.splice(index, 1);
    entry.value = operation.value;
    nextCache.push(entry);
    return {
      cache: nextCache,
      result: { kind: "update", key: entry.key, value: entry.value },
    };
  }

  const evictedKey = nextCache.length >= capacity ? nextCache.shift().key : null;
  nextCache.push({ key: operation.key, value: operation.value });
  return {
    cache: nextCache,
    result: { kind: "insert", key: operation.key, value: operation.value, evictedKey },
  };
}
