import type {KernelApi} from "../kernel-api";
import type {RaindropClient} from "./api";
import {
    appendOptionalContent,
    RaindropAssets,
} from "./assets";
import {
    Result,
    type Result as ResultType,
} from "./result";
import type {RaindropSettings} from "./settings";
import {RaindropSettings as Settings} from "./settings";
import {Templates} from "./templates";
import {
    RaindropError,
    type RaindropError as ErrorType,
    type SyncSummary,
} from "./types";

export type SyncRequest = {
    readonly mode: "full" | "incremental" | "current";
    readonly currentRaindropId: number | null;
    readonly search: string;
};

export type SyncResult = {
    readonly settings: RaindropSettings;
    readonly summary: SyncSummary;
};

export const RaindropSync = {
    async run(
        client: RaindropClient,
        kernel: KernelApi,
        settings: RaindropSettings,
        request: SyncRequest,
    ): Promise<ResultType<SyncResult, ErrorType>> {
        const bookmarksResult = request.mode === "current" && request.currentRaindropId !== null ?
            await client.getBookmark(request.currentRaindropId) :
            await client.getBookmarks({
                collectionIds: settings.collectionIds,
                includeSubcollections: settings.includeSubcollections,
                search: request.search,
                updatedAfter: request.mode === "incremental" ? oldestSync(settings) : "",
            });
        if (!bookmarksResult.ok) {
            return bookmarksResult;
        }

        const bookmarks = Array.isArray(bookmarksResult.value) ? bookmarksResult.value : [bookmarksResult.value];
        let created = 0;
        let updated = 0;
        let skipped = 0;
        const warnings: string[] = [];

        for (const bookmark of bookmarks) {
            const rendered = Templates.renderBookmark(bookmark, {
                titleTemplate: settings.titleTemplate,
                bodyTemplate: settings.bodyTemplate,
            });
            if (!rendered.ok) {
                return rendered;
            }

            const existing = await kernel.findByRaindropId(bookmark.id);
            if (!existing.ok) {
                return existing;
            }

            if (existing.value !== null) {
                if (settings.importMode === "skip-existing") {
                    skipped += 1;
                    continue;
                }
                const existingAttrs = await kernel.getBookmarkAttrs(existing.value.id);
                if (!existingAttrs.ok) {
                    return existingAttrs;
                }
                const assets = await RaindropAssets.fetchOptionalContent({
                    bookmark,
                    client,
                    kernel,
                    settings,
                    existingAttrs: existingAttrs.value,
                });
                if (!assets.ok) {
                    warnings.push(RaindropError.describe(assets.error));
                } else {
                    warnings.push(...assets.value.warnings);
                }
                const body = assets.ok ?
                    appendOptionalContent(rendered.value.body, assets.value.markdown) :
                    rendered.value.body;
                const updateResult = await kernel.updateBookmarkDoc(existing.value.id, body);
                if (!updateResult.ok) {
                    return updateResult;
                }
                const attrResult = await kernel.setBookmarkAttrs(
                    existing.value.id,
                    bookmark,
                    assets.ok ? assets.value.attrs : {},
                );
                if (!attrResult.ok) {
                    return attrResult;
                }
                updated += 1;
                continue;
            }

            const assets = await RaindropAssets.fetchOptionalContent({
                bookmark,
                client,
                kernel,
                settings,
                existingAttrs: {},
            });
            if (!assets.ok) {
                warnings.push(RaindropError.describe(assets.error));
            } else {
                warnings.push(...assets.value.warnings);
            }
            const body = assets.ok ?
                appendOptionalContent(rendered.value.body, assets.value.markdown) :
                rendered.value.body;
            const createdDoc = await kernel.createBookmarkDoc({
                path: settings.defaultImportPath,
                title: rendered.value.title,
                markdown: body,
            });
            if (!createdDoc.ok) {
                return createdDoc;
            }
            const attrResult = await kernel.setBookmarkAttrs(
                createdDoc.value,
                bookmark,
                assets.ok ? assets.value.attrs : {},
            );
            if (!attrResult.ok) {
                return attrResult;
            }
            created += 1;
        }

        const syncedAt = new Date().toISOString();
        return Result.ok({
            settings: Settings.withLastSync(
                settings,
                settings.collectionIds.length > 0 ? settings.collectionIds : [0],
                syncedAt,
            ),
            summary: {
                fetched: bookmarks.length,
                created,
                updated,
                skipped,
                warnings,
            },
        });
    },
} as const;

const oldestSync = (settings: RaindropSettings): string => {
    const values: string[] = [];
    for (const key in settings.lastSyncByCollection) {
        const value = settings.lastSyncByCollection[key];
        if (value !== "") {
            values.push(value);
        }
    }
    return values.length === 0 ? "" : values.sort()[0];
};
