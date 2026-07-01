export type RaindropError =
    | {readonly type: "settings"; readonly message: string;}
    | {readonly type: "auth"; readonly message: string; readonly status?: number;}
    | {readonly type: "network"; readonly message: string;}
    | {readonly type: "rate-limit"; readonly message: string; readonly retryAfterMs: number;}
    | {readonly type: "api"; readonly message: string; readonly status: number;}
    | {readonly type: "kernel"; readonly message: string;}
    | {readonly type: "template"; readonly message: string;}
    | {readonly type: "asset"; readonly message: string;};

export type RaindropHighlight = {
    readonly id: string;
    readonly text: string;
    readonly note: string;
    readonly created: string;
};

export type RaindropBookmarkType = "article" | "link" | "image" | "video" | "audio" | "document" | "book";

export type RaindropFile = {
    readonly name: string;
    readonly size: number;
    readonly type: string;
};

export type RaindropCache = {
    readonly status: string;
    readonly size: number;
    readonly created: string;
};

export type RaindropBookmark = {
    readonly id: number;
    readonly title: string;
    readonly url: string;
    readonly excerpt: string;
    readonly note: string;
    readonly type: RaindropBookmarkType;
    readonly tags: readonly string[];
    readonly collectionId: number;
    readonly collectionTitle: string;
    readonly coverUrl: string;
    readonly mediaUrls: readonly string[];
    readonly file: RaindropFile | null;
    readonly cache: RaindropCache | null;
    readonly created: string;
    readonly updated: string;
    readonly highlights: readonly RaindropHighlight[];
};

export type RaindropCollection = {
    readonly id: number;
    readonly title: string;
    readonly parentId: number | null;
    readonly path: string;
};

export type SyncSummary = {
    readonly fetched: number;
    readonly created: number;
    readonly updated: number;
    readonly skipped: number;
    readonly warnings: readonly string[];
};

export type ImportMode = "skip-existing" | "update-existing";

type JsonObject = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is JsonObject => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const asString = (value: unknown): string => {
    return typeof value === "string" ? value : "";
};

const asNumber = (value: unknown): number => {
    return typeof value === "number" && Number.isFinite(value) ? value : 0;
};

const asStringArray = (value: unknown): readonly string[] => {
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
};

const parseMediaUrls = (value: unknown): readonly string[] => {
    if (!Array.isArray(value)) {
        return [];
    }
    return value.map((item) => {
        if (!isObject(item)) {
            return "";
        }
        return asString(item.link);
    }).filter((item) => item !== "");
};

const parseType = (value: unknown): RaindropBookmarkType => {
    switch (value) {
        case "article":
        case "image":
        case "video":
        case "audio":
        case "document":
        case "book":
            return value;
        default:
            return "link";
    }
};

const parseHighlight = (value: unknown): RaindropHighlight | null => {
    if (!isObject(value)) {
        return null;
    }
    const id = asString(value._id) || asString(value.id);
    const text = asString(value.text);
    if (id === "" || text === "") {
        return null;
    }
    return {
        id,
        text,
        note: asString(value.note),
        created: asString(value.created),
    };
};

const parseFile = (value: unknown): RaindropFile | null => {
    if (!isObject(value)) {
        return null;
    }
    const name = asString(value.name);
    const size = asNumber(value.size);
    const type = asString(value.type);
    return name === "" && size === 0 && type === "" ? null : {name, size, type};
};

const parseCache = (value: unknown): RaindropCache | null => {
    if (!isObject(value)) {
        return null;
    }
    const status = asString(value.status);
    const size = asNumber(value.size);
    const created = asString(value.created);
    return status === "" && size === 0 && created === "" ? null : {status, size, created};
};

export const RaindropBookmark = {
    fromApi(value: unknown): RaindropBookmark | null {
        if (!isObject(value)) {
            return null;
        }

        const collection = isObject(value.collection) ? value.collection : {};
        const id = asNumber(value._id);
        const title = asString(value.title);
        const url = asString(value.link);
        if (id === 0 || title === "" || url === "") {
            return null;
        }

        const rawHighlights = Array.isArray(value.highlights) ? value.highlights : [];
        return {
            id,
            title,
            url,
            excerpt: asString(value.excerpt),
            note: asString(value.note),
            type: parseType(value.type),
            tags: asStringArray(value.tags),
            collectionId: asNumber(collection.$id),
            collectionTitle: asString(collection.title),
            coverUrl: asString(value.cover),
            mediaUrls: parseMediaUrls(value.media),
            file: parseFile(value.file),
            cache: parseCache(value.cache),
            created: asString(value.created),
            updated: asString(value.lastUpdate) || asString(value.updated),
            highlights: rawHighlights.map(parseHighlight).filter((item): item is RaindropHighlight => item !== null),
        };
    },
} as const;

export const RaindropCollection = {
    fromApi(value: unknown, parentId: number | null): RaindropCollection | null {
        if (!isObject(value)) {
            return null;
        }
        const id = asNumber(value._id);
        const title = asString(value.title);
        if (id === 0 || title === "") {
            return null;
        }
        return {id, title, parentId, path: title};
    },

    withPath(collection: RaindropCollection, path: string): RaindropCollection {
        return {...collection, path};
    },
} as const;

export const RaindropError = {
    describe(error: RaindropError): string {
        switch (error.type) {
            case "rate-limit":
                return `${error.message} Retry later. Prior work intact.`;
            default:
                return error.message;
        }
    },
} as const;
