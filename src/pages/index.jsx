import { FaTools } from "react-icons/fa";
import { Link } from "react-router-dom";
import { BlossomScene } from "../components/BlossomScene";
import { ProfileCard } from "../components/ProfileCard";
import { homePage, isHomeIntroBlock } from "../data/profile";
import { getBackgroundProps } from "../data/visualEffects";
import { BlockRenderer } from "../components/BlockRenderer";

export const Index = ({ page = homePage, selection }) => {
    const intro = page.blocks.filter(block => isHomeIntroBlock(block.id));
    const content = page.blocks.filter(block => !isHomeIntroBlock(block.id));

    return (
        <div className="space-y-8">
            <section className="landing relative isolate grid overflow-hidden rounded-[2rem] border border-text/15" {...getBackgroundProps(page.background)}>
                <BlossomScene />
                <div className="landing-profile flex flex-col items-end gap-3">
                    <ProfileCard blocks={intro} selection={selection} />
                    <Link
                        to="/dev"
                        inert={Boolean(selection)}
                        className="dev-mode-toggle inline-flex min-h-11 items-center gap-2 rounded-full border border-text/15 px-4 text-sm font-semibold"
                    >
                        <FaTools aria-hidden="true" />
                        Dev Mode
                    </Link>
                </div>
            </section>
            {content.length > 0 && (
                <div className="space-y-6">
                    {content.map(block => <BlockRenderer key={block.id} block={block} selection={selection} />)}
                </div>
            )}
        </div>
    );
};
