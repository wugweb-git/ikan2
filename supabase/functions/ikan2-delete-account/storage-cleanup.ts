const PAGE_SIZE = 100;

type ListedFile = { name: string };
type StorageError = { message: string };

type ListResult = {
  data: ListedFile[] | null;
  error: StorageError | null;
};

type RemoveResult = {
  error: StorageError | null;
};

/** Drain the first page repeatedly so deleting a batch cannot shift later pages past the offset. */
export async function removeFolderObjects(
  folder: string,
  list: (options: { limit: number; offset: number }) => Promise<ListResult>,
  remove: (paths: string[]) => Promise<RemoveResult>,
): Promise<string | null> {
  while (true) {
    const { data, error } = await list({ limit: PAGE_SIZE, offset: 0 });
    if (error) return `avatars: ${error.message}`;

    const files = data ?? [];
    if (files.length === 0) return null;

    const { error: removeError } = await remove(files.map((file) => `${folder}/${file.name}`));
    if (removeError) return `avatars: ${removeError.message}`;
  }
}
