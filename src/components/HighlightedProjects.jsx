import { useEffect, useRef, useState } from "react";
import { useMediaSource } from "./useMediaSource";

function ProjectPhoto({ photo, className = "" }) {
    const { url } = useMediaSource(photo.mediaId);
    return url ? <img className={className} src={url} alt={photo.alt} /> : <div className={`${className} grid place-items-center bg-sky text-sm text-secondary`}>Photo unavailable</div>;
}

function ProjectDialog({ project, onClose, opener }) {
    const dialog = useRef(null);
    const [activePhoto, setActivePhoto] = useState(0);
    const photos = project.gallery ?? [];

    useEffect(() => {
        const node = dialog.current;
        node.showModal();
        const handleKeyDown = event => {
            if (event.key === "Escape") return;
            const focusable = [...node.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex=\"-1\"])")];
            if (event.key === "Tab" && focusable.length) {
                const first = focusable[0];
                const last = focusable.at(-1);
                if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }
        };
        node.addEventListener("keydown", handleKeyDown);
        return () => node.removeEventListener("keydown", handleKeyDown);
    }, []);

    function close() {
        nodeClose();
        opener?.focus();
    }
    function nodeClose() {
        if (dialog.current?.open) dialog.current.close();
        onClose();
    }

    return (
        <dialog ref={dialog} onClose={() => { onClose(); opener?.focus(); }} aria-labelledby="project-dialog-title"
            className="m-auto max-h-[90vh] w-[min(92vw,54rem)] overflow-auto rounded-2xl border border-text/20 bg-cream p-0 text-text shadow-2xl">
            <article className="space-y-5 p-5 sm:p-8">
                <header className="flex items-start justify-between gap-4">
                    <div><p className="text-sm font-semibold text-secondary">{project.technicalTitle}</p><h2 id="project-dialog-title" className="font-serif text-3xl font-bold">{project.name}</h2></div>
                    <button type="button" className="rounded-lg border border-text/25 px-3 py-2 text-sm font-semibold hover:bg-primary" onClick={close}>Close</button>
                </header>
                <p className="whitespace-pre-line leading-7">{project.overview}</p>
                <section aria-labelledby="project-built-title" className="space-y-2"><h3 id="project-built-title" className="text-lg font-bold">What I built</h3><p className="whitespace-pre-line leading-7">{project.whatIBuilt}</p></section>
                {photos.length > 0 && <section aria-label={`${project.name} photo gallery`} className="space-y-3">
                    <ProjectPhoto photo={photos[activePhoto]} className="max-h-80 w-full rounded-xl object-contain" />
                    {photos[activePhoto].caption && <p className="text-sm text-secondary">{photos[activePhoto].caption}</p>}
                    {photos.length > 1 && <div className="grid grid-cols-4 gap-2">{photos.map((photo, index) => <button key={`${photo.mediaId}-${index}`} type="button" aria-label={`Show photo ${index + 1}`} aria-pressed={index === activePhoto} className="overflow-hidden rounded-lg border border-text/20 aria-pressed:ring-2 aria-pressed:ring-secondary" onClick={() => setActivePhoto(index)}><ProjectPhoto photo={photo} className="aspect-video w-full object-cover" /></button>)}</div>}
                </section>}
            </article>
        </dialog>
    );
}

export function HighlightedProjects({ projects, editing = false }) {
    const [selected, setSelected] = useState(null);
    const [opener, setOpener] = useState(null);
    return <section className="highlighted-projects space-y-4" aria-labelledby="highlighted-projects-title">
        <header><p className="text-sm font-semibold uppercase tracking-[0.18em] text-secondary">Selected work</p><h2 id="highlighted-projects-title" className="font-serif text-2xl font-bold">Highlighted Projects</h2></header>
        <div className="grid gap-3 md:grid-cols-2">{projects.map(project => <button key={project.id} type="button" className="project-card group rounded-xl border border-text/20 bg-cream p-4 text-left shadow-sm hover:-translate-y-0.5 hover:border-secondary focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-secondary" onClick={event => { if (editing) return; setOpener(event.currentTarget); setSelected(project); }}>
            <span className="flex items-start justify-between gap-3"><span><span className="block text-xs font-semibold uppercase tracking-wide text-secondary">{project.technicalTitle}</span><span className="mt-1 block font-serif text-xl font-bold">{project.name}</span></span><span aria-hidden="true" className="text-xl transition-transform group-hover:translate-x-1">↗</span></span>
            <span className="mt-3 flex flex-wrap gap-1.5">{project.tags.map(tag => <span key={tag} className="rounded-full bg-primary px-2 py-1 text-xs font-semibold">{tag}</span>)}</span>
        </button>)}</div>
        {selected && <ProjectDialog project={selected} opener={opener} onClose={() => setSelected(null)} />}
    </section>;
}
