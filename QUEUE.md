# Queue

Next cases to write, in suggested order. The reasons are from Claude's background knowledge and have not been checked yet.

1. **GitLab 2017, database deletion.** An engineer removed the wrong data directory, and several backup methods turned out not to work. Theme: practise failure.
2. **GitHub 2018, split-brain.** A 43-second network break led to about 24 hours of degraded service. Good lab. Theme: protect the datastore.
3. **AWS S3 2017.** A mistyped command removed too many servers. Theme: blast radius.
4. **Facebook 2021, BGP.** The backbone went down and took DNS and internal access with it. Theme: practise failure.
5. **AWS DynamoDB, October 2025.** A race condition in DNS automation. Theme: internal input is still input.
6. **Roblox 2021.** 73 hours down, with Consul under contention. Theme: expect partial failure.
7. **Knight Capital 2012.** A reused flag, with new code missing from one of eight servers. Good lab. Theme: config pushes are deployments.
8. **Slack, January 2021.** Network capacity did not scale with the return from holidays. Theme: do the arithmetic.
9. **Atlassian 2022.** A script deleted hundreds of customer sites, and restoring them took up to two weeks. Theme: make big changes reversible.
10. **Datadog, March 2023.** An automatic OS update cut networking across several clouds. Theme: blast radius.
11. **Dropbox, Magic Pocket.** Leaving S3 at a much larger scale than 37signals. Theme: do the arithmetic.
12. **AWS Builders' Library.** Shuffle sharding, static stability, and backoff with jitter. Theme: blast radius.
13. **How Complex Systems Fail**, Richard Cook. A short paper worth rereading after every incident.

The casebook has no case yet for the Kubernetes topic. A Kubernetes-specific incident would be a good addition.

## Lab ideas for existing cases

- `discord-trillions-of-messages`: a hot key with and without request coalescing. Small, and a good second lab.
- `google-sre-book`: burn-rate alerts in Prometheus, with an adjustable error rate.
- `stripe-api-versioning`: a payment endpoint with idempotency keys, tested against lost responses.
- `cloudflare-2025-feature-file`: a proxy that loads a generated file, crashing versus keeping the last good one.
- `figma-postgres-sharding`: logical sharding with Postgres views, then a physical split.
