import { FaTools } from "react-icons/fa";
import { Link } from "react-router-dom";
import { BlossomScene } from "../components/BlossomScene";
import { ProfileCard } from "../components/ProfileCard";
import { profile } from "../data/profile";

export const Index = ({ preview = false }) => {
    return (
        <section className="landing relative isolate grid overflow-hidden rounded-[2rem] border border-text/15">
            <BlossomScene />
            <div className="landing-profile flex flex-col items-end gap-3">
                <ProfileCard profile={profile} preview={preview} />
                <Link
                    to="/dev"
                    inert={preview}
                    className="dev-mode-toggle inline-flex min-h-11 items-center gap-2 rounded-full border border-text/15 px-4 text-sm font-semibold"
                >
                    <FaTools aria-hidden="true" />
                    Dev Mode
                </Link>
            </div>
        </section>
    );
};
