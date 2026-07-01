import {
    getAllEditor,
    Plugin,
    Setting,
    showMessage,
} from "siyuan";
import {createKernelApi} from "./kernel-api";
import {createRaindropClient} from "./raindrop/api";
import {
    DEFAULT_SETTINGS,
    RaindropSettings,
    SETTINGS_STORAGE_NAME,
    type RaindropSettings as SettingsModel,
} from "./raindrop/settings";
import {RaindropSync} from "./raindrop/sync";
import {
    RaindropError,
    type RaindropBookmark,
} from "./raindrop/types";
import {renderExplorer} from "./ui/explorer";
import {openImportModal} from "./ui/import-modal";
import {mountRaindropSettings} from "./ui/settings";
import "./index.scss";

const DOCK_TYPE = "raindrop-explorer";

export default class SiyuanRaindropPlugin extends Plugin {
    private settingsModel: SettingsModel = DEFAULT_SETTINGS;
    private explorerRoot: HTMLElement | null = null;
    private explorerItems: readonly RaindropBookmark[] = [];
    private autoSyncTimer: number | null = null;

    async onload() {
        await this.loadSettings();
        this.addIcons(
            '<symbol id="iconRaindrop" viewBox="0 0 32 32"><path d="M16 2c5 6 9 11 9 17a9 9 0 1 1-18 0c0-6 4-11 9-17zm0 7c-3 4-5 7-5 10a5 5 0 0 0 10 0c0-3-2-6-5-10z"></path></symbol>',
        );
        this.registerCommands();
        this.registerDock();
        this.mountSettings();
        this.startAutoSync();
    }

    onunload() {
        if (this.autoSyncTimer !== null) {
            window.clearInterval(this.autoSyncTimer);
            this.autoSyncTimer = null;
        }
    }

    private async loadSettings(): Promise<void> {
        await this.loadData(SETTINGS_STORAGE_NAME).catch(() => undefined);
        const raw: unknown = this.data[SETTINGS_STORAGE_NAME];
        this.settingsModel = RaindropSettings.parse(raw);
    }

    private async saveSettings(settings: SettingsModel): Promise<void> {
        this.settingsModel = settings;
        await this.saveData(SETTINGS_STORAGE_NAME, settings);
        this.startAutoSync();
    }

    private registerCommands(): void {
        this.addCommand({
            langKey: "raindrop.verifyToken",
            callback: () => {
                void this.verifyToken();
            },
        });
        this.addCommand({
            langKey: "raindrop.importBookmarks",
            callback: () =>
                openImportModal((result) => {
                    void this.runSync("full", result.search, null);
                }),
        });
        this.addCommand({
            langKey: "raindrop.syncIncremental",
            callback: () => {
                void this.runSync("incremental", "", null);
            },
        });
        this.addCommand({
            langKey: "raindrop.syncFull",
            callback: () => {
                void this.runSync("full", "", null);
            },
        });
        this.addCommand({
            langKey: "raindrop.syncCurrent",
            callback: () => {
                const id = window.prompt("Raindrop item id");
                const numericId = Number(id);
                if (!Number.isInteger(numericId) || numericId <= 0) {
                    showMessage("Invalid Raindrop id. Nothing changed.");
                    return;
                }
                void this.runSync("current", "", numericId);
            },
        });
        this.addCommand({
            langKey: "raindrop.openCurrent",
            callback: () => {
                void this.openCurrentRaindrop();
            },
        });
        this.addCommand({
            langKey: "raindrop.lastSyncStatus",
            callback: () => {
                const count = Object.keys(this.settingsModel.lastSyncByCollection).length;
                showMessage(count === 0 ? "Raindrop never synced." : `Raindrop synced collections: ${count}.`);
            },
        });
    }

    private registerDock(): void {
        this.addDock({
            config: {
                position: "LeftBottom",
                size: {width: 320, height: 0},
                icon: "iconRaindrop",
                title: "Raindrop",
            },
            data: {},
            type: DOCK_TYPE,
            init: (dock) => {
                dock.element.classList.add("raindrop-explorer");
                this.explorerRoot = dock.element;
                this.renderExplorer();
            },
            update: () => this.renderExplorer(),
        });
    }

    private mountSettings(): void {
        this.setting = new Setting({
            confirmCallback: () => {
                void this.saveSettings(this.settingsModel).then(() => showMessage("Raindrop settings saved."));
            },
        });
        mountRaindropSettings(this.setting, this.settingsModel, {
            onChange: (settings) => {
                this.settingsModel = settings;
            },
            onVerify: () => {
                void this.verifyToken();
            },
        });
    }

    private async verifyToken(): Promise<void> {
        const result = await createRaindropClient(this.settingsModel.apiToken).verifyToken();
        if (!result.ok) {
            showMessage(RaindropError.describe(result.error));
            return;
        }
        showMessage(`Raindrop token valid: ${result.value}.`);
    }

    private async runSync(
        mode: "full" | "incremental" | "current",
        search: string,
        currentRaindropId: number | null,
    ): Promise<void> {
        showMessage("Raindrop sync started.");
        const result = await RaindropSync.run(
            createRaindropClient(this.settingsModel.apiToken),
            createKernelApi(),
            this.settingsModel,
            {mode, search, currentRaindropId},
        );
        if (!result.ok) {
            showMessage(RaindropError.describe(result.error));
            return;
        }
        await this.saveSettings(result.value.settings);
        const summary = result.value.summary;
        showMessage(
            `Raindrop sync done. Fetched ${summary.fetched}; created ${summary.created}; updated ${summary.updated}; skipped ${summary.skipped}.`,
        );
        if (summary.warnings.length > 0) {
            console.warn("Raindrop sync warnings:", summary.warnings);
        }
    }

    private async refreshExplorer(search: string): Promise<void> {
        const result = await createRaindropClient(this.settingsModel.apiToken).getBookmarks({
            collectionIds: this.settingsModel.collectionIds,
            includeSubcollections: this.settingsModel.includeSubcollections,
            search,
            updatedAfter: "",
        });
        if (!result.ok) {
            showMessage(RaindropError.describe(result.error));
            return;
        }
        this.explorerItems = result.value;
        this.renderExplorer();
    }

    private async openCurrentRaindrop(): Promise<void> {
        const editors = getAllEditor();
        const editor = editors[0];
        if (editor === undefined) {
            showMessage("Open a SiYuan document first.");
            return;
        }
        const result = await createKernelApi().getRaindropUrl(editor.protyle.block.rootID);
        if (!result.ok) {
            showMessage(RaindropError.describe(result.error));
            return;
        }
        if (result.value === null) {
            showMessage("Current document has no Raindrop URL attr.");
            return;
        }
        window.open(result.value, "_blank");
    }

    private renderExplorer(): void {
        if (this.explorerRoot === null) {
            return;
        }
        renderExplorer(this.explorerRoot, this.explorerItems, {
            onSearch: (query) => {
                void this.refreshExplorer(query);
            },
            onImport: (id) => {
                void this.runSync("current", "", id);
            },
            onRefresh: () => {
                void this.refreshExplorer("");
            },
        });
    }

    private startAutoSync(): void {
        if (this.autoSyncTimer !== null) {
            window.clearInterval(this.autoSyncTimer);
            this.autoSyncTimer = null;
        }
        if (this.settingsModel.autoSyncIntervalMinutes <= 0) {
            return;
        }
        this.autoSyncTimer = window.setInterval(() => {
            void this.runSync("incremental", "", null);
        }, this.settingsModel.autoSyncIntervalMinutes * 60_000);
    }
}
