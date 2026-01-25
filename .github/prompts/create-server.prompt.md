---
agent: agent
---

## Dependencies

install fuse.js

## General

ensure the server has hot-reload so changes are instantly reflected

create a node.js server in the "server.ts" file

serve on port 3000

Add TS types and ensure everything type checks

import the "data.ts" as a TS file

Ensure any website can access and there will be no CORS errors in the browser

Ensure there's a global error handler that will catch any uncaught exception and return a 500

## Endpoints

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

include a GET endpoint called "history" that accepts a "name" query param and returns the matching result from data.json

```JSON
{
    "description": string,
    "name": string,
    "type": "Stock" | "ETF" | "Crypto",
    // history should not include any results in the future
    "history": [
        {
        "date": date string, i.e. "2026-03-02",
        "price": number
        },
        ...
    ]
}
```

include a GET endpoint called "quote" that accepts a "name" query param and returns the matching result from data.json for today's date

```JSON
{
    currentPrice: number,
    previousClosePrice: number, // Calculated based on the previous date
}
```

update the dockerfile to include the dependencies for the build and deployment. Ideally it would all be bundled if possible.
