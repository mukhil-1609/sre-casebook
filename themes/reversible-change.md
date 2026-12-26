# Make big changes reversible

The risk of a change depends less on its size than on whether you can go back. A large migration can be safe if each step can be tested, measured and undone. A one-line change can be dangerous if it cannot.

## Why it matters

Nobody can predict everything a large change will do. If you can go back, a mistake costs minutes. If you cannot, the same mistake costs a weekend, so people hesitate, prepare too long, and then change too much at once.

The usual technique is to separate the *logic* from the *data*, and the *release* from the *deployment*. Most mistakes then appear while undoing is still cheap.

## In practice

- **Expand, migrate, contract:** add the new column, write to both, copy old data, switch the reads, and remove the old column much later. Each step can be undone, except the last.
- **Feature flags** separate deploying code from switching it on.
- **Shadow traffic:** send a copy of the requests to the new system, compare the answers, and use only the old ones.
- **Keep data flowing back** to the old database for a while after a cutover, so that returning does not lose data.
- **Know the point of no return.** Write it into the plan, and stop there to decide deliberately.
- **Test the rollback,** not only the change. An untested rollback is an assumption.

## Questions to think about

- In your last migration, where was the point of no return? Did everyone know?
- Which of your deployments cannot be rolled back, because of a database change?
- How long should you keep the way back open, and what does that cost?
