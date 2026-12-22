# The Jobs API for Node.js

Search job postings from employer career sites and applicant tracking systems in the US, Canada, the UK, Australia and Germany. This official Node.js client also lets you look up employers, count openings and keep a job board in sync.

## Install

Use Node.js 20.3 or newer. Includes TypeScript declarations and supports both ESM and CommonJS. There are no runtime dependencies.

```sh
npm install thejobsapi
```

To install version 0.3.0 directly from GitHub, use this command.

```sh
npm install https://github.com/thejobsapi/thejobsapi-js/archive/refs/tags/v0.3.0.tar.gz
```

## Try it without an API key

See how many jobs appeared in Canada in the latest [weekly report](https://thejobsapi.com/weekly.json).

```js
import { weeklyReport } from "thejobsapi";

const report = await weeklyReport();
console.log(report.markets.CA.recent.total);
```

## Find nursing jobs in Toronto

[Get an API key](https://thejobsapi.com/docs) and set `THEJOBSAPI_KEY` in your server environment. Keep it out of browser code, mobile apps and source control. Authenticated requests use your [plan allowance](https://thejobsapi.com/pricing).

This search reads up to two pages of ten jobs each. Save it as `search.mjs` and run `node search.mjs`.

```js
import { searchJobs } from "thejobsapi";

const options = { country: "CA", city: "Toronto", title: "nurse", limit: 10, pages: 2 };
for await (const job of searchJobs(options)) {
  console.log(job.title, job.url);
}
```

Use `US`, `CA`, `GB`, `AU` or `DE` for a country. You can pass the [search filters](https://thejobsapi.com/docs/jobs) by their API names. For example, `has_salary: true` selects jobs with a structured salary. A list of sources becomes a comma-separated filter.

`searchJobs` reads one page by default. For manual pagination, use `jobs` and pass `next_cursor` back as `cursor` with the same filters. An empty page can still have a next cursor. Stop when that cursor is null.

## Track changes

This example reads a single batch from the US feed. Replace `"0"` with the last checkpoint you saved for that country.

```js
import { changes } from "thejobsapi";

const batch = await changes({ country: "US", since: "0", limit: 20 });
for (const event of batch.changes) {
  console.log(event.kind, event.job.id);
}
console.log(batch.next_since, batch.more);
```

Save `next_since` only after applying the whole batch. If `more` is true, request another batch. Keep separate checkpoints per country. The [sync example](https://github.com/thejobsapi/job-feed-sync-test-kit) demonstrates how to recover from an interrupted import with synthetic events.

## Available functions

| Task | Functions |
| --- | --- |
| Search and fetch a posting | `jobs`, `searchJobs`, `getJob` |
| Read job updates and AI fields | `changes`, `aiChanges` |
| Find new, modified and expired jobs | `activeAts`, `activeAtsCount`, `modifiedAts`, `expiredAts` |
| Look up employers | `atsOrganizations`, `organizations`, `getOrganization`, `organizationByLinkedInId` |
| Read statistics for one country | `stats` |
| Download public reports without a key | `statistics`, `weeklyReport` |

The client returns the API's response fields. See the [API reference](https://thejobsapi.com/docs) and [OpenAPI specification](https://thejobsapi.com/openapi.json) for parameters and examples.

## Handling errors

HTTP failures raise `APIError`. Check `status` for the HTTP code and `retryAfter` for the server's Retry-After header. The client makes no automatic retries. You can pass `signal` to cancel a request or `timeoutMs` to change the default 30,000 ms timeout.

## Tests

Run `npm test` from the repository root. Tests use local responses and need no API key.
