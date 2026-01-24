---
agent: agent
---

install fuse.js

create a node.js server in the "server.ts" file

serve on port 3000

Add TS types and ensure everything type checks

import the data as a TS file

Ensure any website can access and there will be no CORS errors in the browser

include a GET endpoint called "search" that accepts a "q" query param, uses fuse.js to fuzzy find the matching results in data.json, and return just the name values. Limit it to 20 values max. The response will be of the following format:

```JSON
{
    count: number
    matches: {
        "desription": string;
        "name": string;
        "type": "Stock" | "ETF" | "Crypto"
        "price": number; // Get the current price for today's date
    }[]
}
```

include a GET endpoint called "get" that accepts a "name" query param and returns the matching result from data.json

```JSON
{
    "description": string,
    "name": string,
    "type": "Stock" | "ETF" | "Crypto",
    "history": [
        {
        "date": date string, i.e. "2026-03-02",
        "price": number
        },
        ...
    ]
}
```

update the dockerfile to include the dependencies for the build and deployment. Ideally it would all be bundled if possible.
