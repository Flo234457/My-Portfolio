import { useCallback, useReducer } from "react";
import { createHistory, historyReducer } from "./historyState.js";

export function useHistory(initialPresent) {
    const [state, dispatch] = useReducer(historyReducer, initialPresent, createHistory);
    const edit = useCallback((update, group) => {
        dispatch({ type: "edit", update, group, timestamp: performance.now() });
    }, []);
    const reset = useCallback(present => dispatch({ type: "reset", present }), []);
    const undo = useCallback(() => dispatch({ type: "undo" }), []);
    const redo = useCallback(() => dispatch({ type: "redo" }), []);
    const endGroup = useCallback(() => dispatch({ type: "endGroup" }), []);

    return { ...state, edit, reset, undo, redo, endGroup, canUndo: state.past.length > 0, canRedo: state.future.length > 0 };
}
