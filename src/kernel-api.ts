import {fetchPost} from "siyuan";
import {
    Result,
    type Result as ResultType,
} from "./raindrop/result";
import type {
    RaindropBookmark,
    RaindropError,
} from "./raindrop/types";

type JsonObject = Readonly<Record<string, unknown>>;

export type ExistingDocument = {
    readonly id: string;
    readonly updated: string;
};

export type KernelApi = {
    readonly findByRaindropId: (raindropId: number) => Promise<ResultType<ExistingDocument | null, RaindropError>>;
    readonly getBookmarkAttrs: (
        blockId: string,
    ) => Promise<ResultType<Readonly<Record<string, string>>, RaindropError>>;
    readonly getRaindropUrl: (blockId: string) => Promise<ResultType<string | null, RaindropError>>;
    readonly createBookmarkDoc: (request: CreateDocRequest) => Promise<ResultType<string, RaindropError>>;
    readonly updateBookmarkDoc: (id: string, markdown: string) => Promise<ResultType<void, RaindropError>>;
    readonly setBookmarkAttrs: (
        id: string,
        bookmark: RaindropBookmark,
        extraAttrs?: Readonly<Record<string, string>>,
    ) => Promise<ResultType<void, RaindropError>>;
    readonly saveAsset: (request: SaveAssetRequest) => Promise<ResultType<string, RaindropError>>;
};

export type CreateDocRequest = {
    readonly path: string;
    readonly title: string;
    readonly markdown: string;
};

export type SaveAssetRequest = {
    readonly name: string;
    readonly content: ArrayBuffer;
    readonly contentType: string;
};

const isObject = (value: unknown): value is JsonObject => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const post = (
    endpoint: string,
    body: Readonly<Record<string, unknown>>,
): Promise<ResultType<unknown, RaindropError>> => {
    return new Promise((resolve) => {
        fetchPost(endpoint, body, (response: unknown) => {
            if (!isObject(response)) {
                resolve(
                    Result.err({
                        type: "kernel",
                        message: `SiYuan ${endpoint} returned invalid response. No data changed.`,
                    }),
                );
                return;
            }
            const code = typeof response.code === "number" ? response.code : 0;
            if (code !== 0) {
                const message = typeof response.msg === "string" ? response.msg : "Unknown SiYuan error";
                resolve(
                    Result.err({
                        type: "kernel",
                        message: `SiYuan ${endpoint} failed: ${message}. Prior work remains intact.`,
                    }),
                );
                return;
            }
            resolve(Result.ok(response.data));
        });
    });
};

export const createKernelApi = (): KernelApi => {
    const getNotebookId = async (): Promise<ResultType<string, RaindropError>> => {
        const response = await post("/api/notebook/lsNotebooks", {});
        if (!response.ok) {
            return response;
        }
        if (!isObject(response.value) || !Array.isArray(response.value.notebooks)) {
            return Result.err({
                type: "kernel",
                message: "No SiYuan notebook list returned. Open a notebook and retry.",
            });
        }
        const first = response.value.notebooks.find((item) => isObject(item) && typeof item.id === "string");
        if (!isObject(first) || typeof first.id !== "string") {
            return Result.err({type: "kernel", message: "No open SiYuan notebook found. Open a notebook and retry."});
        }
        return Result.ok(first.id);
    };

    return {
        async findByRaindropId(raindropId) {
            const escapedId = String(raindropId).split("'").join("''");
            const stmt =
                `select * from attributes where name = 'custom-raindrop_id' and value = '${escapedId}' limit 1`;
            const response = await post("/api/query/sql", {stmt});
            if (!response.ok) {
                return response;
            }
            if (!Array.isArray(response.value) || response.value.length === 0) {
                return Result.ok(null);
            }
            const first = response.value[0];
            if (!isObject(first) || typeof first.block_id !== "string") {
                return Result.ok(null);
            }
            return Result.ok({id: first.block_id, updated: ""});
        },

        async getBookmarkAttrs(blockId) {
            const response = await post("/api/attr/getBlockAttrs", {id: blockId});
            if (!response.ok) {
                return response;
            }
            if (!isObject(response.value)) {
                return Result.ok({});
            }
            const attrs: Record<string, string> = {};
            for (const key in response.value) {
                const value = response.value[key];
                if (typeof value === "string" && key.startsWith("custom-raindrop_")) {
                    attrs[key] = value;
                }
            }
            return Result.ok(attrs);
        },

        async getRaindropUrl(blockId) {
            const attrs = await this.getBookmarkAttrs(blockId);
            if (!attrs.ok) {
                return attrs;
            }
            const url = attrs.value["custom-raindrop_url"];
            return Result.ok(typeof url === "string" && url !== "" ? url : null);
        },

        async createBookmarkDoc(request) {
            const notebook = await getNotebookId();
            if (!notebook.ok) {
                return notebook;
            }
            const path = `${normalizePath(request.path)}/${request.title}`;
            const response = await post("/api/filetree/createDocWithMd", {
                notebook: notebook.value,
                path,
                markdown: request.markdown,
            });
            if (!response.ok) {
                return response;
            }
            if (typeof response.value === "string") {
                return Result.ok(response.value);
            }
            if (isObject(response.value) && typeof response.value.id === "string") {
                return Result.ok(response.value.id);
            }
            return Result.err({
                type: "kernel",
                message: "SiYuan created document but returned no document id. Check import manually before retry.",
            });
        },

        async updateBookmarkDoc(id, markdown) {
            const response = await post("/api/block/updateBlock", {id, dataType: "markdown", data: markdown});
            if (!response.ok) {
                return response;
            }
            return Result.ok(undefined);
        },

        async setBookmarkAttrs(id, bookmark, extraAttrs = {}) {
            const attrs = {
                "custom-raindrop_id": String(bookmark.id),
                "custom-raindrop_url": bookmark.url,
                "custom-raindrop_type": bookmark.type,
                "custom-raindrop_tags": bookmark.tags.join(","),
                "custom-raindrop_collection": bookmark.collectionTitle,
                "custom-raindrop_created": bookmark.created,
                "custom-raindrop_updated": bookmark.updated,
                "custom-raindrop_highlights": JSON.stringify(bookmark.highlights.map((highlight) => highlight.id)),
                ...extraAttrs,
            };
            const response = await post("/api/attr/setBlockAttrs", {id, attrs});
            if (!response.ok) {
                return response;
            }
            return Result.ok(undefined);
        },

        async saveAsset(request) {
            const form = new FormData();
            form.append("assetsDirPath", "/assets/");
            form.append("file[]", new Blob([request.content], {type: request.contentType}), request.name);
            try {
                const response = await fetch("/api/asset/upload", {method: "POST", body: form});
                if (!response.ok) {
                    return Result.err({
                        type: "asset",
                        message:
                            `SiYuan asset upload failed for ${request.name}: HTTP ${response.status}. Bookmark kept remote URL.`,
                    });
                }
                const value = await response.json() as unknown;
                return parseAssetUploadResponse(value, request.name);
            } catch {
                return Result.err({
                    type: "asset",
                    message: `SiYuan asset upload failed for ${request.name}. Bookmark kept remote URL.`,
                });
            }
        },
    };
};

const parseAssetUploadResponse = (response: unknown, name: string): ResultType<string, RaindropError> => {
    if (!isObject(response)) {
        return Result.err({type: "asset", message: `SiYuan asset upload returned invalid response for ${name}.`});
    }
    const code = typeof response.code === "number" ? response.code : 0;
    if (code !== 0) {
        const message = typeof response.msg === "string" ? response.msg : "Unknown SiYuan error";
        return Result.err({
            type: "asset",
            message: `SiYuan asset upload failed for ${name}: ${message}. Bookmark kept remote URL.`,
        });
    }
    const path = assetPathFromData(response.data);
    if (path !== "") {
        return Result.ok(path);
    }
    return Result.err({
        type: "asset",
        message: `SiYuan asset upload returned no path for ${name}. Bookmark kept remote URL.`,
    });
};

const assetPathFromData = (data: unknown): string => {
    if (typeof data === "string") {
        return data;
    }
    if (!isObject(data)) {
        return "";
    }
    if (typeof data.path === "string") {
        return data.path;
    }
    if (isObject(data.succMap)) {
        for (const key in data.succMap) {
            const value = data.succMap[key];
            if (typeof value === "string") {
                return value;
            }
        }
    }
    return "";
};

const normalizePath = (path: string): string => {
    const trimmed = path.trim();
    if (trimmed === "" || trimmed === "/") {
        return "/Raindrop";
    }
    return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
};
