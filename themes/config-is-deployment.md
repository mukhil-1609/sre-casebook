# Config pushes are deployments

A deployment is any action that changes how production behaves. A new binary does that. So does a firewall rule, a feature flag, a DNS record, a generated data file or a customer's own setting.

Teams usually build careful pipelines for code, and then add a faster path for "only config". That path has the same power, and less protection.

## Why it matters

Config changes are more frequent than code changes, they spread faster, and fewer people look at them. They also tend to go everywhere at once, because a config store is built to be consistent. A bad value therefore reaches 100% of production before the first alert fires.

There is usually a good reason for the fast path, such as blocking an attack. The answer is not to remove it. The answer is to make the safe path the default, and the fast path a deliberate exception.

## In practice

- **Kubernetes:** a changed ConfigMap can reach all pods at once, and no rollout controls it. Put a hash of the config into the pod template's annotations, so that a config change becomes a normal rolling update with readiness checks.
- **Feature flags:** release by percentage, and record who changed what, in the same place as deployments.
- **Terraform:** one shared module used by every environment is a global push. Pin module versions and upgrade one environment at a time.
- **DNS, CDN and WAF:** use the provider's staging mode or a test zone, and keep the previous version ready to restore.
- **Incidents:** "What changed?" must cover flags, config, data pipelines and customer changes, not only deployments.

## Questions to think about

- Which change in your system reaches every user fastest? Who can make it, and who reviews it?
- If you gave all config a canary, what would the health signal be, and how long would it take?
- When is skipping the canary the right decision? Who may decide it?
