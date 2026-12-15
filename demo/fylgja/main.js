import { mountDashboard } from "../shared/dashboard.js";
import { CARD_TYPES, DATA, KPI, cardTitle } from "../shared/content.js";

const TRASH_ICON =
    '<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

/**
 * Returns the body markup of a card, styled with Fylgja base and card.
 * @param {string} type
 * @param {import("../shared/dashboard.js").Text} text
 * @returns {string}
 */
function body(type, text) {
    switch (CARD_TYPES[type].kind) {
        case "kpi":
            return `<p class="kpi-value">${KPI[type] ?? ""}</p><p>${text.delta}</p>`;
        case "chart":
            return `<div class="chart" role="img" aria-label="${text.sales}">${DATA.bars
                .map(
                    (value) =>
                        `<span class="chart-bar" style="--value: ${value}"></span>`,
                )
                .join(
                    "",
                )}${text.days.map((day) => `<span>${day}</span>`).join("")}</div>`;
        case "table":
            return `<table><thead><tr><th scope="col">${text.order}</th><th scope="col">${text.total}</th></tr></thead><tbody>${DATA.rows
                .map(
                    ([order, total]) =>
                        `<tr><td><a href="#${order.slice(1)}">${order}</a></td><td>${total}</td></tr>`,
                )
                .join("")}</tbody></table>`;
        case "list":
            return `<ul class="tasks">${text.taskItems
                .map(
                    (task) =>
                        `<li><span>${task}</span><a class="btn" href="#tasks">${text.open}</a><button type="button">${text.done}</button></li>`,
                )
                .join("")}</ul>`;
        default:
            return `<p>${text.notesText}</p><button type="button">${text.notesAction}</button>`;
    }
}

mountDashboard({
    storageKey: "grid-board-demo-fylgja",
    renderCard(card, text) {
        const el = document.createElement("article");
        const titleId = `${card.id}-title`;
        const title = cardTitle(card.type, text);

        el.className = "card";
        el.setAttribute("aria-labelledby", titleId);
        el.innerHTML = `
            <header class="card-header" data-grid-drag>
                <h2 id="${titleId}">${title}</h2>
                <button type="button" class="remove" aria-label="${text.remove} ${title}" data-remove data-grid-keep>${TRASH_ICON}</button>
            </header>
            <div class="card-content">${body(card.type, text)}</div>`;

        return el;
    },
});
