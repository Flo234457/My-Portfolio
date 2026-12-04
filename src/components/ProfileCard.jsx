import { FaGithub } from "react-icons/fa";
import { Link } from "react-router-dom";

export function ProfileCard({ profile, preview = false }) {
    return (
        <article className="profile-card relative z-10 rounded-[1.75rem] border border-text/15 bg-cream p-5 sm:p-8">
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:gap-6">
                <div>
                    <p className="mb-3 text-sm font-semibold text-secondary">{profile.role}</p>
                    <h1 className="profile-name">{profile.name}</h1>
                </div>
                <img
                    src={profile.portrait}
                    alt={`Portrait of ${profile.name}`}
                    width="193"
                    height="210"
                    className="w-20 rounded-xl border border-text/15 sm:w-32"
                />
            </div>

            <p className="mt-6 max-w-prose leading-relaxed">{profile.bio}</p>

            <div className="mt-7 flex flex-wrap gap-3" inert={preview}>
                <Link to="/projects" className="profile-action bg-text text-cream hover:bg-secondary">
                    View projects
                </Link>
                <a href={profile.githubUrl} className="profile-action border border-text/25 bg-white/50 hover:bg-primary">
                    <FaGithub aria-hidden="true" />
                    GitHub
                </a>
            </div>
        </article>
    );
}
