import { useEffect } from "react";
import { useParams } from "react-router-dom";
import { findPublicPage } from "../data/pages";
import { profileName } from "../data/profile";
import { BlockRenderer } from "../components/BlockRenderer";
import { Index } from "./index";
import { getBackgroundProps } from "../data/visualEffects";

export const PageRenderer = () => {
    const { slug } = useParams();

    const page = findPublicPage(slug);
    const title = page?.slug === "" ? `${profileName} | ${page.title === "Home" ? "Portfolio" : page.title}`
        : `${page?.title ?? "Page not found"} | ${profileName}`;
    const description = page?.description ?? "";

    useEffect(() => {
        const previousTitle = document.title;
        const meta = document.querySelector('meta[name="description"]');
        const previousDescription = meta?.content;
        document.title = title;
        if (meta) meta.content = description;
        return () => {
            document.title = previousTitle;
            if (meta) meta.content = previousDescription;
        };
    }, [title, description]);

    if (!page) {
        return <h1>404 - Page not found</h1>;
    }

    return page.slug === "" ? <Index page={page} /> : <PageContent page={page} />;
};

export function PageContent({ page, selection }) {
    return (
        <section className="bg-cream rounded-2xl p-8 space-y-6" {...getBackgroundProps(page.background)}>
            {page.blocks.map(block => (
                <BlockRenderer key={block.id} block={block} selection={selection} />
            ))}
        </section>
    );
}
