import { promises as fs } from "node:fs";
import path from "node:path";

import { makeId } from "@/lib/id";
import { Activity, CalendarEntry } from "@/types/domain";

export type StoreData = {
  activities: Activity[];
  entries: CalendarEntry[];
};

export interface StoreAdapter {
  load(): Promise<StoreData>;
  save(data: StoreData): Promise<void>;
}

export const presetActivities: Omit<Activity, "id" | "createdAt">[] = [
  { name: "俯卧撑", color: "#22c55e", isPreset: true },
  { name: "引体向上", color: "#3b82f6", isPreset: true },
  { name: "深蹲", color: "#f59e0b", isPreset: true },
  { name: "爬行", color: "#ef4444", isPreset: true },
];

export function createInitialStore(): StoreData {
  const now = new Date().toISOString();
  return {
    activities: presetActivities.map((activity) => ({
      ...activity,
      id: makeId(),
      createdAt: now,
    })),
    entries: [],
  };
}

function normalize(data: Partial<StoreData> | null | undefined): StoreData {
  return {
    activities: data?.activities ?? [],
    entries: data?.entries ?? [],
  };
}

export class MemoryStoreAdapter implements StoreAdapter {
  private data: StoreData;

  constructor(seed?: Partial<StoreData>) {
    const initial = createInitialStore();
    this.data = {
      activities: seed?.activities ?? initial.activities,
      entries: seed?.entries ?? initial.entries,
    };
  }

  async load(): Promise<StoreData> {
    return this.data;
  }

  async save(data: StoreData): Promise<void> {
    this.data = data;
  }
}

export class LocalFileStoreAdapter implements StoreAdapter {
  private filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
  }

  async load(): Promise<StoreData> {
    try {
      const raw = await fs.readFile(this.filePath, "utf8");
      return normalize(JSON.parse(raw) as Partial<StoreData>);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
        throw error;
      }
      const initial = createInitialStore();
      await this.save(initial);
      return initial;
    }
  }

  async save(data: StoreData): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });
    await fs.writeFile(this.filePath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
  }
}

export type GitHubStoreConfig = {
  token: string;
  repo: string;
  filePath: string;
  branch: string;
};

type CachedFile = {
  sha: string | null;
  data: StoreData;
  fetchedAt: number;
};

const READ_CACHE_MS = 5000;

/**
 * Stores the whole dataset as a single JSON file inside a GitHub repository,
 * read and written through the Contents API. Suited to very low write volume:
 * every save is one commit.
 */
export class GitHubStoreAdapter implements StoreAdapter {
  private config: GitHubStoreConfig;
  private cache: CachedFile | null = null;

  constructor(config: GitHubStoreConfig) {
    this.config = config;
  }

  private get contentsUrl(): string {
    return `https://api.github.com/repos/${this.config.repo}/contents/${this.config.filePath}`;
  }

  private headers(): HeadersInit {
    return {
      Authorization: `Bearer ${this.config.token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
    };
  }

  private async fetchFile(): Promise<CachedFile> {
    const url = `${this.contentsUrl}?ref=${encodeURIComponent(this.config.branch)}`;
    const res = await fetch(url, { headers: this.headers(), cache: "no-store" });

    if (res.status === 404) {
      return { sha: null, data: createInitialStore(), fetchedAt: Date.now() };
    }

    if (!res.ok) {
      throw new Error(`GitHub read failed (${res.status}): ${await res.text()}`);
    }

    const body = (await res.json()) as { content: string; encoding: string; sha: string };
    const raw = Buffer.from(body.content, "base64").toString("utf8");
    return {
      sha: body.sha,
      data: normalize(raw.trim() ? (JSON.parse(raw) as Partial<StoreData>) : null),
      fetchedAt: Date.now(),
    };
  }

  async load(): Promise<StoreData> {
    if (this.cache && Date.now() - this.cache.fetchedAt < READ_CACHE_MS) {
      return this.cache.data;
    }
    this.cache = await this.fetchFile();
    return this.cache.data;
  }

  async save(data: StoreData): Promise<void> {
    const sha = this.cache?.sha ?? (await this.fetchFile()).sha;
    const written = await this.put(data, sha);

    if (written === "conflict") {
      // Someone else committed in between: re-read for the latest sha and retry once.
      const latest = await this.fetchFile();
      const retried = await this.put(data, latest.sha);
      if (retried === "conflict") {
        throw new Error("GitHub write failed: conflicting commit, please retry");
      }
      return;
    }
  }

  private async put(data: StoreData, sha: string | null): Promise<"ok" | "conflict"> {
    const res = await fetch(this.contentsUrl, {
      method: "PUT",
      headers: { ...this.headers(), "Content-Type": "application/json" },
      cache: "no-store",
      body: JSON.stringify({
        message: `chore(data): update calendar data ${new Date().toISOString()}`,
        content: Buffer.from(`${JSON.stringify(data, null, 2)}\n`, "utf8").toString("base64"),
        branch: this.config.branch,
        ...(sha ? { sha } : {}),
      }),
    });

    if (res.status === 409 || res.status === 422) {
      return "conflict";
    }

    if (!res.ok) {
      throw new Error(`GitHub write failed (${res.status}): ${await res.text()}`);
    }

    const body = (await res.json()) as { content: { sha: string } };
    this.cache = { sha: body.content.sha, data, fetchedAt: Date.now() };
    return "ok";
  }
}

export function gitHubStoreConfig(): GitHubStoreConfig | null {
  const token = process.env.GITHUB_DATA_TOKEN;
  const repo = process.env.GITHUB_DATA_REPO;

  if (!token || !repo) {
    return null;
  }

  return {
    token,
    repo,
    filePath: process.env.GITHUB_DATA_PATH || "data/calendar.json",
    branch: process.env.GITHUB_DATA_BRANCH || "main",
  };
}

export function localDataFilePath(): string {
  return process.env.LOCAL_DATA_FILE || path.join(process.cwd(), "data", "calendar.json");
}

const globalForStore = globalThis as typeof globalThis & {
  calendarStoreAdapter?: StoreAdapter;
};

export function getStoreAdapter(): StoreAdapter {
  if (!globalForStore.calendarStoreAdapter) {
    const github = gitHubStoreConfig();
    globalForStore.calendarStoreAdapter = github
      ? new GitHubStoreAdapter(github)
      : new LocalFileStoreAdapter(localDataFilePath());
  }
  return globalForStore.calendarStoreAdapter;
}

export function storeBackendName(): "github" | "local-file" {
  return gitHubStoreConfig() ? "github" : "local-file";
}
