import { Index } from "../pages/index";
import { PageContent } from "../pages/PageRenderer";

export function EditorCanvas({ page }) {
    return (
        <section
            aria-label={`Editor canvas: ${page.title}`}
            tabIndex={0}
            className="overflow-auto overscroll-contain p-4 focus-visible:outline-offset-[-4px]"
        >
            <div className="editor-page-preview">
                {page.slug === "" ? <Index preview /> : <PageContent page={page} preview />}
            </div>
        </section>
    );
}
