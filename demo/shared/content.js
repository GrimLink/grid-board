/**
 * @typedef {"kpi"|"chart"|"table"|"list"|"notes"} CardKind
 */

/**
 * @typedef {object} CardType
 * @property {CardKind} kind
 * @property {number} w
 * @property {number} h
 * @property {number} [minW]
 * @property {number} [minH]
 */

/**
 * @typedef {object} Card
 * @property {string} id
 * @property {string} type Key of `CARD_TYPES`.
 * @property {number} [x]
 * @property {number} [y]
 * @property {number} [w]
 * @property {number} [h]
 */

/** @type {Record<string, CardType>} */
export const CARD_TYPES = {
    revenue: { kind: "kpi", w: 3, h: 2, minW: 2 },
    orders: { kind: "kpi", w: 3, h: 2, minW: 2 },
    customers: { kind: "kpi", w: 3, h: 2, minW: 2 },
    conversion: { kind: "kpi", w: 3, h: 2, minW: 2 },
    sales: { kind: "chart", w: 6, h: 4, minW: 3, minH: 3 },
    recent: { kind: "table", w: 6, h: 4, minW: 4, minH: 3 },
    tasks: { kind: "list", w: 4, h: 4, minW: 3, minH: 3 },
    notes: { kind: "notes", w: 4, h: 3, minW: 2, minH: 2 },
};

/** @type {Card[]} */
export const DEFAULT_CARDS = [
    { id: "revenue", type: "revenue", x: 0, y: 0 },
    { id: "orders", type: "orders", x: 3, y: 0 },
    { id: "customers", type: "customers", x: 6, y: 0 },
    { id: "conversion", type: "conversion", x: 9, y: 0 },
    { id: "sales", type: "sales", x: 0, y: 2 },
    { id: "recent", type: "recent", x: 6, y: 2 },
    { id: "tasks", type: "tasks", x: 0, y: 6 },
    { id: "notes", type: "notes", x: 4, y: 6 },
];

/** @type {Record<string, string>} */
export const KPI = {
    revenue: "€ 48,250",
    orders: "1,284",
    customers: "312",
    conversion: "3.4%",
};

/** Chart bars and table rows are the same in every language. */
export const DATA = {
    bars: [42, 64, 38, 80, 56, 92, 70],
    rows: [
        ["#1042", "€ 129.00"],
        ["#1041", "€ 64.50"],
        ["#1040", "€ 310.00"],
        ["#1039", "€ 18.95"],
    ],
};

export const TEXT = {
    en: {
        title: "Dashboard",
        edit: "Edit layout",
        save: "Save",
        cancel: "Cancel",
        reset: "Reset",
        compact: "Close gaps",
        add: "Add card",
        cardType: "Card type",
        remove: "Remove",
        language: "Language",
        hint: "Enter saves and Escape cancels, unless a grid item has the key.",
        revenue: "Revenue",
        orders: "Orders",
        customers: "New customers",
        conversion: "Conversion",
        sales: "Sales this week",
        recent: "Recent orders",
        tasks: "Tasks",
        notes: "Notes",
        delta: "+12% from last month",
        days: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
        order: "Order",
        total: "Total",
        taskItems: [
            "Review open returns",
            "Update shipping rates",
            "Answer customer questions",
        ],
        open: "Open",
        done: "Done",
        notesText:
            "Card content is inert while editing, so keyboard users only tab through the grid controls.",
        notesAction: "Write a note",
    },
    nl: {
        title: "Dashboard",
        edit: "Indeling bewerken",
        save: "Opslaan",
        cancel: "Annuleren",
        reset: "Herstellen",
        compact: "Gaten sluiten",
        add: "Kaart toevoegen",
        cardType: "Soort kaart",
        remove: "Verwijderen",
        language: "Taal",
        hint: "Enter slaat op en Escape annuleert, behalve als een grid item de toets afhandelt.",
        revenue: "Omzet",
        orders: "Bestellingen",
        customers: "Nieuwe klanten",
        conversion: "Conversie",
        sales: "Verkoop deze week",
        recent: "Recente bestellingen",
        tasks: "Taken",
        notes: "Notities",
        delta: "+12% ten opzichte van vorige maand",
        days: ["ma", "di", "wo", "do", "vr", "za", "zo"],
        order: "Bestelling",
        total: "Totaal",
        taskItems: [
            "Open retouren bekijken",
            "Verzendtarieven bijwerken",
            "Vragen van klanten beantwoorden",
        ],
        open: "Openen",
        done: "Klaar",
        notesText:
            "Kaartinhoud is inert tijdens het bewerken, zodat toetsenbordgebruikers alleen door de grid knoppen tabben.",
        notesAction: "Notitie schrijven",
    },
};

/** Grid announcement and control strings per language. English is the library default. */
export const GRID_LABELS = {
    en: {},
    nl: {
        item: "Kaart",
        roledescription: "verplaatsbaar item",
        controls: "Verplaats of wijzig formaat van %1",
        moveLeft: "Naar links",
        moveUp: "Omhoog",
        moveDown: "Omlaag",
        moveRight: "Naar rechts",
        wider: "Breder",
        narrower: "Smaller",
        taller: "Hoger",
        shorter: "Lager",
        instructions:
            "Pijltjestoetsen verplaatsen, Shift en pijltjestoetsen wijzigen het formaat. Spatie of Enter pakt op, daarna zet Spatie of Enter neer en annuleert Escape.",
        pickedUp: "%1 opgepakt op rij %2, kolom %3.",
        moved: "%1 verplaatst naar rij %2, kolom %3.",
        resized: "%1 aangepast naar %2 kolommen bij %3 rijen.",
        dropped: "%1 neergezet op rij %2, kolom %3.",
        cancelled:
            "Verplaatsen geannuleerd. %1 staat weer op rij %2, kolom %3.",
    },
};

/**
 * Returns the translated title of a card type.
 * @param {string} type
 * @param {Record<string, unknown>} text
 * @returns {string}
 */
export function cardTitle(type, text) {
    const title = text[type];

    return typeof title === "string" ? title : type;
}
