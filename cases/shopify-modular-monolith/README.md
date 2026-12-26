---
title: Shopify: a monolith with walls
org: Shopify
year: 2019
kind: architecture
order: 10
difficulty: intermediate
topics: architecture, delivery
technologies: Ruby on Rails, Packwerk, Monolith, Microservices
problem: In one huge codebase, a change in one area broke unrelated ones, and nobody could keep the whole system in their head.
decision: Keep one deployment, and create boundaries inside the code instead of splitting it into services.
takeaway: Boundaries come from design. Neither a network nor a tool will create good ones for you.
---
# Shopify: a monolith with walls

> Shopify kept one main codebase and one deployment, and has spent years drawing boundaries inside it instead of splitting it into microservices.

## Background and architecture

Shopify's core is one of the largest Ruby on Rails codebases in existence. In September 2020 it had more than 2.8 million lines of Ruby and 500,000 commits, and hundreds of developers worked on it.

Like most Rails applications, it was organised by technical role: all models in one folder, all controllers in another. Code for shipping sat beside code for billing, and anything could call anything.

```mermaid
flowchart TB
  subgraph Before["Before: by technical role"]
    direction LR
    M["models/<br/>orders, tax,<br/>shipping"] ~~~ V["views/<br/>orders, tax,<br/>shipping"] ~~~ C["controllers/<br/>orders, tax,<br/>shipping"]
  end
  subgraph After["After: by business area"]
    direction LR
    O["orders/<br/>models, views,<br/>controllers"] ~~~ T["tax/<br/>models, views,<br/>controllers"] ~~~ S["shipping/<br/>models, views,<br/>controllers"]
  end
  Before --> After
```

*The same code and the same deployment, in a different arrangement.*

## The engineering problem

By 2016 the lack of boundaries had become painful:

- **Unrelated breakage.** A harmless-looking change could cause a cascade of failures in unrelated tests. For example, the code for shipping rates called the code for taxes, so a change to taxes altered shipping.
- **Too much to learn.** A new developer on shipping also had to understand orders and payments.

The popular answer was microservices. The question was whether Shopify needed *separate deployments*, or only *separate responsibilities*.

## What failed or was decided

Shopify decided to increase modularity **without increasing the number of things to deploy**. It named the costs it wanted to avoid: several pipelines, network latency, unreliable calls, and refactoring across many services.

It did split off a few parts for specific reasons:

- **Storefront rendering**, because it only reads and has very high throughput.
- **Credit card storage**, because it handles sensitive data.

So the rule was never "no services". It was "a service needs a reason".

## Root cause and mechanism

**Step 1: move the code.** The team listed about 6,000 Ruby classes in a spreadsheet, labelled each with a business area by hand, and moved them in one enormous, scripted pull request.

**Step 2: find the dependencies.** A first tool, Wedge, recorded calls during tests. It took more than an hour and produced more noise than signal.

**Step 3: check the rules automatically.** **Packwerk**, released in September 2020, reads the code without running it and finds references between packages in a few minutes. At first it enforced two rules:

| Check | Rule |
|---|---|
| Dependency | Package A may use package B only if A has declared that dependency |
| Privacy | Package A may use only the *public* parts of package B |

Declared dependencies may not form a cycle. Existing violations go into a to-do file, so the rule applies to new code immediately while the old code is repaired over time.

## Impact

- In September 2020 the monolith had **37 components**, and Packwerk covered about a third of them. Shopify wrote openly that almost no component had a complete, strong boundary yet.
- One success stands out: Shopify replaced its whole tax calculation engine, because tax had been separated behind an interface.
- The posts give no figures for productivity, test time or incidents.

## Diagnosis and resolution

In 2024 the team that built Packwerk published a retrospective on its problems. It is the most valuable part of this story.

1. **Privacy checks solved the wrong problem.** To satisfy them, teams moved code into "public" folders. The result was a lot of poorly documented code that was never meant to be public. The checks also drew attention from dependencies to API design. They were **removed in version 3.0**.
2. **The tool finds problems but does not explain them.** It accepts any division into packages, even a bad one, and says nothing about how to fix a violation. Some fixes only added indirection.
3. **Violations were found faster than teams could fix them.** The to-do files became enormous.
4. **Names mislead.** "Shop billing settings" sounds like billing. In fact it contained a fraud flag that every request needs, so it belonged at the base of the system.
5. **It cannot see everything.** Code loaded in other ways, or at start-up, is invisible to it.

**The test that mattered.** One package, "Platform Essentials", reached zero violations after months of work. Then they tried to start it *on its own*, and it failed. The tool had been satisfied, but the package was not independent. They fixed it, and added a CI step that runs its tests in isolation.

## Lessons

**From the authors:**

- Running code is the best indicator of real progress, more than any metric.
- Early in the life of a system, no architecture is often the best architecture.
- Changing an architecture is largely a problem of people.
- Distributing code over several machines changes the *topology*, not the architecture.

**Our reading:**

- *A tool measures what it can see.* Once a number becomes the goal, people satisfy the number.
- *Test the property you want.* If you want independence, run the part alone.
- *Microservices do not solve this problem.* They move the same bad boundary onto a network, where it is harder to change.

## Trade-offs and alternatives

| Option | What you gain | What it costs |
|---|---|---|
| Leave the monolith as it is | No work now | Each change becomes riskier |
| **Modular monolith** | Boundaries, one pipeline, simple refactoring | Discipline. Everything still deploys and scales together. |
| Microservices | Independent deployment and scaling, enforced separation | Network failures, versioned interfaces, many pipelines |
| Libraries (gems) inside the monolith | Uses existing tools | Hides indirect dependencies |

## What to learn from this

You should be able to:

- Explain the difference between a boundary in code and a boundary in deployment.
- Give two good reasons to extract a service, and two bad ones.
- Describe how to introduce a rule into an old codebase without stopping all work.
- Explain why zero violations did not mean independence.

## Would this hit us?

- [ ] Which of our services always deploy together? They may be one service with a network in the middle. *Look at:* deployment history over a month.
- [ ] How many services does one typical feature touch? *Look at:* the last five features.
- [ ] Do any services share a database? Then that boundary exists only on the diagram.
- [ ] Is any dependency rule in our repos enforced by CI, or only written in a wiki? *Look at:* Terraform modules and shared Helm charts too.
- [ ] Can each of our services start and pass its tests with nothing else running? *Try:* one of them.

**My notes:**

## Themes

- `boundaries`: boundaries were drawn in code, with no network calls added.
- `boring-tech`: one Rails application and one pipeline avoided most of the cost of a distributed system.
- `reversible-change`: recording old violations let the rules be adopted gradually.

## Related cases

- `figma-postgres-sharding`: the same instinct, applied to a database.
- `stripe-api-versioning`: how to change an interface that others depend on.
- `whatsapp-small-team`: another team that kept the number of moving parts low.

## Flashcards

**Q:** What is a modular monolith?
**A:** One codebase and one deployment, divided into components with enforced boundaries.
**Q:** Why did Shopify decide against microservices for its core?
**A:** They add the complexity of distributed systems. The boundaries Shopify wanted did not need a network.
**Q:** What does Packwerk check, and what did version 3.0 drop?
**A:** It checks declared dependencies between packages. Version 3.0 dropped privacy checks, which had distracted from the dependency graph.
**Q:** Why can a Ruby package with no Packwerk violations still fail when run alone?
**A:** Packwerk sees only constants loaded in the standard way. It misses code loaded by other means or at start-up, and constants created while the program runs.

## Sources

- **Original, read in full:** [Deconstructing the Monolith](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity). 2019, the decision.
- **Original, read in full:** [Under Deconstruction: The State of Shopify's Monolith](https://shopify.engineering/shopify-monolith). 2020, an honest progress report.
- **Original, read in full:** [Enforcing Modularity in Rails Apps with Packwerk](https://shopify.engineering/enforcing-modularity-rails-apps-packwerk). 2020, the tool.
- **Original, read in full:** [A Packwerk Retrospective](https://railsatscale.com/2024-01-26-a-packwerk-retrospective/). 2024. If you read only one, read this.
- **Code, read in part:** [Packwerk source](https://github.com/Shopify/packwerk).

## Evidence

Every fact was checked against Shopify's four posts on 2026-12-26. The posts report no counts of components or violations after 2020.

An earlier version described the boundaries as finished. They were a goal, and Shopify says so.
