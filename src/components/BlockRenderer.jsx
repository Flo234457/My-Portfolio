import { FaGithub } from "react-icons/fa";
export const BlockRenderer = ({ block, preview = false }) => {

    switch (block.type) {

        case "heading":
            return (
                <h1 className="text-4xl font-bold">
                    {block.content}
                </h1>
            );

        case "paragraph":
            return (
                <p className="text-lg">
                    {block.content}
                </p>
            );

        case "button":
            return (
        <a href={block.href} inert={preview}
           className="inline-flex items-center gap-2
                      bg-primary px-6 py-3 rounded-lg">

            {block.icon === "github" && <FaGithub />}

            {block.content}
        </a>
    );

        default:
            return null;
    }
};
