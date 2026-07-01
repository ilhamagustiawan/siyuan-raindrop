import {
    Result,
    type Result as ResultType,
} from "./result";
import {
    RaindropBookmark,
    RaindropCollection,
    type RaindropError,
} from "./types";
import type {
    RaindropBookmark as Bookmark,
    RaindropCollection as Collection,
} from "./types";

const BASE_URL = "https://api.raindrop.io/rest/v1";
const PAGE_SIZE = 50;

type JsonObject = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is JsonObject => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const apiError = (message: string, status: number): RaindropError => {
    if (status === 401 || status === 403) {
        return {type: "auth", message: `${message} Check Raindrop token.`, status};
    }
    if (status === 429) {
        return {type: "rate-limit", message, retryAfterMs: 60_000};
    }
    return {type: "api", message, status};
};

export type RaindropClient = {
    readonly verifyToken: () => Promise<ResultType<string, RaindropError>>;
    readonly getCollections: () => Promise<ResultType<readonly Collection[], RaindropError>>;
    readonly getBookmarks: (request: BookmarkRequest) => Promise<ResultType<readonly Bookmark[], RaindropError>>;
    readonly getBookmark: (id: number) => Promise<ResultType<Bookmark, RaindropError>>;
    readonly getPermanentCopy: (id: number) => Promise<ResultType<string, RaindropError>>;
};

export type BookmarkRequest = {
    readonly collectionIds: readonly number[];
    readonly includeSubcollections: boolean;
    readonly search: string;
    readonly updatedAfter: string;
};

export const createRaindropClient = (token: string): RaindropClient => {
    const requestJson = async (path: string, attempt = 0): Promise<ResultType<unknown, RaindropError>> => {
        if (token.trim() === "") {
            return Result.err({type: "settings", message: "Raindrop token missing. Add token in settings."});
        }

        try {
            const response = await fetch(`${BASE_URL}${path}`, {
                method: "GET",
                headers: {Authorization: `Bearer ${token}`},
            });
            if (!response.ok) {
                if (response.status === 429 && attempt === 0) {
                    await delay(retryAfterMs(response));
                    return requestJson(path, attempt + 1);
                }
                return Result.err(apiError(`Raindrop request failed: ${path}.`, response.status));
            }
            return Result.ok(await response.json());
        } catch {
            return Result.err({
                type: "network",
                message: `Network failed while calling Raindrop: ${path}. Check connection; no SiYuan data changed.`,
            });
        }
    };

    const requestText = async (path: string, attempt = 0): Promise<ResultType<string, RaindropError>> => {
        if (token.trim() === "") {
            return Result.err({type: "settings", message: "Raindrop token missing. Add token in settings."});
        }

        try {
            const response = await fetch(`${BASE_URL}${path}`, {
                method: "GET",
                headers: {Authorization: `Bearer ${token}`},
            });
            if (!response.ok) {
                if (response.status === 429 && attempt === 0) {
                    await delay(retryAfterMs(response));
                    return requestText(path, attempt + 1);
                }
                return Result.err(apiError(`Raindrop request failed: ${path}.`, response.status));
            }
            return Result.ok(await response.text());
        } catch {
            return Result.err({
                type: "network",
                message: `Network failed while calling Raindrop: ${path}. Check connection; no SiYuan data changed.`,
            });
        }
    };

    const fetchBookmarksPage = async (
        collectionId: number,
        page: number,
        request: BookmarkRequest,
    ): Promise<ResultType<{readonly items: readonly Bookmark[]; readonly count: number;}, RaindropError>> => {
        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("perpage", String(PAGE_SIZE));
        if (request.includeSubcollections) {
            params.set("nested", "true");
        }
        if (request.search.trim() !== "") {
            params.set("search", request.search.trim());
        }
        if (request.updatedAfter !== "") {
            params.set(
                "search",
                [request.search.trim(), `lastUpdate:>${request.updatedAfter}`].filter(Boolean).join(" "),
            );
        }

        const response = await requestJson(`/raindrops/${collectionId}?${params.toString()}`);
        if (!response.ok) {
            return response;
        }
        if (!isObject(response.value)) {
            return Result.err({type: "api", message: "Raindrop returned invalid bookmark page.", status: 200});
        }
        const rawItems = Array.isArray(response.value.items) ? response.value.items : [];
        const count = typeof response.value.count === "number" ? response.value.count : rawItems.length;
        return Result.ok({
            items: rawItems.map(RaindropBookmark.fromApi).filter((item): item is Bookmark => item !== null),
            count,
        });
    };

    const fetchAllBookmarksForCollection = async (
        collectionId: number,
        request: BookmarkRequest,
    ): Promise<ResultType<readonly Bookmark[], RaindropError>> => {
        const first = await fetchBookmarksPage(collectionId, 0, request);
        if (!first.ok) {
            return first;
        }

        const totalPages = Math.max(1, Math.ceil(first.value.count / PAGE_SIZE));
        const items = [...first.value.items];
        for (let page = 1; page < totalPages; page += 1) {
            const next = await fetchBookmarksPage(collectionId, page, request);
            if (!next.ok) {
                return next;
            }
            items.push(...next.value.items);
        }
        return Result.ok(items);
    };

    return {
        async verifyToken() {
            const response = await requestJson("/user");
            if (!response.ok) {
                return response;
            }
            if (!isObject(response.value) || !isObject(response.value.user)) {
                return Result.err({
                    type: "api",
                    message: "Raindrop token check returned invalid user data.",
                    status: 200,
                });
            }
            const fullName = response.value.user.fullName;
            return Result.ok(typeof fullName === "string" && fullName !== "" ? fullName : "Raindrop user");
        },

        async getCollections() {
            const root = await requestJson("/collections");
            if (!root.ok) {
                return root;
            }
            const children = await requestJson("/collections/childrens");
            if (!children.ok) {
                return children;
            }

            const rootItems = isObject(root.value) && Array.isArray(root.value.items) ? root.value.items : [];
            const childItems = isObject(children.value) && Array.isArray(children.value.items) ?
                children.value.items :
                [];
            const parsedRoots = rootItems.map((item) => RaindropCollection.fromApi(item, null)).filter((
                item,
            ): item is Collection => item !== null);
            const parsedChildren: Collection[] = [];
            childItems.forEach((parent) => {
                if (!isObject(parent)) {
                    return;
                }
                const parentId = typeof parent._id === "number" ? parent._id : null;
                const nested = Array.isArray(parent.items) ? parent.items : [];
                nested.map((item) => RaindropCollection.fromApi(item, parentId))
                    .filter((item): item is Collection => item !== null)
                    .forEach((item) => parsedChildren.push(item));
            });
            const byId = new Map<number, Collection>();
            [...parsedRoots, ...parsedChildren].forEach((collection) => byId.set(collection.id, collection));
            const withPaths = [...byId.values()].map((collection) => {
                const path = collectionPath(collection, byId);
                return RaindropCollection.withPath(collection, path);
            });
            return Result.ok(withPaths);
        },

        async getBookmarks(request) {
            const collectionIds = request.collectionIds.length > 0 ? request.collectionIds : [0];
            const all: Bookmark[] = [];
            for (const collectionId of collectionIds) {
                const result = await fetchAllBookmarksForCollection(collectionId, request);
                if (!result.ok) {
                    return result;
                }
                all.push(...result.value);
            }
            return Result.ok(all);
        },

        async getBookmark(id) {
            const response = await requestJson(`/raindrop/${id}`);
            if (!response.ok) {
                return response;
            }
            if (!isObject(response.value)) {
                return Result.err({type: "api", message: "Raindrop returned invalid bookmark.", status: 200});
            }
            const bookmark = RaindropBookmark.fromApi(response.value.item);
            if (bookmark === null) {
                return Result.err({
                    type: "api",
                    message: `Raindrop item ${id} is missing required fields.`,
                    status: 200,
                });
            }
            return Result.ok(bookmark);
        },

        async getPermanentCopy(id) {
            return requestText(`/raindrop/${id}/cache`);
        },
    };
};

const retryAfterMs = (response: Response): number => {
    const header = response.headers.get("Retry-After");
    const seconds = header === null ? Number.NaN : Number(header);
    return Number.isFinite(seconds) ? Math.max(1, seconds) * 1_000 : 60_000;
};

const delay = (ms: number): Promise<void> => {
    return new Promise((resolve) => window.setTimeout(resolve, ms));
};

const collectionPath = (collection: Collection, byId: ReadonlyMap<number, Collection>): string => {
    const parts = [collection.title];
    let parentId = collection.parentId;
    while (parentId !== null) {
        const parent = byId.get(parentId);
        if (parent === undefined) {
            break;
        }
        parts.unshift(parent.title);
        parentId = parent.parentId;
    }
    return parts.join("/");
};
