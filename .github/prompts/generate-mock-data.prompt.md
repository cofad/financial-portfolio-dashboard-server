---
agent: agent
---

Generate 300 entries in data.ts of random data in the following format:

Include the TS type and ensure the data aligns to it and typechecks

```TS
type Data = {
    description: string;
    name: string;
    type: 'ETF' | 'Stock' | 'Crypto';
    history: {
        date: strin;
        price: number;
    }[]
}
```

```TS
const data = {
    description: max of 50 characters, use lorem ipsum
    name: string, alpha characters only, range of 3 to 5 characters in the following formats, "ABC", "ABCD", "ABCDE", "AA.CC"
    type: 'ETF' | 'Stock' | 'Crypto';
    history: [
        {
            date: '2026-03-02,
            price: floating point number with 2 decimal places, create data that has regular swings of 5-10% and some larger swings up to 20%
        }
        ... start on 2026-03-02 and include all dates back to 2025-08-01
    ]
}
```
