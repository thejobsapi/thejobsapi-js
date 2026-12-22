import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import * as sdk from "../index.js";

const nativeFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = nativeFetch; });
const access = { key: "example" };
const collect = async iterator => {
  const rows = [];
  for await (const row of iterator) rows.push(row);
  return rows;
};

test("search preserves filters and follows a sparse page", async () => {
  const requests = [];
  globalThis.fetch = async (url, opts) => {
    requests.push({ url, opts });
    return Response.json(requests.length === 1 ?
      { jobs: [], next_cursor: "9007199254740995" } :
      { jobs: [{ id: 7, extra: [1] }], next_cursor: null });
  };
  const rows = await collect(sdk.searchJobs({ ...access, country: "CA", title: "R&D",
    province: ["ON", "BC"], remote: false, pages: 3 }));
  assert.deepEqual(rows, [{ id: 7, extra: [1] }]);
  assert.equal(requests.length, 2);
  const { url, opts } = requests[1];
  assert.equal(url.origin, "https://api.thejobsapi.com");
  assert.equal(url.pathname, "/v1/jobs");
  assert.equal(url.href.includes("example"), false);
  assert.equal(opts.headers.Authorization, "Bearer example");
  assert.equal(opts.redirect, "manual");
  assert.deepEqual(Object.fromEntries(url.searchParams), { country: "CA", limit: "10",
    description: "both", title: "R&D", province: "ON,BC", remote: "false", cursor: "9007199254740995" });
});

test("one page by default and cursor cycles stop", async () => {
  let calls = 0;
  globalThis.fetch = async () => {
    calls++;
    return Response.json({ jobs: [], next_cursor: "9" });
  };
  await collect(sdk.searchJobs({ ...access, country: "US" }));
  assert.equal(calls, 1);
  await assert.rejects(collect(sdk.searchJobs({ ...access, country: "GB", pages: 5 })), /repeated/);
  assert.equal(calls, 3);
});

test("changes preserves sequence numbers", async () => {
  const data = { changes: [], next_since: "123", more: false };
  globalThis.fetch = async url => {
    assert.equal(url.pathname, "/v1/changes");
    assert.equal(url.searchParams.get("since"), "0");
    return Response.json(data);
  };
  assert.deepEqual(await sdk.changes({ ...access, country: "AU", since: 0 }), data);
});

test("job, employer, ATS and stats routes", async () => {
  const routes = [
    [() => sdk.getJob(12, access), "jobs/12"], [sdk.aiChanges, "ai-changes"],
    [sdk.activeAts, "active-ats"], [sdk.activeAtsCount, "active-ats-count"],
    [sdk.modifiedAts, "modified-ats"], [sdk.expiredAts, "expired-ats"],
    [sdk.atsOrganizations, "ats-organizations"], [sdk.organizations, "organizations"],
    [() => sdk.getOrganization(17, access), "organizations/17"],
    [() => sdk.organizationByLinkedInId("7", access), "organizations/by-linkedin/7"],
    [sdk.stats, "stats"],
  ];
  for (const [call, path] of routes) {
    globalThis.fetch = async url => {
      assert.equal(url.pathname, "/v1/" + path);
      return Response.json({});
    };
    await call(access);
  }
  globalThis.fetch = async () => new Response("organization,active_jobs\n");
  assert.equal(await sdk.atsOrganizations({ ...access, format: "csv" }), "organization,active_jobs\n");
});

test("public datasets never receive credentials", async () => {
  const calls = [];
  globalThis.fetch = async (url, opts) => {
    assert.equal(opts.headers.Authorization, undefined);
    calls.push(url);
    return Response.json({});
  };
  await sdk.statistics(access);
  await sdk.weeklyReport();
  await sdk.weeklyReport("2026-10-18");
  assert.deepEqual(calls, ["https://thejobsapi.com/statistics.json", "https://thejobsapi.com/weekly.json",
    "https://thejobsapi.com/research/archive/2026-10-18.json"]);
});

test("invalid arguments fail before sending a request", async () => {
  let calls = 0;
  globalThis.fetch = async () => { calls++; throw new Error("unexpected request"); };
  for (const task of [sdk.jobs({ key: "" }), sdk.jobs({ ...access, apiKey: "example" }),
    sdk.getJob("../stats", access), sdk.getJob(Number.MAX_SAFE_INTEGER + 1, access),
    collect(sdk.searchJobs({ ...access, country: "US", pages: 0 })),
    sdk.weeklyReport("2026-02-31"), sdk.jobs({ ...access, timeoutMs: 0 }),
    sdk.changes({ ...access, country: "US" })]) {
    await assert.rejects(task);
  }
  assert.equal(calls, 0);
});

test("HTTP errors expose status and retry-after without exposing the body", async () => {
  let count = 0;
  globalThis.fetch = async () => {
    count++;
    return new Response("example", { status: 429, headers: { "Retry-After": "60" } });
  };
  await assert.rejects(sdk.jobs(access), e => e instanceof sdk.APIError &&
    e.status === 429 && e.retryAfter === "60" && !e.message.includes("example"));
  assert.equal(count, 1);
});
