import { useParams } from "react-router-dom";
import { pages } from "../data/pages";
import { BlockRenderer } from "../components/BlockRenderer";

export const PageRenderer = () => {
    const { slug } = useParams();

    const page = pages.find(p => p.slug === slug);
    if (!page) {
        return <h1>404 - Page not found</h1>;
    }

    return <PageContent page={page} />;
};

export function PageContent({ page, preview = false }) {
    return (
        <section className="bg-cream rounded-2xl p-8 space-y-6">
            {page.blocks.map(block => (
                <BlockRenderer key={block.id} block={block} preview={preview} />
            ))}
        </section>
    );
}
