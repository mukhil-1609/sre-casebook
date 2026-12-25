---
title: Shopify: a monolith with walls
org: Shopify
year: 2019
kind: architecture
status: unread
order: 10
---
# Shopify: a monolith with walls

> Shopify kept one codebase and one deployment, and drew boundaries inside it instead of splitting it into microservices.

## Context

Shopify's core is one of the largest Ruby on Rails codebases in existence, with more than 2.8 million lines of Ruby and 500,000 commits. By the late 2010s, a change in one area could break something unrelated, and new developers had to understand too much at once.†

## Failure or decision

Shopify considered microservices and decided against them because of the complexity of distributed systems. A network call can fail, be slow, or be on a different version, and it cannot share a transaction.

It chose a **modular monolith**: code is split into components with defined boundaries, and everything still deploys together.

## Mechanism

1. Code was reorganised by business area, such as orders, shipping and billing, instead of by technical layer.†
2. Each component declares its dependencies and offers a public interface.
3. **Packwerk**, released in 2020, checks this statically. It flags code that uses a constant from a package it has not declared as a dependency.
4. Existing violations are recorded in a to-do list, so the check could be adopted without fixing everything first.†

The 2024 retrospective is the most valuable part of the story. Packwerk used to check privacy as well, meaning use of another package's internals. Those checks had turned it into an API design tool and drawn attention away from its purpose, the dependency graph. They were removed in version 3.0.

Static analysis also has blind spots. Packwerk cannot see constants created at runtime, so a package with no violations can still fail when it runs alone.

## Lesson

Microservices force you to have boundaries, but do not make them good ones. If you cannot draw clean lines inside one codebase, putting a network between the parts will not help.

And a tool measures what it can see. Clearing the violation list is not the same as good design.

## Would this hit us?

- [ ] Which of our services always deploy together? They may be one service with a network in the middle.
- [ ] How many services does one typical feature touch?
- [ ] Do any services share a database? That boundary exists only on the diagram.
- [ ] Is any dependency rule in our repo enforced by CI, or only written in a wiki?

**My notes:**

## Themes

- `boundaries`: boundaries were enforced in code, with no network calls added.
- `boring-tech`: one Rails application and one deployment avoided the cost of a distributed system.
- `reversible-change`: recording old violations let the rules be adopted gradually.

## Flashcards

**Q:** What is a modular monolith?
**A:** One codebase and one deployment, divided into components with enforced boundaries.
**Q:** Why did Shopify decide against microservices for its core?
**A:** They add the complexity of distributed systems. The boundaries Shopify wanted did not need a network.
**Q:** What does Packwerk check, and what did version 3.0 drop?
**A:** It checks declared dependencies between packages. Version 3.0 dropped privacy checks, which had distracted from the dependency graph.
**Q:** Why can a Ruby package with no Packwerk violations still fail when run alone?
**A:** Static analysis cannot see constants created at runtime.

## Links

- [Deconstructing the Monolith](https://shopify.engineering/deconstructing-monolith-designing-software-maximizes-developer-productivity) (original, 2019)
- [Under Deconstruction: The State of Shopify's Monolith](https://shopify.engineering/shopify-monolith)
- [A Packwerk Retrospective](https://railsatscale.com/2024-01-26-a-packwerk-retrospective/) (2024)
- [Packwerk source](https://github.com/Shopify/packwerk)

**Checked (2026-12-25):** codebase size, the decision, Packwerk's purpose, release and the retrospective's points, from search excerpts of Shopify's posts and the Packwerk README. † marks details from Claude's background knowledge.
