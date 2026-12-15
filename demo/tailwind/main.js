import {
    CARD_TYPES,
    cardTitle,
    DATA,
    formatDelta,
    KPI,
    slices,
    statusLabel,
} from "../shared/content.js";
import { mountDashboard } from "../shared/dashboard.js";

const TRASH =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
const CHECK =
    '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/></svg>';
const LINK =
    "font-medium text-sky-700 underline underline-offset-2 dark:text-sky-400";
const SLICES = ["--color-sky-500", "--color-teal-500", "--color-orange-500"];

/** @type {Record<string, string>} */
const TONE = {
    up: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
    down: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
    paid: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200",
    pending:
        "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200",
    refunded: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
};

/**
 * Returns a small rounded badge.
 * @param {string} label
 * @param {string} tone Key of `TONE`.
 * @returns {string}
 */
function badge(label, tone) {
    return `<span class="inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[tone]}">${label}</span>`;
}

/**
 * Returns the body markup of a card, styled with utilities only.
 * Inline styles carry data driven values, such as bar heights.
 * @param {string} type
 * @param {import("../shared/dashboard.js").Text} text
 * @returns {string}
 */
function body(type, text) {
    switch (CARD_TYPES[type].kind) {
        case "kpi": {
            const kpi = KPI[type];

            return `<p class="text-3xl font-bold">${kpi.value}</p>
                <p class="mt-2 text-sm text-slate-600 dark:text-slate-400">${badge(formatDelta(kpi.delta), kpi.delta < 0 ? "down" : "up")} ${text.fromLastMonth}</p>`;
        }
        case "bars":
            return `<table class="h-full w-full text-xs">
                <caption class="sr-only">${text.sales}</caption>
                <thead class="sr-only"><tr><th scope="col">${text.day}</th><th scope="col">${text.amount}</th></tr></thead>
                <tbody class="flex h-36 gap-2 text-center">${DATA.sales
                    .map(
                        (value, index) =>
                            `<tr class="flex flex-1 flex-col-reverse"><th scope="row" class="pt-1 font-semibold">${text.days[index]}</th><td class="flex flex-1 flex-col justify-end gap-1"><span>${(value / 1000).toFixed(1)}k</span><span class="block shrink-0 rounded bg-sky-600" style="flex-basis: ${(value / DATA.salesMax) * 80}%"></span></td></tr>`,
                    )
                    .join("")}</tbody>
            </table>`;
        case "donut": {
            const parts = slices(DATA.traffic);
            const gradient = parts
                .map(
                    ([from, to], index) =>
                        `var(${SLICES[index]}) ${from}% ${to}%`,
                )
                .join(", ");

            return `<figure class="m-0 flex flex-wrap items-center gap-5">
                <div class="size-28 shrink-0 rounded-full" style="background: conic-gradient(${gradient}); mask: radial-gradient(closest-side, transparent 58%, #000 calc(58% + 1px))" aria-hidden="true"></div>
                <ul class="grid gap-1 text-sm" role="list">${DATA.traffic
                    .map(
                        (value, index) =>
                            `<li class="flex items-center gap-2"><span class="size-2.5 rounded-full" style="background: var(${SLICES[index]})"></span>${text.sources[index]} <data class="font-bold" value="${value}">${value}%</data></li>`,
                    )
                    .join("")}</ul>
            </figure>`;
        }
        case "gauge":
            return `<div class="grid h-full place-items-center content-center gap-1">
                <label class="relative grid place-items-center">
                    <span class="sr-only">${text.target}</span>
                    <meter class="sr-only" min="0" max="100" low="40" high="70" optimum="100" value="${DATA.target}">${DATA.target}%</meter>
                    <span class="size-32 rounded-full" style="background: conic-gradient(from -135deg, var(--color-emerald-500) ${DATA.target * 2.7}deg, var(--color-slate-200) 0 270deg, transparent 0); mask: radial-gradient(closest-side, transparent 76%, #000 calc(76% + 1px))" aria-hidden="true"></span>
                    <span class="absolute text-2xl font-bold" aria-hidden="true">${DATA.target}%</span>
                </label>
                <p class="text-sm text-slate-600 dark:text-slate-400">${text.reached}</p>
            </div>`;
        case "table":
            return `<table class="w-full text-left text-sm">
                <thead><tr class="border-b border-slate-200 dark:border-slate-700"><th scope="col" class="py-2">${text.order}</th><th scope="col" class="py-2">${text.customer}</th><th scope="col" class="py-2">${text.status}</th><th scope="col" class="py-2 text-end">${text.total}</th></tr></thead>
                <tbody>${DATA.orders
                    .map(
                        (order) =>
                            `<tr class="border-b border-slate-100 dark:border-slate-800"><th scope="row" class="py-2 font-normal"><a class="${LINK}" href="#${order.id.slice(1)}">${order.id}</a></th><td class="py-2">${order.customer}</td><td class="py-2">${badge(statusLabel(order.status, text), order.status)}</td><td class="py-2 text-end">${order.total}</td></tr>`,
                    )
                    .join("")}</tbody>
            </table>`;
        case "timeline":
            return `<ol class="ms-1.5 grid gap-4 border-s-2 border-slate-200 ps-6 dark:border-slate-700" role="list">${text.events
                .map(
                    ([title, detail], index) =>
                        `<li class="relative before:absolute before:-start-[31px] before:top-1.5 before:size-3 before:rounded-full before:bg-sky-600 before:ring-4 before:ring-white before:content-[''] dark:before:ring-slate-900"><hgroup><p class="text-xs text-slate-500 dark:text-slate-400"><time datetime="${DATA.activity[index]}">${DATA.activity[index]}</time></p><h3 class="font-semibold">${title}</h3></hgroup><p class="text-sm">${detail}</p></li>`,
                )
                .join("")}</ol>`;
        case "tasks":
            return `<ul class="grid gap-2" role="list">${text.taskItems
                .map(
                    (task) =>
                        `<li class="flex items-center justify-between gap-2"><label class="flex items-center gap-2"><input type="checkbox" class="size-4 accent-sky-600"> ${task}</label><a class="${LINK} text-sm" href="#tasks">${text.open}</a></li>`,
                )
                .join("")}</ul>`;
        default:
            return `<p class="text-sm">${text.notesText}</p><button type="button" class="mt-3 rounded-md border border-slate-300 px-3 py-1.5 text-sm dark:border-slate-600">${text.notesAction}</button>`;
    }
}

mountDashboard({
    storageKey: "grid-board-demo-tailwind",
    menuItemClass:
        "flex w-full rounded-md px-3 py-1.5 text-start text-sm hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-sky-600 dark:hover:bg-slate-700",
    renderCard(card, text) {
        const el = document.createElement("article");
        const titleId = `${card.id}-title`;
        const title = cardTitle(card.type, text);

        el.className =
            "flex flex-col overflow-clip rounded-xl border border-slate-200 bg-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 data-grid-active:ring-2 data-grid-active:ring-sky-600 dark:border-slate-800 dark:bg-slate-900";
        el.setAttribute("aria-labelledby", titleId);
        el.innerHTML = `
            <header class="flex items-center gap-2 pt-3 pr-3 pl-5">
                <h2 id="${titleId}" class="flex-1 truncate font-semibold">${title}</h2>
                <button type="button" class="grid size-8 place-items-center rounded-md text-red-700 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:text-red-400 dark:hover:bg-red-950" aria-label="${text.remove} ${title}" data-remove data-grid-keep>${TRASH}</button>
            </header>
            <div class="min-h-0 flex-1 overflow-auto px-5 py-3">${body(card.type, text)}</div>`;

        return el;
    },
    renderToast(message) {
        const toast = document.createElement("div");

        toast.className =
            "flex items-center gap-2 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-medium text-white shadow-lg";
        toast.innerHTML = `${CHECK} ${message}`;

        return toast;
    },
});
