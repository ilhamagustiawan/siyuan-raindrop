import type {RaindropCollection} from "./types";

export const RaindropCollections = {
    selectedWithChildren(
        collections: readonly RaindropCollection[],
        selectedIds: readonly number[],
        includeChildren: boolean,
    ): readonly number[] {
        if (!includeChildren) {
            return selectedIds;
        }
        const selected = new Set(selectedIds);
        let changed = true;
        while (changed) {
            changed = false;
            for (const collection of collections) {
                if (collection.parentId !== null && selected.has(collection.parentId) && !selected.has(collection.id)) {
                    selected.add(collection.id);
                    changed = true;
                }
            }
        }
        return [...selected];
    },
} as const;
