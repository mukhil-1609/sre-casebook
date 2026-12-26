# Knowledge check: WhatsApp: a few dozen engineers

## wa-1: root-cause, choice
At 425,000 connections, Erlang's schedulers were 95% busy, but the CPU was only 35 to 45% used. What was the problem?

- [ ] The server needed a faster CPU
  - The CPU had plenty of time left.
- [x] Threads were waiting for locks
  - This is contention. Reed said that everything from 200,000 to 2 million was contention fixes.
- [ ] The network card was full
  - That would not keep the schedulers busy.
- [ ] Too many Erlang processes had been created
  - Many light processes are what Erlang is made for.

## wa-2: architecture, choice
Why did the team prefer few large servers to many small ones?

- [ ] Large servers never fail
  - They do, and each failure is larger.
- [ ] Erlang cannot run on small servers
  - It can.
- [x] Operational complexity grows with the number of nodes
  - Fewer servers meant less work for a small team.
- [ ] The hosting provider offered only large servers at a good price
  - It was a deliberate choice.

## wa-3: reasoning, choice
Why did WhatsApp run at about 1 million connections per server, after proving more than 2 million?

- [ ] A software update had reduced the capacity of every server
  - No such regression is described.
- [x] Each connection cost more, and they wanted headroom
  - Users were more active, and more functions ran on each server. A record shows what is possible. It is not a good place to operate.
- [ ] Facebook required it after the acquisition
  - Nothing suggests that.
- [ ] They had bought smaller servers
  - The servers of 2014 were more powerful.

## wa-4: scenario, open
A network switch fails for 30 seconds. When it returns, 200,000 clients and all of your nodes reconnect at once. What could go wrong, and how would you prepare?

**Key points:**
- Everything happens at once: connections, TLS handshakes, authentication and state loading. {at once, handshake, auth, login, state, spike, simultaneous}
- Messages between nodes may grow much faster than the number of nodes. {node, cluster, membership, gossip, quadratic, cubic, n^, between}
- Clients must spread their reconnections with jitter and backoff. {jitter, backoff, random, spread}
- Servers must limit how many they accept, and reject the rest quickly. {limit, rate, shed, reject, admission, throttle}
- Practise it: test a mass reconnection before it happens. {test, practise, practice, simulate, game day, drill, chaos}

**Model answer:** The network is back in 30 seconds, but the system may stay down for hours. Everyone needs a handshake, a login and their data at the same time. Inside the cluster, membership messages can explode. At WhatsApp one module sent messages in proportion to the cube of the number of nodes, and queues reached four million in seconds. Let clients wait a random time that grows. Limit new connections per second on the servers, and reject the rest cheaply. Then drain one node on purpose, and later a zone, to see how it really behaves.

## wa-5: reasoning, open
Your manager says: "WhatsApp managed 450 million users with 35 engineers. Why do we need 60?" Give a fair answer.

**Key points:**
- WhatsApp's product was very narrow. {narrow, simple, one thing, single product, few features, scope}
- Headcount follows complexity more than users. {complex, moving parts, number of systems, not users, features}
- What is not counted: the hosting provider ran the network, hardware and data centres. {provider, softlayer, hosting, not counted, outsourced, data cent}
- There is a useful question in it: what could we stop doing? {stop, remove, retire, simplify, switch off, reduce, consolidate}

**Model answer:** The comparison is not fair, but it contains a good question. WhatsApp did one thing, on one stack. Our work follows from the number of products, integrations and systems, not from the number of users. Those 35 also did not run the hardware or the data centres, because a provider did. Still, let us list our languages, databases and pipelines per person on call, and ask which ones we would choose again. Removing three systems might help more than hiring three people.
