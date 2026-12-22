import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  canonicalizeJson,
  computeSnapshotContentHash,
  deleteReportAsOwner,
  ensureImmutablePricingSnapshot,
  getAuthorizedReport,
  getPublicReportOnly,
  PricingSnapshotConflictError,
  UnauthorizedReportError,
  updateReportAsOwner,
  type DbErrorLike,
  type DbResult,
  type ReportsDbClient,
} from "@/lib/db/reports-repo";
import { MODEL_CATALOG } from "@/lib/pricing/catalog";
import {
  handleCreateReport,
  handleDeleteReport,
  handleGetReport,
  handleUpdateReport,
} from "@/lib/reports/handlers";
import {
  generateManageToken,
  hashManageToken,
} from "@/lib/security/manage-token";
import { SlidingWindowRateLimiter } from "@/lib/security/rate-limit";

const TRUSTED_SITE = "https://tokenpilot.example";

const VALID_WORKLOAD = {
  id: "w-1",
  workloadName: "Customer Support Bot",
  provider: "anthropic" as const,
  model: "anthropic/claude-sonnet-5.5",
  monthlyRequests: 50_000,
  avgInputTokensPerRequest: 1500,
  avgOutputTokensPerRequest: 500,
  maxInputTokensPerRequest: 8000,
  taskCategory: "chat" as const,
  qualityRequirement: "good enough is fine" as const,
  repeatedPrefixPercentage: 50,
  batchEligiblePercentage: 0,
  latencySensitive: true,
  privateNotes: "SECRET-INTERNAL-NOTE-XYZ",
};

interface MockStore {
  pricing_snapshots: Record<string, unknown>[];
  reports: Record<string, unknown>[];
  workloads: Record<string, unknown>[];
  failNextTable?: "pricing_snapshots" | "reports" | "workloads" | null;
  forceRaceDuplicateOnSnapshot?: boolean;
}

function createMockDb(initial?: Partial<MockStore>) {
  const store: MockStore = {
    pricing_snapshots: initial?.pricing_snapshots ?? [],
    reports: initial?.reports ?? [],
    workloads: initial?.workloads ?? [],
    failNextTable: initial?.failNextTable ?? null,
    forceRaceDuplicateOnSnapshot: initial?.forceRaceDuplicateOnSnapshot ?? false,
  };

  function maybeFail(table: string): DbErrorLike | null {
    if (store.failNextTable === table) {
      return { code: "08006", message: "connection failure: password=secret" };
    }
    return null;
  }

  function filterRows(
    rows: Record<string, unknown>[],
    filters: Array<{ col: string; val: unknown }>,
  ) {
    return rows.filter((row) => filters.every((f) => row[f.col] === f.val));
  }

  function projectRow(row: Record<string, unknown>, columns: string) {
    if (columns === "*") return { ...row };
    const cols = columns.split(",").map((c) => c.trim());
    const out: Record<string, unknown> = {};
    for (const c of cols) out[c] = row[c];
    return out;
  }

  const client: ReportsDbClient = {
    async rpc(fn, args) {
      if (fn !== "create_report_with_workloads") {
        return { data: null, error: { message: "unknown rpc" } };
      }
      // Simulate real Postgres transaction: stage report & workloads, roll back BOTH on any failure.
      if (store.failNextTable === "reports" || store.failNextTable === "workloads") {
        return {
          data: null,
          error: { code: "08006", message: "connection failure: password=secret" },
        };
      }
      if (!Array.isArray(args.p_workloads) || args.p_workloads.length < 1 || args.p_workloads.length > 25) {
        return { data: null, error: { code: "22023", message: "invalid workload count" } };
      }
      const now = new Date().toISOString();
      const reportId = randomUUID();
      const stagedReport: Record<string, unknown> = {
        id: reportId,
        created_at: now,
        updated_at: now,
        ...args.p_report,
      };
      const stagedWorkloads = args.p_workloads.map((w) => ({
        id: randomUUID(),
        report_id: reportId,
        created_at: now,
        ...w,
      }));
      store.reports.push(stagedReport);
      store.workloads.push(...stagedWorkloads);
      return {
        data: {
          public_id: stagedReport.public_id,
          title: stagedReport.title,
          currency: stagedReport.currency,
          baseline_monthly_cost: stagedReport.baseline_monthly_cost,
          optimized_monthly_cost: stagedReport.optimized_monthly_cost,
          monthly_savings: stagedReport.monthly_savings,
          annual_savings: stagedReport.annual_savings,
          savings_percentage: stagedReport.savings_percentage,
          committed_discount_pct: stagedReport.committed_discount_pct,
          committed_scenario_monthly_cost: stagedReport.committed_scenario_monthly_cost,
          committed_scenario_savings: stagedReport.committed_scenario_savings,
          savings_tier: stagedReport.savings_tier,
          summary_breakdown: stagedReport.summary_breakdown,
          pricing_version: stagedReport.pricing_version,
          is_public: stagedReport.is_public,
          has_unverified_models: stagedReport.has_unverified_models,
          created_at: stagedReport.created_at,
          updated_at: stagedReport.updated_at,
        },
        error: null,
      };
    },
    from(table) {
      return {
        select(columns) {
          const filters: Array<{ col: string; val: unknown }> = [];
          const builder = {
            eq(column: string, value: unknown) {
              filters.push({ col: column, val: value });
              return builder;
            },
            async order(column: string, options?: { ascending?: boolean }) {
              const err = maybeFail(table);
              if (err) return { data: null, error: err };
              const asc = options?.ascending !== false;
              const matched = filterRows(store[table], filters).sort((a, b) => {
                const av = Number(a[column] ?? 0);
                const bv = Number(b[column] ?? 0);
                return asc ? av - bv : bv - av;
              });
              return {
                data: matched.map((r) => projectRow(r, columns)),
                error: null,
              };
            },
            async maybeSingle() {
              const err = maybeFail(table);
              if (err) return { data: null, error: err };
              const matched = filterRows(store[table], filters);
              const first = matched[0];
              return {
                data: first ? projectRow(first, columns) : null,
                error: null,
              };
            },
          };
          return builder;
        },
        insert(values) {
          const rows = Array.isArray(values) ? values : [values];
          const inserted: Record<string, unknown>[] = [];
          const performInsert = (): DbResult<Record<string, unknown>[]> => {
            const err = maybeFail(table);
            if (err) return { data: null, error: err };
            if (table === "pricing_snapshots" && store.forceRaceDuplicateOnSnapshot) {
              store.forceRaceDuplicateOnSnapshot = false;
              return { data: null, error: { code: "23505", message: "duplicate key" } };
            }
            for (const row of rows) {
              const now = new Date().toISOString();
              const next: Record<string, unknown> = {
                id: randomUUID(),
                created_at: now,
                updated_at: now,
                ...row,
              };
              if (
                table === "pricing_snapshots" &&
                store.pricing_snapshots.some(
                  (s) => s.pricing_version === next.pricing_version,
                )
              ) {
                return { data: null, error: { code: "23505", message: "duplicate key" } };
              }
              store[table].push(next);
              inserted.push(next);
            }
            return { data: inserted, error: null };
          };

          const resultPromise = Promise.resolve().then(() => {
            const res = performInsert();
            return { data: res.data, error: res.error };
          });

          return {
            select(columns: string) {
              return {
                async single() {
                  const res = await resultPromise;
                  if (res.error || !res.data || !res.data[0]) {
                    return { data: null, error: res.error ?? { message: "insert failed" } };
                  }
                  return { data: projectRow(res.data[0], columns), error: null };
                },
              };
            },
            then: resultPromise.then.bind(resultPromise),
          };
        },
        update(values) {
          const filters: Array<{ col: string; val: unknown }> = [];
          const builder = {
            eq(column: string, value: unknown) {
              filters.push({ col: column, val: value });
              return builder;
            },
            select(columns: string) {
              return {
                async maybeSingle() {
                  const err = maybeFail(table);
                  if (err) return { data: null, error: err };
                  const matched = filterRows(store[table], filters);
                  if (!matched[0]) return { data: null, error: null };
                  Object.assign(matched[0], values, {
                    updated_at: new Date().toISOString(),
                  });
                  return { data: projectRow(matched[0], columns), error: null };
                },
              };
            },
          };
          return builder;
        },
        delete() {
          const filters: Array<{ col: string; val: unknown }> = [];
          const builder = {
            eq(column: string, value: unknown) {
              filters.push({ col: column, val: value });
              return builder;
            },
            select(columns: string) {
              return {
                async maybeSingle() {
                  const err = maybeFail(table);
                  if (err) return { data: null, error: err };
                  const idx = store[table].findIndex((row) =>
                    filters.every((f) => row[f.col] === f.val),
                  );
                  if (idx === -1) return { data: null, error: null };
                  const [removed] = store[table].splice(idx, 1);
                  if (!removed) return { data: null, error: null };
                  if (table === "reports") {
                    store.workloads = store.workloads.filter(
                      (w) => w.report_id !== removed.id,
                    );
                  }
                  return { data: projectRow(removed, columns), error: null };
                },
              };
            },
          };
          return builder;
        },
      };
    },
  };

  return { client, store };
}

function makeDeps(dbClient: ReportsDbClient | null) {
  return {
    dbClient,
    trustedSiteUrl: TRUSTED_SITE,
    createLimiter: new SlidingWindowRateLimiter(100, 60_000),
    readLimiter: new SlidingWindowRateLimiter(100, 60_000),
    mutateLimiter: new SlidingWindowRateLimiter(100, 60_000),
    secureCookies: true,
  };
}

function extractCookieValue(setCookie: string | null, publicId: string): string {
  expect(setCookie).toBeTruthy();
  const match = setCookie!.match(new RegExp(`tp_mgr_${publicId}=([^;]+)`));
  const value = match?.[1];
  expect(value).toBeTruthy();
  return value!;
}

describe("Reports API & repository authorization (Phase 8)", () => {
  it("creates private report by default, recomputes totals server-side, sets HttpOnly cookie, and hides credentials", async () => {
    const { client, store } = createMockDb();
    const deps = makeDeps(client);

    const req = new Request(`${TRUSTED_SITE}/api/reports`, {
      method: "POST",
      headers: {
        origin: TRUSTED_SITE,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        title: "Production Audit",
        workloads: [VALID_WORKLOAD],
        // Attempted client tampering — must be ignored!
        baselineMonthlyCostUsd: "0.01",
        ownerId: "forged-owner-id",
      }),
    });

    const res = await handleCreateReport(req, deps);
    expect(res.status).toBe(201);

    const bodyText = await res.text();
    const json = JSON.parse(bodyText);
    const publicId = json.report.publicId as string;

    // Private by default
    expect(json.report.isPublic).toBe(false);
    expect(json.report.canManage).toBe(true);
    // Server recomputed real Anthropic Sonnet cost (75M input × $2 + 25M output × $10 = $400)
    expect(Number(json.report.baselineMonthlyCostUsd)).toBe(400);

    // Cookie security attributes
    const setCookie = res.headers.get("set-cookie");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain(`Path=/api/reports/${publicId}`);
    expect(setCookie).toContain("Secure");

    const rawToken = extractCookieValue(setCookie, publicId);
    // Plaintext token and DB hash must NEVER appear in JSON body
    expect(bodyText).not.toContain(rawToken);
    expect(bodyText).not.toContain("manage_token_hash");
    expect(bodyText).not.toContain("manageToken");
    expect(json.report.id).toBeUndefined();

    // DB stores ONLY SHA-256 hash
    const savedRow = store.reports[0]!;
    expect(savedRow.manage_token_hash).toBe(hashManageToken(rawToken));
    expect(savedRow.manage_token_hash).not.toBe(rawToken);
  });

  it("enforces immutable and idempotent pricing snapshots (409 on version drift)", async () => {
    const { client } = createMockDb();

    const firstModel = MODEL_CATALOG[0]!;
    const baseSnapshot = {
      pricingVersion: "2026-12-21-test",
      currency: "USD" as const,
      snapshotData: [firstModel],
      verifiedAt: "2026-12-21",
      status: "verified" as const,
    };

    const h1 = await ensureImmutablePricingSnapshot(client, baseSnapshot);
    const h2 = await ensureImmutablePricingSnapshot(client, baseSnapshot);
    expect(h1).toBe(h2);

    const drifted = {
      ...baseSnapshot,
      snapshotData: [{ ...firstModel, inputPricePer1M: "99.00" }],
    };
    await expect(
      ensureImmutablePricingSnapshot(client, drifted),
    ).rejects.toBeInstanceOf(PricingSnapshotConflictError);

    // Canonical JSON key-order determinism
    expect(canonicalizeJson({ b: 1, a: { d: 2, c: 3 } })).toBe(
      canonicalizeJson({ a: { c: 3, d: 2 }, b: 1 }),
    );
    expect(computeSnapshotContentHash(baseSnapshot)).toMatch(/^[a-f0-9]{64}$/);
  });

  it("handles concurrent 23505 pricing snapshot races safely (identical OK, drifted 409)", async () => {
    const firstModel = MODEL_CATALOG[0]!;
    const snapshot = {
      pricingVersion: "2026-12-22-race",
      currency: "USD" as const,
      snapshotData: [firstModel],
      verifiedAt: "2026-12-22",
      status: "verified" as const,
    };

    // Case 1: Concurrent writer inserted IDENTICAL snapshot first → idempotent OK
    const dbSame = createMockDb({
      pricing_snapshots: [
        {
          pricing_version: snapshot.pricingVersion,
          currency: snapshot.currency,
          snapshot_data: snapshot.snapshotData,
          verified_at: snapshot.verifiedAt,
          status: snapshot.status,
          content_hash: computeSnapshotContentHash(snapshot),
        },
      ],
      forceRaceDuplicateOnSnapshot: true,
    });
    const hash = await ensureImmutablePricingSnapshot(dbSame.client, snapshot);
    expect(hash).toBe(computeSnapshotContentHash(snapshot));

    // Case 2: Concurrent writer inserted DRIFTED snapshot first → conflict error
    const driftedModel = { ...firstModel, outputPricePer1M: "123.45" };
    const dbDrift = createMockDb({
      forceRaceDuplicateOnSnapshot: true,
    });
    // Force lookup to miss initially, then insert hits 23505, and recheck sees drifted row
    let lookupCalls = 0;
    const origFrom = dbDrift.client.from.bind(dbDrift.client);
    dbDrift.client.from = (table) => {
      const ops = origFrom(table);
      if (table !== "pricing_snapshots") return ops;
      const origSelect = ops.select.bind(ops);
      return {
        ...ops,
        select(columns: string) {
          const builder = origSelect(columns);
          builder.maybeSingle = async () => {
            lookupCalls += 1;
            if (lookupCalls === 1) return { data: null, error: null };
            return {
              data: {
                pricing_version: snapshot.pricingVersion,
                currency: snapshot.currency,
                snapshot_data: [driftedModel],
                verified_at: snapshot.verifiedAt,
                status: snapshot.status,
                content_hash: computeSnapshotContentHash({
                  ...snapshot,
                  snapshotData: [driftedModel],
                }),
              },
              error: null,
            };
          };
          return builder;
        },
      };
    };
    await expect(
      ensureImmutablePricingSnapshot(dbDrift.client, snapshot),
    ).rejects.toBeInstanceOf(PricingSnapshotConflictError);
  });

  it("enforces private/public access rules, cross-owner denial, and strict public field allowlisting", async () => {
    const { client, store } = createMockDb();
    const deps = makeDeps(client);

    // Create private report
    const createRes = await handleCreateReport(
      new Request(`${TRUSTED_SITE}/api/reports`, {
        method: "POST",
        headers: { origin: TRUSTED_SITE, "content-type": "application/json" },
        body: JSON.stringify({
          title: "Sensitive Audit",
          workloads: [VALID_WORKLOAD],
        }),
      }),
      deps,
    );
    const created = await createRes.json();
    const publicId = created.report.publicId as string;
    const ownerToken = extractCookieValue(createRes.headers.get("set-cookie"), publicId);
    const attackerToken = generateManageToken();

    // Inject poisoned PII columns into mock row to prove allowlist projection strips them
    const storedRow = store.reports[0]!;
    storedRow.email = "founder@secret.co";
    storedRow.company = "Secret Corp";
    storedRow.role = "CTO";

    // Unauthenticated GET on private report → 404
    const unauthPrivate = await handleGetReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`),
      publicId,
      deps,
    );
    expect(unauthPrivate.status).toBe(404);

    // Cross-owner cookie GET on private report → 404
    const crossPrivate = await handleGetReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
        headers: { cookie: `tp_mgr_${publicId}=${attackerToken}` },
      }),
      publicId,
      deps,
    );
    expect(crossPrivate.status).toBe(404);

    // Repo-level private enforcement (bypassing HTTP handler)
    expect(await getAuthorizedReport(client, publicId, attackerToken)).toBeNull();
    expect(await getPublicReportOnly(client, publicId)).toBeNull();

    // Owner GET on private report → 200 with privateNotes
    const ownerRes = await handleGetReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
        headers: { cookie: `tp_mgr_${publicId}=${ownerToken}` },
      }),
      publicId,
      deps,
    );
    expect(ownerRes.status).toBe(200);
    const ownerBody = await ownerRes.json();
    expect(ownerBody.report.canManage).toBe(true);
    expect(ownerBody.report.workloads[0].privateNotes).toBe("SECRET-INTERNAL-NOTE-XYZ");

    // Unauthorized PATCH → 401
    const badPatch = await handleUpdateReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
        method: "PATCH",
        headers: {
          origin: TRUSTED_SITE,
          "content-type": "application/json",
          cookie: `tp_mgr_${publicId}=${attackerToken}`,
        },
        body: JSON.stringify({ isPublic: true }),
      }),
      publicId,
      deps,
    );
    expect(badPatch.status).toBe(401);

    // Forged CSRF origin even with valid owner cookie → 403
    const csrfPatch = await handleUpdateReport(
      new Request("https://evil.example/api/reports/" + publicId, {
        method: "PATCH",
        headers: {
          host: "evil.example",
          origin: "https://evil.example",
          "content-type": "application/json",
          cookie: `tp_mgr_${publicId}=${ownerToken}`,
        },
        body: JSON.stringify({ isPublic: true }),
      }),
      publicId,
      deps,
    );
    expect(csrfPatch.status).toBe(403);

    // Valid owner PATCH enables public sharing
    const publishRes = await handleUpdateReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
        method: "PATCH",
        headers: {
          origin: TRUSTED_SITE,
          "content-type": "application/json",
          cookie: `tp_mgr_${publicId}=${ownerToken}`,
        },
        body: JSON.stringify({ isPublic: true }),
      }),
      publicId,
      deps,
    );
    expect(publishRes.status).toBe(200);

    // Unauthenticated GET on public report → 200 strictly sanitized DTO
    const publicRes = await handleGetReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`),
      publicId,
      deps,
    );
    expect(publicRes.status).toBe(200);
    const publicText = await publicRes.text();
    const publicJson = JSON.parse(publicText);
    expect(publicJson.report.canManage).toBe(false);
    expect(publicText).not.toContain("SECRET-INTERNAL-NOTE-XYZ");
    expect(publicText).not.toContain("founder@secret.co");
    expect(publicText).not.toContain("Secret Corp");
    expect(publicText).not.toContain("manage_token_hash");
    expect(publicText).not.toContain(ownerToken);
    expect(publicJson.report.id).toBeUndefined();
    expect(publicJson.report.email).toBeUndefined();
    expect(publicJson.report.company).toBeUndefined();
    expect(publicJson.report.role).toBeUndefined();
    expect(publicJson.report.workloads[0].privateNotes).toBeUndefined();

    // Public + Valid Owner Cookie → 200 full owner response (completes 6-cell access matrix)
    const publicOwnerRes = await handleGetReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
        headers: { cookie: `tp_mgr_${publicId}=${ownerToken}` },
      }),
      publicId,
      deps,
    );
    expect(publicOwnerRes.status).toBe(200);
    const publicOwnerJson = await publicOwnerRes.json();
    expect(publicOwnerJson.report.canManage).toBe(true);
    expect(publicOwnerJson.report.isPublic).toBe(true);
    expect(publicOwnerJson.report.workloads[0].privateNotes).toBe(
      "SECRET-INTERNAL-NOTE-XYZ",
    );

    // Cross-owner direct repo update/delete denied
    await expect(
      updateReportAsOwner(client, publicId, attackerToken, { title: "Hijacked" }),
    ).rejects.toBeInstanceOf(UnauthorizedReportError);
    await expect(
      deleteReportAsOwner(client, publicId, attackerToken),
    ).rejects.toBeInstanceOf(UnauthorizedReportError);
  });

  it("enforces DELETE ownership, clears cookie, and returns 404 afterwards", async () => {
    const { client } = createMockDb();
    const deps = makeDeps(client);

    const createRes = await handleCreateReport(
      new Request(`${TRUSTED_SITE}/api/reports`, {
        method: "POST",
        headers: { origin: TRUSTED_SITE, "content-type": "application/json" },
        body: JSON.stringify({ title: "To Delete", workloads: [VALID_WORKLOAD] }),
      }),
      deps,
    );
    const publicId = (await createRes.json()).report.publicId as string;
    const ownerToken = extractCookieValue(createRes.headers.get("set-cookie"), publicId);

    // No cookie → 401
    expect(
      (
        await handleDeleteReport(
          new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
            method: "DELETE",
            headers: { origin: TRUSTED_SITE },
          }),
          publicId,
          deps,
        )
      ).status,
    ).toBe(401);

    // Valid owner cookie → 200 and cookie cleared
    const delRes = await handleDeleteReport(
      new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
        method: "DELETE",
        headers: {
          origin: TRUSTED_SITE,
          cookie: `tp_mgr_${publicId}=${ownerToken}`,
        },
      }),
      publicId,
      deps,
    );
    expect(delRes.status).toBe(200);
    expect(delRes.headers.get("set-cookie")).toContain("Max-Age=0");

    // Subsequent GET → 404
    expect(
      (
        await handleGetReport(
          new Request(`${TRUSTED_SITE}/api/reports/${publicId}`, {
            headers: { cookie: `tp_mgr_${publicId}=${ownerToken}` },
          }),
          publicId,
          deps,
        )
      ).status,
    ).toBe(404);
  });

  it("handles invalid IDs, database unavailability, safe error messages, rollback, and recovery", async () => {
    const { client, store } = createMockDb();

    // Invalid publicId format
    expect(
      (
        await handleGetReport(
          new Request(`${TRUSTED_SITE}/api/reports/bad`),
          "bad",
          makeDeps(client),
        )
      ).status,
    ).toBe(400);

    // Unconfigured DB → 503
    expect(
      (
        await handleCreateReport(
          new Request(`${TRUSTED_SITE}/api/reports`, {
            method: "POST",
            headers: { origin: TRUSTED_SITE, "content-type": "application/json" },
            body: JSON.stringify({ title: "No DB", workloads: [VALID_WORKLOAD] }),
          }),
          makeDeps(null),
        )
      ).status,
    ).toBe(503);

    // Atomic RPC failure rolls back BOTH report and workloads (0 orphans, no secrets leaked)
    store.failNextTable = "workloads";
    const failRes = await handleCreateReport(
      new Request(`${TRUSTED_SITE}/api/reports`, {
        method: "POST",
        headers: { origin: TRUSTED_SITE, "content-type": "application/json" },
        body: JSON.stringify({ title: "Fail Mid-Write", workloads: [VALID_WORKLOAD] }),
      }),
      makeDeps(client),
    );
    expect(failRes.status).toBe(503);
    const failText = await failRes.text();
    expect(failText).not.toContain("password=secret");
    expect(store.reports).toHaveLength(0);
    expect(store.workloads).toHaveLength(0);

    // Recovery after DB comes back
    store.failNextTable = null;
    const okRes = await handleCreateReport(
      new Request(`${TRUSTED_SITE}/api/reports`, {
        method: "POST",
        headers: { origin: TRUSTED_SITE, "content-type": "application/json" },
        body: JSON.stringify({ title: "Recovered", workloads: [VALID_WORKLOAD] }),
      }),
      makeDeps(client),
    );
    expect(okRes.status).toBe(201);
    const createdId = (await okRes.json()).report.publicId as string;

    // GET rate limiting prevents unbounded scraping / egress drain
    const tightReadDeps = {
      ...makeDeps(client),
      readLimiter: new SlidingWindowRateLimiter(1, 60_000),
    };
    expect(
      (
        await handleGetReport(
          new Request(`${TRUSTED_SITE}/api/reports/${createdId}`, {
            headers: { "x-forwarded-for": "203.0.113.10" },
          }),
          createdId,
          tightReadDeps,
        )
      ).status,
    ).toBe(404);
    expect(
      (
        await handleGetReport(
          new Request(`${TRUSTED_SITE}/api/reports/${createdId}`, {
            headers: { "x-forwarded-for": "203.0.113.10" },
          }),
          createdId,
          tightReadDeps,
        )
      ).status,
    ).toBe(429);
  });
});
