---
title: WhatsApp: a few dozen engineers
org: WhatsApp
year: 2014
kind: architecture
status: unread
order: 11
---
# WhatsApp: a few dozen engineers

> WhatsApp served more than 450 million users with about 35 engineers, by keeping the product small and understanding its stack all the way down to the kernel.

## Context

When Facebook announced the $19 billion purchase in February 2014, WhatsApp had more than 450 million active users. Reports put the team at 32 to 35 engineers. The often-quoted "50 engineers" belongs to a later point, at about 900 million users.

## Failure or decision

- **Do one thing.** Messaging, with no advertising, games or gimmicks.†
- **Choose a runtime that fits.** Erlang was built for telephone switches. It handles huge numbers of small, isolated, mostly idle processes, which is what chat connections are.
- **Use few, large servers.** The team ran FreeBSD on big machines and pushed each one very hard, because fewer servers meant less to operate.

In 2012 WhatsApp announced more than 2 million TCP connections on one server.

## Mechanism

Each connected phone gets its own Erlang process. Processes share no memory, so one crash does not affect the others.

Getting from about 200,000 connections per server to 2 million was a cycle of measuring, finding the bottleneck, fixing it and repeating. The fixes included kernel patches such as a backported timecounter and network driver, and memory allocator changes in the Erlang VM.

By 2014 they ran about 1 million connections per server, *half* the record. Users had become more active, so each connection cost more, and the team wanted headroom.

## Lesson

Headcount follows complexity more than it follows users. Every feature, language and service you do not add is something nobody has to be on call for.

And a record is not an operating point. They proved 2 million and then ran at 1 million, because spare capacity is what absorbs a failure.

## Would this hit us?

- [ ] How many languages, databases and queues do we run per engineer on call?
- [ ] What does our busiest server do at its limit? Do we know what fails first?
- [ ] What headroom do we run with, and can we lose a zone without exceeding it?
- [ ] Which system could we switch off this quarter?

**My notes:**

## Themes

- `small-team-leverage`: narrow scope and few moving parts kept the operating load small.
- `boring-tech`: Erlang and FreeBSD were mature, and the team knew both deeply.
- `do-the-arithmetic`: capacity was measured per server, and then deliberately set at about half the record.
- `blast-radius`: isolated processes keep one connection's crash from affecting others.

## Flashcards

**Q:** Why does Erlang suit a chat server?
**A:** It runs huge numbers of small isolated processes, one per connection, and a crash in one does not affect the rest.
**Q:** WhatsApp proved 2 million connections per server. Why did it later run at about 1 million?
**A:** Users were more active, so each connection cost more, and the team wanted headroom for failures and spikes.
**Q:** Roughly how many engineers did WhatsApp have at its 2014 acquisition, and how many users?
**A:** About 32 to 35 engineers and more than 450 million users. The "50 engineers" figure goes with about 900 million users.

## Links

- [The WhatsApp Architecture Facebook Bought For $19 Billion](https://highscalability.com/the-whatsapp-architecture-facebook-bought-for-19-billion/)
- [How WhatsApp Grew to Nearly 500 Million Users](https://highscalability.com/how-whatsapp-grew-to-nearly-500-million-users-11000-cores-an/)
- [1 million is so 2011](https://blog.whatsapp.com/1-million-is-so-2011) (original)
- [Rick Reed's Erlang Factory slides, 2012 (PDF)](https://www.erlang-factory.com/upload/presentations/558/efsf2012-whatsapp-scaling.pdf) (original)

**Checked (2026-12-25):** users, team size range, connections, tuning and the later drop, from search excerpts. Sources disagree on team size, so a range is given. † marks details from Claude's background knowledge.
