# Knowledge check: Shopify: a monolith with walls

## shop-1: architecture, choice
Shopify moved credit card storage into a separate service, although it prefers a monolith. Why does that make sense?

- [ ] It was the oldest code
  - Age is not a reason to extract something.
- [ ] Different programming languages were needed
  - No such reason is given.
- [x] Sensitive data benefits from isolation
  - It is a specific reason. The rule was "a service needs a reason", not "no services".
- [ ] It received the most traffic
  - That argument applies to storefront rendering.

## shop-2: root-cause, choice
A package reached zero Packwerk violations and then failed to start on its own. What does that show?

- [ ] Packwerk had a bug, and the package itself was fine
  - A bug was found on the way, but it was not the main reason.
- [x] The tool could not see every dependency
  - Start-up code and unusual loading paths were invisible to it.
- [ ] The package was too small to be useful
  - Size was not the issue.
- [ ] Ruby code cannot be modularised
  - They got it running in isolation in the end.

## shop-3: reasoning, choice
Why were privacy checks removed from Packwerk?

- [ ] They were too slow to run in CI on a large codebase
  - Speed was not the reason given.
- [ ] Nobody used them
  - They were used, and that was the problem.
- [x] Teams satisfied the check, not the goal
  - They made code public so that the check passed, and attention moved away from dependencies. The number improved while the design did not.
- [ ] Ruby added the same feature
  - It has a related feature, but that is not why.

## shop-4: architecture, open
A team wants to split its application into eight microservices, because "the code is a mess". What do you ask, and what do you suggest?

**Key points:**
- Ask what problem they have: deployment, scaling, ownership or code structure. {what problem, why, goal, deploy, scal, ownership}
- A bad boundary becomes harder to change once a network is in between. {boundar, network, harder, distributed, coupling}
- Create modules inside the application first, with rules checked in CI. {module, monolith, inside, first, ci, package}
- Extract a service when there is a specific reason. {specific reason, extract, one service, security, different scal, reason}
- Consider the operating cost: pipelines, monitoring, on-call and partial failures. {pipeline, monitor, on-call, operat, failure, latency, cost}

**Model answer:** "A mess" describes the structure of the code, and a network does not improve that. If you cannot draw clean lines in one repository, you will get eight services that must be deployed together. Suggest modules with declared dependencies, checked in CI, with existing violations on a list. When one module needs its own scaling, security or release rhythm, extract that one. Then compare the benefit with eight pipelines, eight sets of alerts and many new ways to fail.

## shop-5: scenario, open
You want to introduce a rule, "no Terraform module may use another team's internal resources", into a repository with 300 violations. How do you do it without stopping everybody's work?

**Key points:**
- Record the existing violations, and block only new ones. {baseline, existing, new ones, record, todo, to-do, allowlist, list}
- Check automatically in CI. {ci, pipeline, automat, check, lint, policy}
- Explain the reason, and offer a pattern for fixing it. {explain, why, document, example, pattern, guide}
- Prioritise by risk instead of trying to reach zero. {priorit, risk, important, zero, worst}
- Test the real goal: can the module be used alone? {alone, isolation, independent, real goal, actually, test}

**Model answer:** Write the check, generate a list of today's 300 violations, and let CI fail only on new ones. Work stays possible and the situation stops getting worse. Publish the reason, together with an example of a good fix. Then repair the violations that have caused incidents or that block a migration, and ignore the harmless ones for now. Shopify learned that the number alone misleads, so test the goal too: apply one module in an empty account and see if it works.
