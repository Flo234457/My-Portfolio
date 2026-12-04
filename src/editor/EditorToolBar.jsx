import { FaTools } from "react-icons/fa";
import { Link } from "react-router-dom";

export const EditorToolbar = () => {
    return (
        <header className="bg-text text-cream p-4 flex
                           items-center justify-between">

            <div className="flex items-center gap-3">
                <FaTools />
                <h1 className="font-bold">Dev Mode</h1>
            </div>

            <Link to="/">Exit Editor</Link>

        </header>
    );
};