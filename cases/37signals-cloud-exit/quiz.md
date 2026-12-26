# Knowledge check: 37signals: leaving the cloud

## s37-1: reasoning, choice
Which property of 37signals' workload mattered most for the decision?

- [ ] It was very large
  - A large but irregular load can still be a good fit for the cloud.
- [x] It was steady and predictable
  - Owned capacity costs the same whether or not you use it, so steady use makes it cheap.
- [ ] It used Kubernetes
  - They dropped Kubernetes as part of the move.
- [ ] It served customers in one country
  - Location was not part of the argument.

## s37-2: root-cause, choice
Why was file storage the last thing to leave AWS?

- [ ] Nothing else is compatible with S3
  - The new storage offers an S3-compatible interface.
- [ ] Copying the files was thought to be impossible
  - The copy was planned at about three weeks.
- [x] A four-year contract ran until June 2025
  - The other services were on one-year terms. Contracts decided the order.
- [ ] The files were rarely used
  - Frequency of use was not the reason.

## s37-3: scenario, choice
DHH names situations in which the cloud is the right choice. Which of these is one of them?

- [ ] A stable product with ten years of traffic history
  - This is the case for owning.
- [x] A new product with unpredictable demand
  - HEY planned for 30,000 sign-ups in six months and received 300,000 in three weeks.
- [ ] A company with an experienced operations team
  - That makes leaving easier.
- [ ] An application that runs in containers
  - That makes it portable, in either direction.

## s37-4: architecture, open
Your company spends $1 million a year on AWS. Your CTO has read about 37signals and wants a recommendation. What do you put into the comparison?

**Key points:**
- Load over time: the ratio of peak to average, and expected growth. {peak, average, steady, spike, growth, pattern, utili}
- First optimise the current bill: right-sizing, commitments, unused resources. {right-siz, rightsiz, reserved, savings plan, commit, unused, optimi, waste}
- The complete cost of owning: hardware, space, power, network, spares and people. {hardware, rack, colocation, power, people, staff, spare, network}
- The cost of moving, including data transfer and replacing managed services. {migrat, egress, moving, managed service, replace, transfer}
- The risk, and what you could no longer do quickly. {risk, region, flexib, scale quickly, lead time, disaster, failover}

**Model answer:** Compare five years, not one month. Begin with the load: if the peak is more than five times the average, stop here. Then optimise the current bill, because it is the honest baseline. Price the alternative completely: servers, racks, power, network, spare parts, a second site and the time of people who can run hardware. If you do not have them, add their salaries. Add the migration and the replacement of each managed service. Consider the middle way, too: own the steady part, rent the peaks. Present the range and the assumptions, not one number.

## s37-5: reasoning, open
The figures in this case come from the company that made the decision. How should that influence how you use them?

**Key points:**
- The authors benefit from the decision looking good. {bias, advocate, benefit, interest, promot, looking good, own decision}
- Parts are missing: the size of the team and the data-centre fees. {missing, team size, fees, not published, not disclosed, colocation, unknown}
- Later savings are projections, not results. {projection, projected, forecast, estimate, future, five year}
- It is still useful: the bill is published line by line, and the method can be copied. {still, useful, detail, method, line by line, bill, transparent}
- Do your own calculation. {own calculation, our own, own numbers, calculate, our data}

**Model answer:** It is an honest account by an enthusiast. The 2022 bill is published line by line, which is rare and valuable. But the fees for the racks and the size of the operations team are not public, most of the $10 million lies in the future, and the author also created the deployment tool. So use it as a checklist of what to compare, not as evidence of what you would save. The same caution applies to a cloud provider's success stories.
