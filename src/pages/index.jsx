import { FaTools } from "react-icons/fa";
import { BlossomScene } from "../components/BlossomScene";
import { ProfileCard } from "../components/ProfileCard";
import { profile } from "../data/profile";

export const Index = ({ editMode, onToggleEditMode }) => {
    return (
        <section className="landing relative isolate grid overflow-hidden rounded-[2rem] border border-text/15">
            <BlossomScene />
            <div className="landing-profile flex flex-col items-end gap-3">
                <ProfileCard profile={profile} />
                <button
                    type="button"
                    onClick={onToggleEditMode}
                    className="dev-mode-toggle inline-flex min-h-11 items-center gap-2 rounded-full border border-text/15 px-4 text-sm font-semibold"
                    aria-label="Toggle Dev Mode"
                    aria-pressed={editMode}
                >
                    <FaTools aria-hidden="true" />
                    Dev Mode
                </button>
            </div>
        </section>
    );
};
