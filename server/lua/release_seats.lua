-- Delete only keys owned by this reservation token; never release another buyer's lock.
-- KEYS: seat lock keys. ARGV[1]: reservation lock token.
local token = ARGV[1]
local released = 0
for _, key in ipairs(KEYS) do
  if redis.call('GET', key) == token then
    redis.call('DEL', key)
    released = released + 1
  end
end
return released
