import { useState } from "react";
import { isLayout } from "../data/layouts";
import { findElement } from "./elementTree";

function Layer({ block, selection }) {
    const [expansion, setExpansion] = useState({ open: true, selectedId: null });
    const expanded = expansion.open || (
        selection.id !== expansion.selectedId && Boolean(findElement(block.children ?? [], selection.id))
    );
    const label = block.content || block.type;

    return (
        <li className="min-w-0">
            <div className="flex items-center gap-1">
                {isLayout(block) && (
                    <button
                        type="button"
                        aria-expanded={expanded}
                        aria-label={`${expanded ? "Collapse" : "Expand"} ${label}`}
                        className="size-7 shrink-0 rounded hover:bg-primary/60"
                        onClick={() => setExpansion({ open: !expanded, selectedId: selection.id })}
                    >
                        {expanded ? "▾" : "▸"}
                    </button>
                )}
                <button
                    type="button"
                    title={label}
                    aria-pressed={selection.id === block.id}
                    className="min-h-8 min-w-0 flex-1 truncate rounded px-2 text-left text-xs capitalize hover:bg-primary/60 aria-pressed:bg-primary"
                    onClick={() => selection.onSelect(block.id)}
                >
                    {label}
                </button>
            </div>
            {isLayout(block) && expanded && (
                <LayerList blocks={block.children ?? []} selection={selection} nested />
            )}
        </li>
    );
}

function LayerList({ blocks, selection, nested }) {
    return (
        <ul className={nested ? "ml-2 border-l border-text/15 pl-1" : "mt-2"}>
            {blocks.map(block => <Layer key={block.id} block={block} selection={selection} />)}
        </ul>
    );
}

export function LayersPanel({ blocks, selection }) {
    return (
        <section className="mt-5 border-t border-text/15 pt-4" aria-labelledby="editor-layers-title">
            <h2 id="editor-layers-title" className="font-semibold">Layers</h2>
            {blocks.length
                ? <LayerList blocks={blocks} selection={selection} />
                : <p className="mt-2 text-xs text-secondary">No elements on this page.</p>}
        </section>
    );
}
