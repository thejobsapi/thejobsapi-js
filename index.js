"use strict";

const api = "https://api.thejobsapi.com/v1/";
const site = "https://thejobsapi.com/";
const userAgent = "thejobsapi-js/0.3.0";

class APIError extends Error {
  constructor(status, retryAfter) {
    super("The Jobs API returned HTTP " + status);
    this.name = "APIError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

function scalar(value) {
  if (Array.isArray(value)) return value.map(scalar).join(",");
  if (!["string", "boolean", "number"].includes(typeof value)) {
    throw new TypeError("Use a string, number, boolean or array for a filter");
  }
  return String(value);
}

function id(value) {
  if ((typeof value === "number" && !Number.isSafeInteger(value)) ||
      !["string", "number"].includes(typeof value) || !/^[1-9][0-9]{0,18}$/.test(String(value))) {
    throw new TypeError("Pass a positive ID, using a string for large values");
  }
  return String(value);
}

async function read(url, { signal, timeoutMs = 30000 } = {}, key, csv = false) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 2147483647) {
    throw new RangeError("timeoutMs must be a positive timer duration");
  }
  const headers = { "User-Agent": userAgent };
  if (key) headers.Authorization = "Bearer " + key;
  const timeout = AbortSignal.timeout(timeoutMs);
  const response = await fetch(url, {
    headers, redirect: "manual",
    signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  });
  if (!response.ok) {
    await response.body?.cancel().catch(() => {});
    throw new APIError(response.status, response.headers.get("retry-after"));
  }
  return csv ? response.text() : response.json();
}

async function get(path, { key = process.env.THEJOBSAPI_KEY, signal, timeoutMs, ...filters } = {}) {
  if (typeof key !== "string" || !key.trim() || /[\r\n]/.test(key)) {
    throw new Error("Set THEJOBSAPI_KEY or pass key on the server");
  }
  const url = new URL(api + path);
  for (const [name, value] of Object.entries(filters)) {
    if (/^(?:api_?key|authorization|token|access_?token)$/i.test(name)) {
      throw new Error("Use key for credentials");
    }
    if (value != null) url.searchParams.set(name, scalar(value));
  }
  return read(url, { signal, timeoutMs }, key.trim(),
    path === "ats-organizations" && filters.format === "csv");
}

function jobs(options) {
  return get("jobs", options);
}

async function* searchJobs({ country, pages = 1, limit = 10, description = "both", ...options }) {
  if (!country) throw new TypeError("Provide country");
  if (!Number.isSafeInteger(pages) || pages < 1) throw new RangeError("pages must be a positive integer");
  const seen = new Set();
  for (let page = 0; page < pages; page++) {
    if (options.cursor != null) {
      const cursor = String(options.cursor);
      if (seen.has(cursor)) throw new Error("The API repeated a search cursor");
      seen.add(cursor);
    }
    const data = await jobs({ country, limit, description, ...options });
    yield* data.jobs;
    if (data.next_cursor == null) break;
    options.cursor = data.next_cursor;
  }
}

async function changes({ country, since, limit = 100, ...options }) {
  if (!country || since == null || since === "") throw new TypeError("Provide country and since");
  if (typeof since === "number" && !Number.isSafeInteger(since)) throw new TypeError("Pass large cursors as strings");
  return get("changes", { country, since, limit, ...options });
}

async function weeklyReport(ending, options) {
  if (ending == null) return read(site + "weekly.json", options);
  if (typeof ending !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(ending) ||
      !Number.isFinite(Date.parse(ending)) || new Date(ending).toISOString().slice(0, 10) !== ending) {
    throw new TypeError("Use YYYY-MM-DD for the week ending");
  }
  return read(site + "research/archive/" + ending + ".json", options);
}

exports.APIError = APIError;
exports.jobs = jobs;
exports.searchJobs = searchJobs;
exports.getJob = async (jobId, options) => get("jobs/" + id(jobId), options);
exports.changes = changes;
exports.aiChanges = options => get("ai-changes", options);
exports.activeAts = options => get("active-ats", options);
exports.activeAtsCount = options => get("active-ats-count", options);
exports.modifiedAts = options => get("modified-ats", options);
exports.expiredAts = options => get("expired-ats", options);
exports.atsOrganizations = options => get("ats-organizations", options);
exports.organizations = options => get("organizations", options);
exports.getOrganization = async (orgId, options) => get("organizations/" + id(orgId), options);
exports.organizationByLinkedInId = async (companyId, options) => get("organizations/by-linkedin/" + id(companyId), options);
exports.stats = options => get("stats", options);
exports.weeklyReport = weeklyReport;
exports.statistics = options => read(site + "statistics.json", options);
