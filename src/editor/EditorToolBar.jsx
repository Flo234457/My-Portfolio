import { FaTools } from "react-icons/fa";
import { Link } from "react-router-dom";
import { devices } from "../data/responsive";

export const EditorToolbar = ({ device, onDeviceChange }) => {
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
            <Link to="/">Exit Editor</Link>

        </header>
    );
};
