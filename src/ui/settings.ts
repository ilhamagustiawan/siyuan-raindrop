import {Setting} from "siyuan";
import {
    DEFAULT_BODY_TEMPLATE,
    DEFAULT_TITLE_TEMPLATE,
    type RaindropSettings,
} from "../raindrop/settings";

export type SettingsHandlers = {
    readonly onChange: (settings: RaindropSettings) => void;
    readonly onVerify: () => void;
};

export const mountRaindropSettings = (
    setting: Setting,
    settings: RaindropSettings,
    handlers: SettingsHandlers,
): void => {
    let draft = settings;
    const update = (patch: Partial<RaindropSettings>): void => {
        draft = {...draft, ...patch};
        handlers.onChange(draft);
    };

    setting.addItem({
        title: "Raindrop token",
        description: "Stored only in local plugin settings.",
        createActionElement: () =>
            textInput(settings.apiToken, "Personal access token", (value) => update({apiToken: value})),
    });
    setting.addItem({
        title: "Verify token",
        description: "Calls Raindrop user endpoint.",
        createActionElement: () => button("Verify", handlers.onVerify),
    });
    setting.addItem({
        title: "Import path",
        description: "SiYuan document path under first open notebook.",
        createActionElement: () =>
            textInput(settings.defaultImportPath, "/Raindrop", (value) => update({defaultImportPath: value})),
    });
    setting.addItem({
        title: "Collection ids",
        description: "Comma-separated. Empty imports all.",
        createActionElement: () =>
            textInput(settings.collectionIds.join(","), "0", (value) => update({collectionIds: parseIds(value)})),
    });
    setting.addItem({
        title: "Include subcollections",
        description: "Also fetch nested Raindrop collections.",
        createActionElement: () =>
            checkbox(settings.includeSubcollections, (value) => update({includeSubcollections: value})),
    });
    setting.addItem({
        title: "Update existing docs",
        description: "Off skips documents with same raindrop_id.",
        createActionElement: () =>
            checkbox(
                settings.importMode === "update-existing",
                (value) => update({importMode: value ? "update-existing" : "skip-existing"}),
            ),
    });
    setting.addItem({
        title: "Overwrite highlights",
        description: "Off preserves local content by append-style sync.",
        createActionElement: () =>
            checkbox(
                settings.highlightMode === "overwrite",
                (value) => update({highlightMode: value ? "overwrite" : "append"}),
            ),
    });
    setting.addItem({
        title: "Title template",
        description: "Variables use {{title}} syntax.",
        createActionElement: () =>
            textInput(settings.titleTemplate, DEFAULT_TITLE_TEMPLATE, (value) => update({titleTemplate: value})),
    });
    setting.addItem({
        title: "Body template",
        description: "Variables: title, url, tags, dates, domain, collectionPath, highlights, annotations, note.",
        createActionElement: () =>
            textarea(settings.bodyTemplate, DEFAULT_BODY_TEMPLATE, (value) => update({bodyTemplate: value})),
    });
    setting.addItem({
        title: "Optional content",
        description: "Archive/article/assets/covers are disabled by default.",
        createActionElement: () => optionalContent(settings, update),
    });
    setting.addItem({
        title: "Note-aware search",
        description: "When enabled, current note tags/links may be sent to Raindrop.",
        createActionElement: () =>
            checkbox(settings.enableNoteAwareSearch, (value) => update({enableNoteAwareSearch: value})),
    });
    setting.addItem({
        title: "Delete sync",
        description: "Disabled by default. Matches deletes by raindrop_id only.",
        createActionElement: () => checkbox(settings.enableDeleteSync, (value) => update({enableDeleteSync: value})),
    });
    setting.addItem({
        title: "Auto-sync minutes",
        description: "0 disables. Auto-sync is incremental only.",
        createActionElement: () =>
            numberInput(
                settings.autoSyncIntervalMinutes,
                (value) => update({autoSyncIntervalMinutes: Math.max(0, value)}),
            ),
    });
};

const textInput = (value: string, placeholder: string, onChange: (value: string) => void): HTMLElement => {
    const input = document.createElement("input");
    input.className = "b3-text-field fn__block";
    input.value = value;
    input.placeholder = placeholder;
    input.addEventListener("change", (event) => {
        if (event.currentTarget instanceof HTMLInputElement) {
            onChange(event.currentTarget.value);
        }
    });
    return input;
};

const numberInput = (value: number, onChange: (value: number) => void): HTMLElement => {
    const input = document.createElement("input");
    input.className = "b3-text-field fn__block";
    input.type = "number";
    input.min = "0";
    input.value = String(value);
    input.addEventListener("change", (event) => {
        if (event.currentTarget instanceof HTMLInputElement) {
            onChange(Number(event.currentTarget.value));
        }
    });
    return input;
};

const textarea = (value: string, placeholder: string, onChange: (value: string) => void): HTMLElement => {
    const input = document.createElement("textarea");
    input.className = "b3-text-field fn__block raindrop-settings__template";
    input.value = value;
    input.placeholder = placeholder;
    input.addEventListener("change", (event) => {
        if (event.currentTarget instanceof HTMLTextAreaElement) {
            onChange(event.currentTarget.value);
        }
    });
    return input;
};

const checkbox = (checked: boolean, onChange: (value: boolean) => void): HTMLElement => {
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = checked;
    input.addEventListener("change", (event) => {
        if (event.currentTarget instanceof HTMLInputElement) {
            onChange(event.currentTarget.checked);
        }
    });
    return input;
};

const button = (label: string, onClick: () => void): HTMLElement => {
    const element = document.createElement("button");
    element.className = "b3-button b3-button--outline fn__flex-center fn__size200";
    element.textContent = label;
    element.addEventListener("click", onClick);
    return element;
};

const optionalContent = (
    settings: RaindropSettings,
    update: (patch: Partial<RaindropSettings>) => void,
): HTMLElement => {
    const container = document.createElement("div");
    container.className = "raindrop-settings__checks";
    container.append(
        label("Archive", checkbox(settings.enableArchive, (value) => update({enableArchive: value}))),
        label(
            "Article",
            checkbox(settings.enableArticleExtraction, (value) => update({enableArticleExtraction: value})),
        ),
        label("Assets", checkbox(settings.enableAssetDownload, (value) => update({enableAssetDownload: value}))),
        label("Covers", checkbox(settings.enableCoverDownload, (value) => update({enableCoverDownload: value}))),
    );
    return container;
};

const label = (text: string, input: HTMLElement): HTMLElement => {
    const element = document.createElement("label");
    element.className = "raindrop-settings__check";
    element.append(input, document.createTextNode(text));
    return element;
};

const parseIds = (value: string): readonly number[] => {
    return value.split(",")
        .map((part) => Number(part.trim()))
        .filter((item) => Number.isInteger(item));
};
