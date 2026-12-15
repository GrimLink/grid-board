import { mountDashboard } from "../shared/dashboard.js";
import { CARD_TYPES, DATA, KPI, cardTitle } from "../shared/content.js";

const TRASH =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';
const LINK =
    "font-medium text-sky-700 underline underline-offset-2 dark:text-sky-400";

/**
 * Returns the body markup of a card, styled with utilities only.
 * @param {string} type
 * @param {import("../shared/dashboard.js").Text} text
 * @returns {string}
 */
function body(type, text) {
    switch (CARD_TYPES[type].kind) {
        case "kpi":
            return `<p class="text-3xl font-bold">${KPI[type] ?? ""}</p><p class="mt-1 text-sm text-emerald-700 dark:text-emerald-400">${text.delta}</p>`;
        case "chart":
            return `<div class="grid h-full grid-cols-7 grid-rows-[1fr_auto] gap-x-2 gap-y-1 text-center text-xs" role="img" aria-label="${text.sales}">${DATA.bars
                .map(
                    (value) =>
                        `<span class="self-end rounded-t bg-sky-600" style="height: ${value}%"></span>`,
                )
                .join(
                    "",
                )}${text.days.map((day) => `<span>${day}</span>`).join("")}</div>`;
        case "table":
            return `<table class="w-full text-left text-sm"><thead><tr class="border-b border-slate-200 dark:border-slate-700"><th scope="col" class="py-2">${text.order}</th><th scope="col" class="py-2">${text.total}</th></tr></thead><tbody>${DATA.rows
                .map(
                    ([order, total]) =>
                        `<tr class="border-b border-slate-100 dark:border-slate-800"><td class="py-2"><a class="${LINK}" href="#${order.slice(1)}">${order}</a></td><td class="py-2">${total}</td></tr>`,
                )
                .join("")}</tbody></table>`;
        case "list":
            return `<ul class="grid gap-2">${text.taskItems
                .map(
                    (task) =>
                        `<li class="flex items-center gap-2"><span class="flex-1">${task}</span><a class="${LINK} text-sm" href="#tasks">${text.open}</a><button type="button" class="rounded-md border border-slate-300 px-2 py-1 text-sm dark:border-slate-600">${text.done}</button></li>`,
                )
                .join("")}</ul>`;
        default:
            return `<p class="text-sm">${text.notesText}</p><button type="button" class="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-600">${text.notesAction}</button>`;
    }
}

mountDashboard({
    storageKey: "grid-board-demo-tailwind",
    renderCard(card, text) {
        const el = document.createElement("article");
        const titleId = `${card.id}-title`;
        const title = cardTitle(card.type, text);

        el.className =
            "flex flex-col overflow-clip rounded-xl border border-slate-200 bg-white shadow-sm data-grid-active:ring-2 data-grid-active:ring-sky-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:border-slate-800 dark:bg-slate-900";
        el.setAttribute("aria-labelledby", titleId);
        el.innerHTML = `
            <header class="flex items-center gap-2 pt-3 pr-3 pl-5 in-[[editing]]:cursor-grab" data-grid-drag>
                <h2 id="${titleId}" class="flex-1 truncate font-semibold">${title}</h2>
                <button type="button" class="grid size-8 place-items-center rounded-md text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:text-red-400 dark:hover:bg-red-950" aria-label="${text.remove} ${title}" data-remove data-grid-keep>${TRASH}</button>
            </header>
            <div class="min-h-0 flex-1 overflow-auto px-5 py-4">${body(card.type, text)}</div>`;

        return el;
    },
});
