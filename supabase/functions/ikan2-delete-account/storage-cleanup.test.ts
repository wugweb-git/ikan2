import { describe, expect, it, vi } from "vitest";
import { removeFolderObjects } from "./storage-cleanup";

describe("removeFolderObjects", () => {
  it("removes every file when the folder spans multiple 100-file batches", async () => {
    const userId = "user-123";
    const files = Array.from({ length: 205 }, (_, index) => ({ name: `avatar-${index}.jpg` }));
    const remaining = [...files];
    const removed: string[] = [];

    const list = vi.fn(async ({ limit, offset }: { limit: number; offset: number }) => ({
      data: remaining.slice(offset, offset + limit),
      error: null,
    }));
    const remove = vi.fn(async (paths: string[]) => {
      removed.push(...paths);
      const removedNames = new Set(paths.map((path) => path.slice(`${userId}/`.length)));
      const survivors = remaining.filter((file) => !removedNames.has(file.name));
      remaining.splice(0, remaining.length, ...survivors);
      return { error: null };
    });

    const error = await removeFolderObjects(userId, list, remove);

    expect(error).toBeNull();
    expect(list).toHaveBeenCalledTimes(4);
    expect(list.mock.calls.map(([options]) => options)).toEqual(
      Array.from({ length: 4 }, () => ({ limit: 100, offset: 0 })),
    );
    expect(remove).toHaveBeenCalledTimes(3);
    expect(removed).toEqual(files.map((file) => `${userId}/${file.name}`));
    expect(remaining).toEqual([]);
  });
});
