# Boundaries before network calls

A boundary is an agreement about what one part may know about another. You can have one inside a single program. You can also split a system into thirty services and have none.

## Why it matters

People often reach for microservices because the code is tangled. The network separates the *processes*, but not the *knowledge*. If two services must always change together, they are still one thing, and now the calls between them can fail.

A good boundary lets you replace what is behind it. That is worth having, whether or not a network runs along it.

## In practice

- **Signs of a missing boundary:** services that always deploy together, services that share a database, and one feature that needs five pull requests.
- **Declare dependencies, and let CI check them.** This works for Terraform modules and Helm charts as well as for code.
- **Keep data private.** Other teams use your API or your events, not your tables.
- **Put compatibility code at the edge,** in one layer, not all over the core.
- **Extract a service for a specific reason:** different scaling, sensitive data, a different release rhythm, or a separate team.
- **Test independence directly.** Start the part alone and see whether it works.

## Questions to think about

- Which two services in your system are really one? What would it take to join them?
- Which part could you replace completely without telling another team?
- Do your team boundaries match your system boundaries? Which came first?
