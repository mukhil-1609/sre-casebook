# Limit the blast radius

Something will fail. The blast radius is how much fails *with* it. You choose it in advance, by deciding what is shared: a process, a cluster, a region, an account or a release.

Prevention and containment are different kinds of work. Prevention needs you to imagine the fault. Containment does not.

## Why it matters

A list of possible faults is never complete. A boundary helps anyway, because it works against faults that nobody has thought of.

Containment costs something. Separate cells need spare capacity, and there is more to operate. So put the boundaries where a failure would hurt most.

## In practice

- **Rollouts:** one pod, one node pool, one region, then the rest, with time to observe between the steps.
- **Kubernetes:** separate node pools for critical workloads, resource limits, PodDisruptionBudgets, and more than one cluster for the services you cannot lose.
- **Cloud:** separate accounts for production and everything else, so that a mistake with credentials or quotas stays inside one of them.
- **Cells:** split customers into groups with their own capacity. A bad request then affects one group.
- **Dependencies:** a separate connection pool and timeout for each dependency, so that one slow service cannot use up everything.

## Questions to think about

- What is the largest thing in your system that one person can break with one command?
- Which component do *all* customers share? What would it cost to have two of them?
- If you could draw only one new boundary this year, where would it save the most?
