import { useEffect, useRef } from "react";
import { animationFields, getAnimationStyle, normalizeEffect } from "../data/visualEffects";

export function useBlockAnimation(settings, replay) {
    const ref = useRef(null);
    const animation = normalizeEffect(animationFields, settings);
    const { preset, trigger, duration, delay, easing, repetitions } = animation;
    const enabled = preset !== "none";

    useEffect(() => {
        const node = ref.current;
        if (!enabled || !node) return;
        let observer;
        function start() {
            node.removeAttribute("data-motion-run");
            void node.offsetWidth;
            node.setAttribute("data-motion-run", "");
        }

        if (replay !== undefined || trigger === "load") {
            start();
        } else if (trigger === "scroll") {
            observer = new IntersectionObserver(entries => {
                if (!entries.some(entry => entry.isIntersecting)) return;
                start();
                observer.disconnect();
            });
            observer.observe(node);
        }

        function finish(event) {
            if (event.target === node && trigger === "hover") node.removeAttribute("data-motion-run");
        }
        node.addEventListener("animationend", finish);
        return () => {
            observer?.disconnect();
            node.removeEventListener("animationend", finish);
            node.removeAttribute("data-motion-run");
        };
    }, [enabled, preset, trigger, duration, delay, easing, repetitions, replay]);

    if (!enabled) return {};
    return { ref, "data-motion-trigger": trigger, style: getAnimationStyle(animation) };
}
