-- KEYS: one Redis key per requested seat (all keys belong to the same Redis instance)
-- ARGV[1]: opaque reservation lock token
-- ARGV[2]: TTL in whole seconds
-- Return {1} on success; {0, index} when one key is already held.
-- Lua executes atomically, so no other client can interleave between preflight and SET.
local token = ARGV[1]
local ttl = tonumber(ARGV[2])

for i, key in ipairs(KEYS) do
  if redis.call('EXISTS', key) == 1 then
    return {0, i}
  end
end

for _, key in ipairs(KEYS) do
  local result = redis.call('SET', key, token, 'NX', 'EX', ttl)
  if not result then
    -- Defensive rollback. Normally impossible because Lua is atomic.
    for _, rollbackKey in ipairs(KEYS) do
      if redis.call('GET', rollbackKey) == token then redis.call('DEL', rollbackKey) end
    end
    return {0, 0}
  end
end

return {1}
