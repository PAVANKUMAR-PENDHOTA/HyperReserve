# Redis topology

Development uses one local Redis at `REDIS_URL`. The included Compose file starts three independent Redis instances for a local Redlock quorum experiment. Set `REDIS_URL=redis://127.0.0.1:6379` and `REDLOCK_REDIS_URLS=redis://127.0.0.1:6379,redis://127.0.0.1:6380,redis://127.0.0.1:6381`.

These are independent Redis processes, not a Redis Cluster and not a production HA deployment. Production should use three independent failure domains, private networking, TLS, ACL credentials, persistence, backups, alerting and tested failover. Do not expose Redis ports publicly. The application deliberately refuses to start in production with fewer than three Redlock clients.
