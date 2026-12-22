/** Send credentials only from server-side code. */
export type Market = "US" | "CA" | "GB" | "UK" | "AU" | "DE";
export interface RequestOptions {
  signal?: AbortSignal;
  /** Request deadline in milliseconds. Defaults to 30000. */
  timeoutMs?: number;
}
export interface Access extends RequestOptions { key?: string }
type Many<T> = T | readonly T[];
type Input = string | number;
type Data = Record<string, unknown>;
type Window = "1h" | "24h" | "7d" | "30d" | "6m";
export interface Job extends Data {
  id: number;
  title: string;
  url: string;
  country?: Market;
  organization?: string | null;
  source?: string;
  apply_url?: string | null;
  description_text?: string | null;
  description_html?: string | null;
}
export interface SearchOptions extends Access {
  country?: Market;
  q?: string;
  title?: string;
  city?: string;
  province?: Many<string>;
  state?: Many<string>;
  region?: Many<string>;
  source?: Many<string>;
  employment_type?: Many<string>;
  remote?: boolean;
  has_salary?: boolean;
  skill?: Many<string>;
  derived?: boolean;
  window?: Window;
  description?: "none" | "text" | "html" | "both";
  source_fields?: boolean;
  include_organization?: boolean;
  include_ai?: boolean;
  include_enrichment?: boolean;
  department?: Many<string>;
  career_level?: Many<string>;
  work_arrangement?: Many<string>;
  occupation?: Many<string>;
  skill_id?: Many<Input>;
  lightcast_skill?: Many<string>;
  lightcast_min_confidence?: number;
  limit?: number;
  cursor?: string;
}
export interface FeedFilters extends Access {
  country?: Many<Market> | string;
  title?: string;
  title_advanced?: string;
  id?: Many<Input>;
  description?: string;
  description_advanced?: string;
  location?: string;
  location_advanced?: string;
  organization?: Many<string>;
  exclude_organization?: Many<string>;
  organization_advanced?: string;
  source?: Many<string>;
  exclude_source?: Many<string>;
  date_posted_gte?: string;
  date_posted_lt?: string;
  date_created_gte?: string;
  date_created_lt?: string;
  has_salary?: boolean;
  remote?: boolean;
  has_no_location?: boolean;
  skill?: Many<string>;
}
interface FeedPage extends FeedFilters {
  limit?: number;
  offset?: number;
  cursor?: Input;
  description_format?: "none" | "text" | "html";
  include_source_fields?: boolean;
  include_derived?: boolean;
  include_basic_organization_details?: boolean;
}
export interface ChangeOptions extends Access {
  country: Market;
  since: Input;
  limit?: number;
  description?: SearchOptions["description"];
  source_fields?: boolean;
  include_ai?: boolean;
}
export interface Batch {
  changes: {
    seq: string;
    at: string;
    kind: "created" | "updated" | "expired" | "excluded";
    job: Pick<Job, "id"> & Partial<Job>;
  }[];
  next_since: string;
  more: boolean;
}
export interface OrganizationOptions extends Access {
  name?: string;
  country?: Market;
  industry?: Many<string>;
  size?: Many<string>;
  hiring_trend?: "growing" | "steady" | "slowing" | "new";
  has_lmia?: boolean;
  states_visa_sponsorship?: boolean;
  has_website?: boolean;
  limit?: number;
  cursor?: string;
}
interface Counts { total: number; ai: number; software: number; entry: number }
export interface Report extends Data {
  generatedAt: string;
  from: string;
  until: string;
  previousFrom: string;
  terms: Record<string, string>;
  markets: Partial<Record<Market, {
    recent: Counts; previous: Counts; expired: number; medianDays: number | null;
    employers: { name: string; recent: number; previous: number }[];
  }>>;
}
export class APIError extends Error {
  constructor(status: number, retryAfter: string | null);
  status: number;
  retryAfter: string | null;
}
export function jobs(options?: SearchOptions): Promise<{ jobs: Job[]; next_cursor: string | null }>;
export function searchJobs(options: SearchOptions & { country: Market; pages?: number }): AsyncGenerator<Job>;
export function getJob(id: Input, options?: Access & { derived_evidence?: boolean; include_organization?: boolean }): Promise<Job>;
export function changes(options: ChangeOptions): Promise<Batch>;
export function aiChanges(options?: Access & { country?: Market; since?: Input; limit?: number }): Promise<{ items: Data[]; next_since: string; more: boolean }>;
export function activeAts(options?: FeedPage & { time_frame?: Exclude<Window, "30d"> }): Promise<Job[]>;
export function activeAtsCount(options?: FeedFilters & { time_frame?: Exclude<Window, "30d"> | "1m" }): Promise<{ count: number }>;
export function modifiedAts(options?: FeedPage & { date_modified_gte?: string; date_modified_lt?: string }): Promise<Job[]>;
export function expiredAts(options?: Access & { country?: Many<Market> | string; time_frame?: "1h" | "1d" | "1m" | "6m" }): Promise<number[]>;
export function atsOrganizations(options: Access & { country?: Many<Market> | string; format: "csv" }): Promise<string>;
export function atsOrganizations(options?: Access & { country?: Many<Market> | string; format?: "json" }): Promise<Data[]>;
export function organizations(options?: OrganizationOptions): Promise<{ organizations: Data[]; next_cursor: string | null }>;
export function getOrganization(id: Input, options?: Access): Promise<Data>;
export function organizationByLinkedInId(companyId: Input, options?: Access): Promise<Data>;
export function stats(options?: Access & { country?: Market }): Promise<Data>;
export function weeklyReport(ending?: string, options?: RequestOptions): Promise<Report>;
export function statistics(options?: RequestOptions): Promise<Data>;
