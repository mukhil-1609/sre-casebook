# Do the arithmetic first

Many design discussions can be settled in five minutes with rough numbers: requests per second, bytes, round trips, cost per month. You need the order of magnitude, not three digits.

## Why it matters

Intuition is poor at very large and very small numbers. An estimate shows when an idea is wrong by a factor of 100, *before* anyone builds it.

Arithmetic also makes assumptions visible. If you disagree about the result, you can now look for the number on which you disagree.

## In practice

- **Latency:** count the sequential round trips, and multiply. Within a zone, 40 trips are invisible. Between continents, they take 6 seconds.
- **Capacity:** peak requests per second × seconds per request = requests in progress. At 2,000 per second and 50 ms, that is 100 at any moment.
- **Bandwidth and storage:** 5,000 log lines per second × 500 bytes is about 200 GB a day.
- **Reliability:** 99.9% allows 43 minutes a month. Five services in a row at 99.9% give about 99.5%.
- **Cost:** compare several years, and include people, data transfer and the cost of moving.
- **Migration time:** data ÷ measured rate. 100 TB at 1 Gbit/s takes more than nine days.

Then test the number that matters most.

## Questions to think about

- How many requests are in progress in your main service at peak? Does your connection pool match?
- What does one million requests cost you?
- Which number in your last design document did nobody check?
