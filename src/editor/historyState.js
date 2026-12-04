export const historyLimit = 50;
export const groupInterval = 1000;

export function createHistory(present) {
    return { past: [], present, future: [], group: null, timestamp: 0 };
}

export function historyReducer(state, action) {
    const { past, present, future } = state;
    switch (action.type) {
        case "reset":
            return createHistory(action.present);
        case "endGroup":
            return state.group === null ? state : { ...state, group: null };
        case "edit": {
            const next = typeof action.update === "function" ? action.update(present) : action.update;
            if (Object.is(next, present)) return state;
            const grouped = action.group != null && action.group === state.group
                && action.timestamp - state.timestamp <= groupInterval;
            return {
                past: grouped ? past : [...past, present].slice(-historyLimit),
                present: next,
                future: [],
                group: action.group ?? null,
                timestamp: action.timestamp,
            };
        }
        case "undo":
            return past.length ? {
                ...state,
                past: past.slice(0, -1),
                present: past.at(-1),
                future: [present, ...future],
                group: null,
            } : state;
        case "redo":
            return future.length ? {
                ...state,
                past: [...past, present],
                present: future[0],
                future: future.slice(1),
                group: null,
            } : state;
        default:
            return state;
    }
}
