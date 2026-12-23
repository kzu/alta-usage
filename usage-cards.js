import { Colors, Tag } from "@blueprintjs/core";
import * as codealta from "codealta";

const { html, Icon, ProviderIcon, useTheme } = codealta;

const minute = 60_000;
const day = 1440;
const timeFormat = new Intl.DateTimeFormat(undefined, { hour: "2-digit", minute: "2-digit" });
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "long" });
const dateFormat = new Intl.DateTimeFormat(undefined, { month: "long", day: "numeric" });

function limitLabel({ id, unit, windowMinutes }) {
    switch (id) {
        case "premium_interactions": return unit === "credits" ? "AI credits" : "Premium requests";
        case "chat": return "Chat";
        case "completions": return "Code completions";
        case "extra_usage": return "Usage credits";
        case "credits": return "Credits";
    }
    const near = expected => Math.abs(windowMinutes - expected) <= expected * 0.05;
    if (near(300)) return "5-hour limit";
    if (near(day)) return "Daily limit";
    if (near(7 * day)) return "Weekly limit";
    if (windowMinutes >= 28 * day && windowMinutes <= 31 * day) return "Monthly limit";
    return "Usage limit";
}

function resetDetails(resetsAt, now) {
    if (!resetsAt) return null;
    const reset = new Date(resetsAt);
    const remaining = (reset.getTime() - now) / minute;
    if (!(remaining > 0)) return null;
    const minutes = Math.max(1, Math.round(remaining));
    const days = Math.floor(minutes / day);
    const hours = Math.floor(minutes % day / 60);
    const rest = minutes % 60;

    let until = `${rest} min`;
    if (days >= 2) until = `${days + (hours >= 12 ? 1 : 0)} d`;
    else if (days === 1) until = hours ? `1 d ${hours} h` : "1 d";
    else if (hours) until = rest ? `${hours} h ${rest} min` : `${hours} h`;

    const time = timeFormat.format(reset);
    if (reset.toDateString() === new Date(now).toDateString()) return { remaining, until, time };
    if (remaining < 6.5 * day) return { remaining, until, time: `${weekdayFormat.format(reset)} ${time}` };
    const midnight = reset.getMinutes() === 0 && reset.getHours() === 0 ||
        reset.getUTCMinutes() === 0 && reset.getUTCHours() === 0;
    const date = dateFormat.format(reset);
    return { remaining, until, time: midnight ? date : `${date} ${time}` };
}

function formatAmount(value, currency) {
    return value.toLocaleString(undefined, currency ? { style: "currency", currency } : { maximumFractionDigits: 0 });
}

function UsageLimit({ limit, now }) {
    const label = limitLabel(limit);
    const scope = limit.name?.trim();
    const percent = limit.usedPercent;
    const bounded = percent === null ? null : Math.min(100, Math.max(0, percent));
    const reset = resetDetails(limit.resetsAt, now);
    const elapsed = reset && limit.windowMinutes && reset.remaining <= limit.windowMinutes
        ? 100 * (1 - reset.remaining / limit.windowMinutes) : null;
    const amount = value => formatAmount(value, limit.currency);
    const unit = limit.unit ? ` ${limit.unit}` : "";
    const counted = limit.used !== null && limit.total !== null
        ? `${amount(limit.used)} of ${amount(limit.total)}${unit}` : null;
    const spent = limit.used !== null && limit.total === null && limit.currency ? `${amount(limit.used)} spent` : null;
    const left = limit.remaining !== null ? `${amount(limit.remaining)}${limit.id === "credits" ? "" : unit} left` : null;
    const headline = limit.unlimited ? "Unlimited" : percent !== null ? `${percent}% used` : spent ?? left;
    const tone = !limit.unlimited && percent >= 90 ? "danger" : !limit.unlimited && percent >= 75 ? "warning" : "normal";

    return html`<div className="favorite-usage-limit" data-tone=${tone}>
        <div className="favorite-usage-limit-head">
            <span>${label}${scope && html`<small>${scope}</small>`}</span>
            ${headline && html`<strong>${headline}</strong>`}
        </div>
        ${!limit.unlimited && bounded !== null && html`
            <div className="favorite-usage-meter" role="meter" aria-valuemin=${0} aria-valuemax=${100}
                aria-valuenow=${bounded} aria-label=${scope ? `${label} ${scope}` : label}>
                <span style=${{ width: `${bounded}%` }}></span>
                ${elapsed !== null && html`<i style=${{ left: `${elapsed}%` }}
                    title=${`Time elapsed in this period: ${Math.round(elapsed)}%`} />`}
            </div>`}
        ${(counted || reset) && html`<div className="favorite-usage-limit-foot">
            <span>${counted}</span>
            ${reset && html`<span>Resets in ${reset.until} · ${reset.time}</span>`}
        </div>`}
    </div>`;
}

function usageNote(usage) {
    switch (usage.status) {
        case "ok": return usage.supported ? "No usage is reported for this account." : "This provider does not report subscription limits.";
        case "signed_out": return "Sign in to this provider to see its limits.";
        case "tool_missing": return `Install the ${usage.tool ?? "companion CLI"} to see these limits.`;
        case "tool_signed_out": return `Sign in through the ${usage.tool ?? "companion CLI"} to see these limits.`;
        default: return "No usage is reported for this account.";
    }
}

function providerLogo({ key, name }) {
    if (ProviderIcon) return html`<${ProviderIcon} providerKey=${key} size=${16} />`;

    // Older hosts lend brand icons but cannot resolve a provider's chosen icon.
    const provider = `${key} ${name}`.toLowerCase();
    const logo = [
        [/claude|anthropic/, "claudecode"],
        [/codex/, "codex"],
        [/copilot/, "githubcopilot"],
        [/antigravity|gemini/, "gemini"],
    ].find(([pattern]) => pattern.test(provider))?.[1] ?? "cpu";
    return html`<${Icon} name=${logo} size=${16} />`;
}

function UsageCard({ card, now }) {
    const { name, usage } = card;
    const observedAt = usage.observedAt && new Date(usage.observedAt);
    const updated = observedAt && Number.isFinite(observedAt.getTime()) ? timeFormat.format(observedAt) : null;
    const plan = usage.plan?.replace(/[_-]+/g, " ").trim();

    return html`<section className="favorite-usage-card" aria-label=${`${name} usage`}>
        <header>
            <h4><span className="favorite-usage-provider-icon">${providerLogo(card)}</span>${name}</h4>
            ${plan && html`<${Tag} minimal round>${plan[0].toUpperCase() + plan.slice(1)}<//>`}
            ${updated && html`<span className="favorite-usage-updated">updated ${updated}</span>`}
        </header>
        ${usage.status === "ok" && usage.limits.length
            ? html`<div className="favorite-usage-limits">
                ${usage.limits.map(limit => html`<${UsageLimit} key=${limit.id} limit=${limit} now=${now} />`)}
            </div>`
            : html`<p>${usageNote(usage)}</p>`}
    </section>`;
}

const styles = `
    .favorite-usage-cards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: start; gap: 12px; }
    .favorite-usage-card {
        display: grid; gap: 12px; padding: 12px 14px; min-width: 0; overflow-wrap: anywhere;
        border: 1px solid var(--bp-surface-border-color-default, var(--favorite-usage-border)); border-radius: 8px;
        color: var(--favorite-usage-text); background: var(--favorite-usage-surface);
    }
    .favorite-usage-card > header { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; min-height: 24px; }
    .favorite-usage-card h4 { display: inline-flex; gap: 6px; align-items: center; margin: 0; font-size: 13px; font-weight: 650; }
    .favorite-usage-provider-icon { display: inline-flex; flex: none; }
    .favorite-usage-updated { margin-left: auto; color: var(--favorite-usage-muted); font-size: 12px; }
    .favorite-usage-card > p { margin: 0; color: var(--favorite-usage-muted); font-size: 12.5px; }
    .favorite-usage-limits { display: grid; gap: 14px; }
    .favorite-usage-limit { display: grid; gap: 6px; --favorite-usage-fill: var(--favorite-usage-accent); }
    .favorite-usage-limit[data-tone="warning"] { --favorite-usage-fill: #d1980b; }
    .favorite-usage-limit[data-tone="danger"] { --favorite-usage-fill: var(--favorite-usage-danger); }
    .favorite-usage-limit-head { display: flex; align-items: baseline; justify-content: space-between; gap: 12px; font-size: 13px; }
    .favorite-usage-limit-head > span { font-weight: 600; }
    .favorite-usage-limit-head small { margin-left: 8px; color: var(--favorite-usage-muted); font-size: 12px; font-weight: 400; }
    .favorite-usage-limit-head > strong { white-space: nowrap; font-variant-numeric: tabular-nums; font-weight: 650; }
    .favorite-usage-limit:not([data-tone="normal"]) .favorite-usage-limit-head > strong { color: var(--favorite-usage-fill); }
    .favorite-usage-meter { position: relative; height: 8px; border-radius: 4px; }
    .favorite-usage-meter > span {
        position: absolute; inset: 0 auto 0 0; min-width: 3px; border-radius: inherit;
        background: var(--favorite-usage-fill);
    }
    .favorite-usage-meter > i {
        position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px;
        border-radius: 1px; opacity: .6; background: var(--favorite-usage-text);
    }
    .favorite-usage-limit-foot {
        display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px;
        color: var(--favorite-usage-muted); font-size: 12px; font-variant-numeric: tabular-nums;
    }
    .favorite-usage-limit-foot > span:last-child { margin-left: auto; text-align: right; }
`;

export function UsageCards({ cards }) {
    const theme = useTheme();
    const now = Date.now();
    const palette = {
        "--favorite-usage-text": theme.text,
        "--favorite-usage-muted": theme.muted,
        "--favorite-usage-border": `color-mix(in srgb, ${theme.text} 22%, transparent)`,
        "--favorite-usage-surface": theme.dark ? Colors.DARK_GRAY3 : Colors.LIGHT_GRAY5,
        "--favorite-usage-accent": theme.dark ? Colors.BLUE4 : Colors.BLUE3,
        "--favorite-usage-danger": theme.dark ? Colors.RED4 : Colors.RED3,
    };
    return html`<div className="favorite-usage-cards" style=${palette}>
        <style>${styles}</style>
        ${cards.map(card => html`<${UsageCard} key=${card.key} card=${card} now=${now} />`)}
    </div>`;
}
