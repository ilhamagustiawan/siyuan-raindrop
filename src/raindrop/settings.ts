import type {ImportMode} from "./types";

export type HighlightMode = "append" | "overwrite";
export type SyncMode = "manual" | "incremental";

export type RaindropSettings = {
    readonly apiToken: string;
    readonly defaultImportPath: string;
    readonly collectionIds: readonly number[];
    readonly includeSubcollections: boolean;
    readonly syncMode: SyncMode;
    readonly importMode: ImportMode;
    readonly highlightMode: HighlightMode;
    readonly titleTemplate: string;
    readonly bodyTemplate: string;
    readonly enableArchive: boolean;
    readonly enableArticleExtraction: boolean;
    readonly enableAssetDownload: boolean;
    readonly enableCoverDownload: boolean;
    readonly enableNoteAwareSearch: boolean;
    readonly enableDeleteSync: boolean;
    readonly autoSyncIntervalMinutes: number;
    readonly lastSyncByCollection: Readonly<Record<string, string>>;
};

export const SETTINGS_STORAGE_NAME = "raindrop-settings";

export const DEFAULT_TITLE_TEMPLATE = "{{title}}";

export const DEFAULT_BODY_TEMPLATE = [
    "# {{title}}",
    "",
    "{{excerpt}}",
    "",
    "Source: {{url}}",
    "Collection: {{collectionPath}}",
    "Tags: {{tags}}",
    "",
    "{{highlights}}",
].join("\n");

export const DEFAULT_SETTINGS: RaindropSettings = {
    apiToken: "",
    defaultImportPath: "/Raindrop",
    collectionIds: [],
    includeSubcollections: true,
    syncMode: "manual",
    importMode: "skip-existing",
    highlightMode: "append",
    titleTemplate: DEFAULT_TITLE_TEMPLATE,
    bodyTemplate: DEFAULT_BODY_TEMPLATE,
    enableArchive: false,
    enableArticleExtraction: false,
    enableAssetDownload: false,
    enableCoverDownload: false,
    enableNoteAwareSearch: false,
    enableDeleteSync: false,
    autoSyncIntervalMinutes: 0,
    lastSyncByCollection: {},
};

type JsonObject = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is JsonObject => {
    return typeof value === "object" && value !== null && !Array.isArray(value);
};

const readString = (source: JsonObject, key: string, fallback: string): string => {
    const value = source[key];
    return typeof value === "string" ? value : fallback;
};

const readBoolean = (source: JsonObject, key: string, fallback: boolean): boolean => {
    const value = source[key];
    return typeof value === "boolean" ? value : fallback;
};

const readNumber = (source: JsonObject, key: string, fallback: number): number => {
    const value = source[key];
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
};

const readNumberArray = (source: JsonObject, key: string): readonly number[] => {
    const value = source[key];
    return Array.isArray(value) ? value.filter((item): item is number => typeof item === "number") : [];
};

const readLastSync = (source: JsonObject): Readonly<Record<string, string>> => {
    const value = source.lastSyncByCollection;
    if (!isObject(value)) {
        return {};
    }
    const result: Record<string, string> = {};
    for (const key in value) {
        const entryValue = value[key];
        if (typeof entryValue === "string") {
            result[key] = entryValue;
        }
    }
    return result;
};

const readHighlightMode = (source: JsonObject): HighlightMode => {
    return source.highlightMode === "overwrite" ? "overwrite" : "append";
};

const readSyncMode = (source: JsonObject): SyncMode => {
    return source.syncMode === "incremental" ? "incremental" : "manual";
};

const readImportMode = (source: JsonObject): ImportMode => {
    return source.importMode === "update-existing" ? "update-existing" : "skip-existing";
};

export const RaindropSettings = {
    parse(raw: unknown): RaindropSettings {
        if (!isObject(raw)) {
            return DEFAULT_SETTINGS;
        }
        return {
            apiToken: readString(raw, "apiToken", DEFAULT_SETTINGS.apiToken),
            defaultImportPath: readString(raw, "defaultImportPath", DEFAULT_SETTINGS.defaultImportPath),
            collectionIds: readNumberArray(raw, "collectionIds"),
            includeSubcollections: readBoolean(raw, "includeSubcollections", DEFAULT_SETTINGS.includeSubcollections),
            syncMode: readSyncMode(raw),
            importMode: readImportMode(raw),
            highlightMode: readHighlightMode(raw),
            titleTemplate: readString(raw, "titleTemplate", DEFAULT_TITLE_TEMPLATE),
            bodyTemplate: readString(raw, "bodyTemplate", DEFAULT_BODY_TEMPLATE),
            enableArchive: readBoolean(raw, "enableArchive", DEFAULT_SETTINGS.enableArchive),
            enableArticleExtraction: readBoolean(
                raw,
                "enableArticleExtraction",
                DEFAULT_SETTINGS.enableArticleExtraction,
            ),
            enableAssetDownload: readBoolean(raw, "enableAssetDownload", DEFAULT_SETTINGS.enableAssetDownload),
            enableCoverDownload: readBoolean(raw, "enableCoverDownload", DEFAULT_SETTINGS.enableCoverDownload),
            enableNoteAwareSearch: readBoolean(raw, "enableNoteAwareSearch", DEFAULT_SETTINGS.enableNoteAwareSearch),
            enableDeleteSync: readBoolean(raw, "enableDeleteSync", DEFAULT_SETTINGS.enableDeleteSync),
            autoSyncIntervalMinutes: readNumber(
                raw,
                "autoSyncIntervalMinutes",
                DEFAULT_SETTINGS.autoSyncIntervalMinutes,
            ),
            lastSyncByCollection: readLastSync(raw),
        };
    },

    withLastSync(settings: RaindropSettings, collectionIds: readonly number[], syncedAt: string): RaindropSettings {
        const updates: Record<string, string> = {};
        collectionIds.forEach((id) => {
            updates[String(id)] = syncedAt;
        });
        return {
            ...settings,
            lastSyncByCollection: {...settings.lastSyncByCollection, ...updates},
        };
    },
} as const;
