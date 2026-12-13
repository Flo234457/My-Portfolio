import { useState } from "react";
import { PropertySection } from "./PropertySection";

const fieldClass = "w-full rounded-md border border-text/25 bg-white p-2 text-sm";
const actionClass = "rounded border border-text/25 px-2 py-1 text-xs hover:bg-primary/60";

function Field({ label, value, onChange, multiline = false }) {
    const Input = multiline ? "textarea" : "input";
    return <label className="block space-y-1"><span className="text-xs font-medium">{label}</span><Input className={fieldClass} value={value} onChange={event => onChange(event.target.value)} rows={multiline ? 4 : undefined} /></label>;
}

export function HighlightedProjectsControls({ block, onChange, onChooseMedia }) {
    const projects = block.properties.projects ?? [];
    const [expanded, setExpanded] = useState(projects[0]?.id ?? null);
    function updateProject(id, patch) { onChange({ properties: { projects: projects.map(project => project.id === id ? { ...project, ...patch } : project) } }); }
    function updateGallery(project, gallery) { updateProject(project.id, { gallery }); }
    return <PropertySection title="Highlighted projects" initiallyOpen>
        {projects.map((project, index) => <details key={project.id} open={expanded === project.id} onToggle={event => event.currentTarget.open && setExpanded(project.id)} className="space-y-2 border-b border-text/15 pb-3">
            <summary className="cursor-pointer text-sm font-semibold">{project.name || "Unnamed project"}</summary>
            <div className="space-y-2 pt-2">
                <Field label="Technical title" value={project.technicalTitle} onChange={value => updateProject(project.id, { technicalTitle: value })} />
                <Field label="Project name" value={project.name} onChange={value => updateProject(project.id, { name: value })} />
                <Field label="Tags (comma separated)" value={project.tags.join(", ")} onChange={value => updateProject(project.id, { tags: value.split(",").map(tag => tag.trim()).filter(Boolean) })} />
                <Field label="Overview" multiline value={project.overview} onChange={value => updateProject(project.id, { overview: value })} />
                <Field label="What I built" multiline value={project.whatIBuilt} onChange={value => updateProject(project.id, { whatIBuilt: value })} />
                <div className="space-y-2"><p className="text-xs font-medium">Photos</p>{project.gallery.map((photo, photoIndex) => <div key={`${photo.mediaId}-${photoIndex}`} className="space-y-1 rounded border border-text/15 p-2"><p className="truncate text-xs text-secondary">Photo {photoIndex + 1}</p><Field label="Alt text" value={photo.alt} onChange={value => updateGallery(project, project.gallery.map((item, i) => i === photoIndex ? { ...item, alt: value } : item))} /><Field label="Caption (optional)" value={photo.caption} onChange={value => updateGallery(project, project.gallery.map((item, i) => i === photoIndex ? { ...item, caption: value } : item))} /><div className="flex flex-wrap gap-1"><button type="button" className={actionClass} disabled={photoIndex === 0} onClick={() => { const next = [...project.gallery]; [next[photoIndex - 1], next[photoIndex]] = [next[photoIndex], next[photoIndex - 1]]; updateGallery(project, next); }}>Move up</button><button type="button" className={actionClass} disabled={photoIndex === project.gallery.length - 1} onClick={() => { const next = [...project.gallery]; [next[photoIndex], next[photoIndex + 1]] = [next[photoIndex + 1], next[photoIndex]]; updateGallery(project, next); }}>Move down</button><button type="button" className={actionClass} onClick={() => updateGallery(project, project.gallery.filter((_, i) => i !== photoIndex))}>Remove</button></div></div>)}</div>
                <button type="button" className={actionClass} onClick={() => onChooseMedia({ kind: "project-gallery", projectId: project.id })}>Add photo from Media Library</button>
                {index > 0 && <button type="button" className={`${actionClass} ml-1`} onClick={() => { const next = [...projects]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; onChange({ properties: { projects: next } }); }}>Move card up</button>}
            </div>
        </details>)}
    </PropertySection>;
}
