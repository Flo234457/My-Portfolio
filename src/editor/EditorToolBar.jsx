import { FaRedo, FaTools, FaUndo } from "react-icons/fa";
import { devices } from "../data/responsive";

export const EditorToolbar = ({
    device, onDeviceChange, status, message, onSave, onPreview, onPublish, onExit, onLogout, disabled, onRestoreLegacy,
    onUndo, onRedo, canUndo, canRedo,
}) => {
    const actionClass = "rounded border border-white/30 px-2 py-1.5 text-sm hover:bg-white/15 disabled:opacity-50";
    return (
        <header className="flex flex-wrap items-center justify-between gap-2 bg-text p-4 text-cream">

            <div className="flex items-center gap-3">
                <FaTools />
                <h1 className="font-bold">Dev Mode</h1>
            </div>

            <div className="flex flex-wrap gap-1" role="group" aria-label="Preview device">
                {devices.map(preset => (
                    <button
                        key={preset.id}
                        type="button"
                        aria-pressed={preset.id === device}
                        className="rounded px-2 py-1.5 text-sm hover:bg-white/15 aria-pressed:bg-cream aria-pressed:text-text motion-safe:transition-colors"
                        onClick={() => onDeviceChange(preset.id)}
                    >
                        {preset.label}
                    </button>
                ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <button type="button" className={actionClass} disabled={!canUndo} onClick={onUndo}
                    aria-label="Undo" title="Undo (Ctrl/⌘+Z)">
                    <FaUndo aria-hidden="true" />
                </button>
                <button type="button" className={actionClass} disabled={!canRedo} onClick={onRedo}
                    aria-label="Redo" title="Redo (Ctrl+Y or Ctrl/⌘+Shift+Z)">
                    <FaRedo aria-hidden="true" />
                </button>
                <button type="button" className={actionClass} disabled={disabled} onClick={onSave}>Save Draft</button>
                <button type="button" className={actionClass} onClick={onPreview}>Preview</button>
                <button type="button" className="rounded bg-cream px-2 py-1.5 text-sm font-medium text-text hover:bg-primary disabled:opacity-50" disabled={disabled} onClick={onPublish}>Publish</button>
                {onRestoreLegacy && <button type="button" className={actionClass} disabled={disabled} onClick={onRestoreLegacy}>Restore browser draft</button>}
                <button type="button" className={actionClass} disabled={disabled} onClick={onExit}>Exit Editor</button>
                <button type="button" className={actionClass} disabled={disabled} onClick={onLogout}>Log out</button>
            </div>
            <p className="basis-full text-xs" role="status">{status}{message && ` · ${message}`}</p>

        </header>
    );
};
