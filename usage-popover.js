import { useEffect, useRef, useState } from "react";
import { Button, Colors, PopoverNext, Switch } from "@blueprintjs/core";
import { html, Icon, useAlta, useTheme } from "codealta";
import { UsageCards } from "./usage-cards.js";
import { readingEvent } from "./usage-popover-data.js";

const panelStyle = {
    width: "min(680px, calc(100vw - 24px))",
    maxHeight: "min(450px, calc(100vh - 24px))",
    overflow: "auto",
    padding: 12,
    fontSize: 13,
};
const toolbarStyle = {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 8,
};
const chipStyle = { width: 32, minWidth: 32, height: 26, minHeight: 26, padding: 0, fontSize: 14, lineHeight: 1 };
const toolbarGroupStyle = { display: "flex", alignItems: "center", gap: 6 };

export default function UsagePopover() {
    const alta = useAlta();
    const theme = useTheme();
    const [open, setOpen] = useState(false);
    const [reading, setReading] = useState(null);
    const [loading, setLoading] = useState(false);
    const filter = useRef("default");
    const seen = useRef(new Map());

    useEffect(() => {
        const receive = event => {
            const { filter: receivedFilter, revision, json } = event.detail;
            if (seen.current.get(receivedFilter) === revision) return;
            seen.current.set(receivedFilter, revision);
            if (receivedFilter !== filter.current) return;

            try {
                setReading(JSON.parse(json));
            } catch {
                setReading({ cards: [], message: "Usage is currently unavailable." });
            }
            setLoading(false);
        };
        window.addEventListener(readingEvent, receive);
        return () => window.removeEventListener(readingEvent, receive);
    }, []);

    function refresh(nextFilter) {
        if (loading) return;
        if (filter.current !== nextFilter) setReading(null);
        filter.current = nextFilter;
        setLoading(true);
        alta.host.runCommand(`read-provider-usage-${nextFilter}`);
    }

    const cards = reading?.cards ?? [];
    const favoritesOnly = filter.current === "favorites" || (filter.current === "default" && !!reading?.favoritesOnly);
    const refreshIcon = html`<${Icon} name="refresh-cw" size=${14} />`;
    const panel = html`<section aria-label="Provider usage" role="dialog" aria-busy=${loading} style=${panelStyle}>
        <div style=${toolbarStyle}>
            <strong style=${toolbarGroupStyle}><${Icon} name="gauge" size=${15} />Provider usage</strong>
            <div style=${toolbarGroupStyle}>
                <${Switch} label="Favorites" role="switch" checked=${favoritesOnly} aria-disabled=${loading} style=${{ margin: 0 }}
                    onChange=${event => refresh(event.currentTarget.checked ? "favorites" : "all")} />
                <${Button} variant="minimal" size="small" icon=${refreshIcon}
                    aria-label="Refresh usage" title="Refresh usage" aria-disabled=${loading} onClick=${() => refresh(filter.current)} />
            </div>
        </div>
        ${cards.length ? html`<${UsageCards} cards=${cards} />`
            : html`<p role="status">${reading?.message ?? "Reading provider usage…"}</p>`}
    </section>`;
    const icon = html`<span aria-hidden="true" style=${{ color: theme.dark ? Colors.BLUE4 : Colors.BLUE3 }}>
        <${Icon} name="chart-bar" size=${16} />
    </span>`;

    return html`<${PopoverNext} content=${panel} placement="top-end" popupKind="dialog" isOpen=${open}
        shouldReturnFocusOnClose=${false}
        middleware=${{ shift: { crossAxis: true, padding: 8 } }}
        onInteraction=${next => {
            setOpen(next);
            if (next && !open) refresh(filter.current);
        }}>
        <${Button} variant="outlined" style=${chipStyle} icon=${icon}
            aria-label="Provider usage" title="Provider usage" />
    <//>`;
}
