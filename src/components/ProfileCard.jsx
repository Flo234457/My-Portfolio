import { useContext } from "react";
import { BlockRenderer } from "./BlockRenderer";
import { isHiddenAt } from "../data/responsive";
import { BreakpointContext } from "./responsiveContext";

const profileClasses = {
    role: "mb-3 text-sm font-semibold text-secondary",
    name: "profile-name",
    portrait: "profile-portrait w-20 rounded-xl border border-text/15 @min-[40rem]/site-viewport:w-32",
    bio: "max-w-prose leading-relaxed",
    primaryAction: "profile-action bg-text text-cream hover:bg-secondary",
    secondaryAction: "profile-action border border-text/25 bg-white/50 hover:bg-primary",
};

export function ProfileCard({ blocks, selection }) {
    const breakpoint = useContext(BreakpointContext);
    const [role, name, portrait] = blocks;
    const hasProfileHeader = role?.properties?.profileStyle === "role"
        && name?.properties?.profileStyle === "name"
        && portrait?.properties?.profileStyle === "portrait";
    const body = (hasProfileHeader ? blocks.slice(3) : blocks).filter(block => !isHiddenAt(block, breakpoint));
    const showHeader = hasProfileHeader && [role, name, portrait].some(block => !isHiddenAt(block, breakpoint));

    function renderBlock(block) {
        return (
            <BlockRenderer
                block={block}
                selection={selection}
                className={profileClasses[block.properties?.profileStyle]}
            />
        );
    }

    return (
        <article className="profile-card relative z-10 rounded-[1.75rem] border border-text/15 bg-cream p-5 @min-[40rem]/site-viewport:p-8">
            {showHeader && (
                <div className="mb-6 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 @min-[40rem]/site-viewport:gap-6">
                    <div>
                        {renderBlock(role)}
                        {renderBlock(name)}
                    </div>
                    {renderBlock(portrait)}
                </div>
            )}
            <div className="flex flex-wrap items-start gap-x-3 gap-y-7">
                {body.map(block => (
                    <div key={block.id} className={block.type === "button" ? "min-w-0" : "min-w-0 basis-full"}>
                        {renderBlock(block)}
                    </div>
                ))}
            </div>
        </article>
    );
}
