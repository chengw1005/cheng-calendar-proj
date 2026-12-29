import dayjs from "dayjs";

import { ApiError } from "@/lib/errors";
import { makeId } from "@/lib/id";
import {
  MemoryStoreAdapter,
  StoreAdapter,
  StoreData,
  getStoreAdapter,
  presetActivities,
} from "@/lib/json-store";
import {
  Activity,
  CalendarEntry,
  CreateActivityInput,
  CreateEntryInput,
  UpdateActivityInput,
  UpdateEntryInput,
} from "@/types/domain";

export { presetActivities };

export interface CalendarRepository {
  listActivities(): Promise<Activity[]>;
  createActivity(input: CreateActivityInput): Promise<Activity>;
  updateActivity(id: string, input: UpdateActivityInput): Promise<Activity>;
  deleteActivity(id: string): Promise<void>;
  listEntriesByMonth(month: string): Promise<CalendarEntry[]>;
  listEntriesByDate(date: string): Promise<CalendarEntry[]>;
  createEntry(input: CreateEntryInput): Promise<CalendarEntry>;
  updateEntry(id: string, input: UpdateEntryInput): Promise<CalendarEntry>;
  deleteEntry(id: string): Promise<void>;
  countDistinctDaysByActivity(activityId: string, fromDate: string): Promise<number>;
  countEntriesByActivityInRange(activityId: string, fromDate: string, toDate: string): Promise<number>;
  getMonthlyEntryCountsByActivity(activityId: string, endingMonth: string, monthCount: number): Promise<Array<{ month: string; count: number }>>;
  getDailyEntryCounts(fromDate: string, toDate: string): Promise<Array<{ date: string; count: number }>>;
  listEntriesWithActivity(fromDate: string, toDate: string): Promise<Array<{ date: string; title: string; activityName: string; note?: string }>>;
}

/**
 * Repository backed by a single JSON document. The actual persistence target
 * (GitHub repository file, local file, memory) is supplied as an adapter.
 */
export class JsonCalendarRepository implements CalendarRepository {
  private adapter: StoreAdapter;

  constructor(adapter: StoreAdapter) {
    this.adapter = adapter;
  }

  private async mutate<T>(fn: (store: StoreData) => T): Promise<T> {
    const store = await this.adapter.load();
    const result = fn(store);
    await this.adapter.save(store);
    return result;
  }

  async listActivities(): Promise<Activity[]> {
    const { activities } = await this.adapter.load();
    return [...activities].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async createActivity(input: CreateActivityInput): Promise<Activity> {
    const activity: Activity = {
      id: makeId(),
      name: input.name,
      color: input.color,
      isPreset: input.isPreset ?? false,
      createdAt: new Date().toISOString(),
    };

    return this.mutate((store) => {
      store.activities.push(activity);
      return activity;
    });
  }

  async updateActivity(id: string, input: UpdateActivityInput): Promise<Activity> {
    return this.mutate((store) => {
      const idx = store.activities.findIndex((activity) => activity.id === id);
      if (idx < 0) {
        throw new ApiError("NOT_FOUND", "Activity not found", 404);
      }

      const updated: Activity = { ...store.activities[idx], ...input };
      store.activities[idx] = updated;

      if (input.name) {
        const now = new Date().toISOString();
        store.entries = store.entries.map((entry) =>
          entry.activityId === id ? { ...entry, title: input.name as string, updatedAt: now } : entry
        );
      }

      return updated;
    });
  }

  async deleteActivity(id: string): Promise<void> {
    await this.mutate((store) => {
      const idx = store.activities.findIndex((activity) => activity.id === id);
      if (idx < 0) {
        throw new ApiError("NOT_FOUND", "Activity not found", 404);
      }

      store.activities.splice(idx, 1);
      store.entries = store.entries.filter((entry) => entry.activityId !== id);
    });
  }

  async listEntriesByMonth(month: string): Promise<CalendarEntry[]> {
    const { entries } = await this.adapter.load();
    return entries
      .filter((entry) => entry.entryDate.startsWith(month))
      .sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.createdAt.localeCompare(b.createdAt));
  }

  async listEntriesByDate(date: string): Promise<CalendarEntry[]> {
    const { entries } = await this.adapter.load();
    return entries
      .filter((entry) => entry.entryDate === date)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async createEntry(input: CreateEntryInput): Promise<CalendarEntry> {
    return this.mutate((store) => {
      const duplicate = store.entries.find(
        (entry) => entry.entryDate === input.entryDate && entry.activityId === input.activityId
      );
      if (duplicate) {
        throw new ApiError("VALIDATION_ERROR", "Entry already exists for this activity on this day", 400);
      }

      const now = new Date().toISOString();
      const entry: CalendarEntry = {
        id: makeId(),
        entryDate: input.entryDate,
        title: input.title,
        note: input.note,
        activityId: input.activityId,
        createdAt: now,
        updatedAt: now,
      };

      store.entries.push(entry);
      return entry;
    });
  }

  async updateEntry(id: string, input: UpdateEntryInput): Promise<CalendarEntry> {
    return this.mutate((store) => {
      const idx = store.entries.findIndex((entry) => entry.id === id);
      if (idx < 0) {
        throw new ApiError("NOT_FOUND", "Entry not found", 404);
      }

      const updated: CalendarEntry = {
        ...store.entries[idx],
        ...input,
        updatedAt: new Date().toISOString(),
      };
      store.entries[idx] = updated;
      return updated;
    });
  }

  async deleteEntry(id: string): Promise<void> {
    await this.mutate((store) => {
      const idx = store.entries.findIndex((entry) => entry.id === id);
      if (idx < 0) {
        throw new ApiError("NOT_FOUND", "Entry not found", 404);
      }
      store.entries.splice(idx, 1);
    });
  }

  async countDistinctDaysByActivity(activityId: string, fromDate: string): Promise<number> {
    const { entries } = await this.adapter.load();
    const days = new Set(
      entries
        .filter((entry) => entry.activityId === activityId && entry.entryDate >= fromDate)
        .map((entry) => entry.entryDate)
    );
    return days.size;
  }

  async countEntriesByActivityInRange(activityId: string, fromDate: string, toDate: string): Promise<number> {
    const { entries } = await this.adapter.load();
    return entries.filter(
      (entry) => entry.activityId === activityId && entry.entryDate >= fromDate && entry.entryDate <= toDate
    ).length;
  }

  async getMonthlyEntryCountsByActivity(
    activityId: string,
    endingMonth: string,
    monthCount: number
  ): Promise<Array<{ month: string; count: number }>> {
    const { entries } = await this.adapter.load();
    const end = dayjs(`${endingMonth}-01`);

    return Array.from({ length: monthCount }, (_, index) => {
      const month = end.subtract(monthCount - index - 1, "month").format("YYYY-MM");
      const count = entries.filter(
        (entry) => entry.activityId === activityId && entry.entryDate.startsWith(month)
      ).length;

      return { month, count };
    });
  }

  async getDailyEntryCounts(fromDate: string, toDate: string): Promise<Array<{ date: string; count: number }>> {
    const { entries } = await this.adapter.load();
    const counts = new Map<string, number>();

    for (const entry of entries) {
      if (entry.entryDate >= fromDate && entry.entryDate <= toDate) {
        counts.set(entry.entryDate, (counts.get(entry.entryDate) ?? 0) + 1);
      }
    }

    return Array.from(counts.entries(), ([date, count]) => ({ date, count })).sort((a, b) =>
      a.date.localeCompare(b.date)
    );
  }

  async listEntriesWithActivity(
    fromDate: string,
    toDate: string
  ): Promise<Array<{ date: string; title: string; activityName: string; note?: string }>> {
    const { activities, entries } = await this.adapter.load();
    const activityNames = new Map(activities.map((activity) => [activity.id, activity.name]));

    return entries
      .filter((entry) => entry.entryDate >= fromDate && entry.entryDate <= toDate)
      .sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.createdAt.localeCompare(b.createdAt))
      .map((entry) => ({
        date: entry.entryDate,
        title: entry.title,
        activityName: activityNames.get(entry.activityId ?? "") ?? "",
        note: entry.note,
      }));
  }
}

export class InMemoryCalendarRepository extends JsonCalendarRepository {
  constructor(seed?: Partial<StoreData>) {
    super(new MemoryStoreAdapter(seed));
  }
}

export async function getCalendarRepository(): Promise<CalendarRepository> {
  return new JsonCalendarRepository(getStoreAdapter());
}
