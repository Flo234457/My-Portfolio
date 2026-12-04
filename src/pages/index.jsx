import { BlossomScene } from "../components/BlossomScene";
import { ProfileCard } from "../components/ProfileCard";
import { homePage, isHomeIntroBlock } from "../data/profile";
import { useMediaBackground } from "../components/useMediaSource";
import { BlockRenderer } from "../components/BlockRenderer";
import { OwnerTools } from "../auth/OwnerTools";

export const Index = ({ page = homePage, selection, preview = false }) => {
    const intro = page.blocks.filter(block => isHomeIntroBlock(block.id));
    const content = page.blocks.filter(block => !isHomeIntroBlock(block.id));
    const background = useMediaBackground(page.background);

    return (
        <div className="space-y-8">
            <section className="landing relative isolate grid overflow-hidden rounded-[2rem] border border-text/15" {...background}>
                {!selection && !preview && <OwnerTools />}
                <BlossomScene />
                <div className="landing-profile flex flex-col items-end gap-3">
                    <ProfileCard blocks={intro} selection={selection} />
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
