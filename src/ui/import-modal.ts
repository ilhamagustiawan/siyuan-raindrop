import {Dialog} from "siyuan";

export type ImportModalResult = {
    readonly search: string;
};

export const openImportModal = (onSubmit: (result: ImportModalResult) => void): void => {
    const dialog = new Dialog({
        title: "Import Raindrop bookmarks",
        content: `<div class="b3-dialog__content raindrop-modal">
    <input class="b3-text-field fn__block" data-role="search" placeholder="Raindrop search filter">
</div>
<div class="b3-dialog__action">
    <button class="b3-button b3-button--cancel" data-role="cancel">Cancel</button>
    <div class="fn__space"></div>
    <button class="b3-button b3-button--text" data-role="import">Import</button>
</div>`,
        width: "520px",
    });
    const search = dialog.element.querySelector('[data-role="search"]');
    const cancel = dialog.element.querySelector('[data-role="cancel"]');
    const submit = dialog.element.querySelector('[data-role="import"]');
    if (cancel instanceof HTMLButtonElement) {
        cancel.addEventListener("click", () => dialog.destroy());
    }
    if (submit instanceof HTMLButtonElement) {
        submit.addEventListener("click", () => {
            const searchValue = search instanceof HTMLInputElement ? search.value : "";
            dialog.destroy();
            onSubmit({search: searchValue});
        });
    }
};
