import { useEffect } from "react";

const textTypes = new Set(["text", "search", "url", "tel", "email", "password", "number"]);

export function getHistoryShortcut(event) {
    if (event.defaultPrevented || event.isComposing || event.altKey || !(event.ctrlKey || event.metaKey)) return null;
    const target = event.target;
    const input = target?.closest?.("input, textarea");
    if (target?.isContentEditable || input?.tagName === "TEXTAREA" || textTypes.has(input?.type)) return null;

    const key = event.key.toLowerCase();
    if (key === "z") return event.shiftKey ? "redo" : "undo";
    if (key === "y" && !event.shiftKey) return "redo";
    return null;
}

export function useHistoryShortcuts({ undo, redo, canUndo, canRedo, enabled }) {
    useEffect(() => {
        if (!enabled) return;
        function handleKeyDown(event) {
            const action = getHistoryShortcut(event);
            if (action === "undo" && canUndo) {
                event.preventDefault();
                undo();
            } else if (action === "redo" && canRedo) {
                event.preventDefault();
                redo();
            }
        }
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [undo, redo, canUndo, canRedo, enabled]);
}
