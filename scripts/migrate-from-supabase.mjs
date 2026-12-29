#!/usr/bin/env node
/**
 * One-off migration: pull activities and calendar entries out of the old
 * Supabase project and write them as the JSON document this app now uses.
 *
 * Reads through the PostgREST API so no Supabase SDK is needed.
 *
 * Auth, pick one:
 *   - SUPABASE_EMAIL + SUPABASE_PASSWORD with the anon key: logs in as that
 *     user, so RLS returns exactly that user's rows. Preferred.
 *   - SUPABASE_SERVICE_ROLE_KEY: bypasses RLS and sees every user's rows.
 *     Combine with --user-id=<uuid> if the project has more than one user.
 *
 * Usage:
 *   SUPABASE_URL=https://xxx.supabase.co \
 *   SUPABASE_ANON_KEY=... \
 *   SUPABASE_EMAIL=me@example.com SUPABASE_PASSWORD=... \
 *   node scripts/migrate-from-supabase.mjs [--out=data/calendar.json] [--push] [--dry-run]
 *
 * Flags:
 *   --out=<path>      Where to write the JSON (default: data/calendar.json)
 *   --user-id=<uuid>  Keep only rows belonging to this user
 *   --push            Also upload the result to the GitHub data repo, using
 *                     GITHUB_DATA_TOKEN / GITHUB_DATA_REPO / GITHUB_DATA_PATH /
 *                     GITHUB_DATA_BRANCH. Refuses to overwrite a non-empty file
 *                     unless --force is given.
 *   --force           Allow --push to overwrite existing remote data
 *   --dry-run         Print a summary, write nothing
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import process from "node:process";

const args = process.argv.slice(2);

function flag(name) {
  return args.includes(`--${name}`);
}

function option(name, fallback) {
  const match = args.find((arg) => arg.startsWith(`--${name}=`));
  return match ? match.slice(name.length + 3) : fallback;
}

function required(name) {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var ${name}`);
  }
  return value.replace(/\/+$/, "");
}

const PAGE_SIZE = 1000;

async function login(baseUrl, anonKey, email, password) {
  const res = await fetch(`${baseUrl}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });

  if (!res.ok) {
    throw new Error(`Supabase login failed (${res.status}): ${await res.text()}`);
  }

  const body = await res.json();
  return body.access_token;
}

async function fetchAll(baseUrl, apiKey, accessToken, table, userId) {
  const rows = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const url = new URL(`${baseUrl}/rest/v1/${table}`);
    url.searchParams.set("select", "*");
    url.searchParams.set("order", "created_at.asc");
    url.searchParams.set("offset", String(offset));
    url.searchParams.set("limit", String(PAGE_SIZE));
    if (userId) {
      url.searchParams.set("user_id", `eq.${userId}`);
    }

    const res = await fetch(url, {
      headers: { apikey: apiKey, Authorization: `Bearer ${accessToken}` },
    });

    if (!res.ok) {
      throw new Error(`Failed to read ${table} (${res.status}): ${await res.text()}`);
    }

    const page = await res.json();
    rows.push(...page);

    if (page.length < PAGE_SIZE) {
      return rows;
    }
  }
}

function assertSingleUser(rows, label) {
  const userIds = new Set(rows.map((row) => row.user_id).filter(Boolean));
  if (userIds.size > 1) {
    throw new Error(
      `${label} contains rows for ${userIds.size} different users (${[...userIds].join(", ")}). ` +
        `Re-run with --user-id=<uuid> to pick one.`
    );
  }
}

function mapActivity(row) {
  return {
    id: row.id,
    name: row.name,
    color: row.color,
    isPreset: Boolean(row.is_preset),
    createdAt: new Date(row.created_at).toISOString(),
  };
}

function mapEntry(row) {
  return {
    id: row.id,
    // entry_date is a DATE column; keep the plain YYYY-MM-DD string.
    entryDate: String(row.entry_date).slice(0, 10),
    title: row.title,
    ...(row.note ? { note: row.note } : {}),
    ...(row.activity_id ? { activityId: row.activity_id } : {}),
    createdAt: new Date(row.created_at).toISOString(),
    updatedAt: new Date(row.updated_at ?? row.created_at).toISOString(),
  };
}

/**
 * The JSON store treats (entryDate, activityId) as unique, which the old
 * schema did not enforce. Keep the oldest row of each pair and report the rest.
 */
function dedupe(entries) {
  const seen = new Map();
  const dropped = [];

  for (const entry of [...entries].sort((a, b) => a.createdAt.localeCompare(b.createdAt))) {
    const key = `${entry.entryDate}|${entry.activityId ?? ""}`;
    if (seen.has(key)) {
      dropped.push(entry);
      continue;
    }
    seen.set(key, entry);
  }

  return { kept: [...seen.values()], dropped };
}

async function pushToGitHub(data, force) {
  const token = process.env.GITHUB_DATA_TOKEN;
  const repo = process.env.GITHUB_DATA_REPO;

  if (!token || !repo) {
    throw new Error("--push needs GITHUB_DATA_TOKEN and GITHUB_DATA_REPO");
  }

  const filePath = process.env.GITHUB_DATA_PATH || "data/calendar.json";
  const branch = process.env.GITHUB_DATA_BRANCH || "main";
  const url = `https://api.github.com/repos/${repo}/contents/${filePath}`;
  const headers = {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };

  let sha = null;
  const existing = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers });

  if (existing.ok) {
    const body = await existing.json();
    sha = body.sha;
    const current = JSON.parse(Buffer.from(body.content, "base64").toString("utf8"));
    if (!force && (current.entries?.length ?? 0) > 0) {
      throw new Error(
        `${repo}/${filePath} already holds ${current.entries.length} entries. ` +
          `Re-run with --force to overwrite it.`
      );
    }
  } else if (existing.status !== 404) {
    throw new Error(`GitHub read failed (${existing.status}): ${await existing.text()}`);
  }

  const res = await fetch(url, {
    method: "PUT",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: "chore(data): import calendar data migrated from Supabase",
      content: Buffer.from(`${JSON.stringify(data, null, 2)}\n`, "utf8").toString("base64"),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!res.ok) {
    throw new Error(`GitHub write failed (${res.status}): ${await res.text()}`);
  }

  const body = await res.json();
  console.log(`Pushed to ${repo}/${filePath} (commit ${body.commit.sha.slice(0, 7)})`);
}

async function main() {
  const baseUrl = required("SUPABASE_URL");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.SUPABASE_ANON_KEY;
  const email = process.env.SUPABASE_EMAIL;
  const password = process.env.SUPABASE_PASSWORD;

  let apiKey;
  let accessToken;

  if (email && password) {
    if (!anonKey) {
      throw new Error("SUPABASE_EMAIL/PASSWORD also needs SUPABASE_ANON_KEY");
    }
    apiKey = anonKey;
    accessToken = await login(baseUrl, anonKey, email, password);
    console.log(`Logged in as ${email}`);
  } else if (serviceKey) {
    apiKey = serviceKey;
    accessToken = serviceKey;
    console.log("Using the service role key (bypasses RLS)");
  } else {
    throw new Error("Provide SUPABASE_EMAIL + SUPABASE_PASSWORD + SUPABASE_ANON_KEY, or SUPABASE_SERVICE_ROLE_KEY");
  }

  const userId = option("user-id", null);
  const activityRows = await fetchAll(baseUrl, apiKey, accessToken, "activities", userId);
  const entryRows = await fetchAll(baseUrl, apiKey, accessToken, "calendar_entries", userId);

  assertSingleUser(activityRows, "activities");
  assertSingleUser(entryRows, "calendar_entries");

  const activities = activityRows.map(mapActivity);
  const activityIds = new Set(activities.map((activity) => activity.id));
  const { kept, dropped } = dedupe(entryRows.map(mapEntry));

  const orphaned = kept.filter((entry) => entry.activityId && !activityIds.has(entry.activityId));
  for (const entry of orphaned) {
    delete entry.activityId;
  }

  const data = { activities, entries: kept };

  console.log(`activities: ${activities.length}`);
  console.log(`entries:    ${kept.length}`);
  if (dropped.length) {
    console.log(`skipped ${dropped.length} duplicate entries (same date + activity):`);
    for (const entry of dropped) {
      console.log(`  ${entry.entryDate} ${entry.title}`);
    }
  }
  if (orphaned.length) {
    console.log(`cleared ${orphaned.length} entries pointing at a deleted activity`);
  }

  if (flag("dry-run")) {
    console.log("Dry run, nothing written.");
    return;
  }

  const out = path.resolve(option("out", "data/calendar.json"));
  await fs.mkdir(path.dirname(out), { recursive: true });
  await fs.writeFile(out, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  console.log(`Wrote ${out}`);

  if (flag("push")) {
    await pushToGitHub(data, flag("force"));
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
