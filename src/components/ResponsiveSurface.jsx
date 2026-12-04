import { useLayoutEffect, useRef, useState } from "react";
import { getBreakpoint } from "../data/responsive";
import { BreakpointContext } from "./responsiveContext";

export function ResponsiveSurface({ className, width, zoom, children }) {
    const surface = useRef(null);
    const [breakpoint, setBreakpoint] = useState(() => getBreakpoint(width ?? 1200));

    useLayoutEffect(() => {
        const node = surface.current;
        const measure = currentWidth => setBreakpoint(getBreakpoint(currentWidth));
        measure(node.clientWidth);
        const observer = new ResizeObserver(([entry]) => measure(entry.contentRect.width));
        observer.observe(node);
        return () => observer.disconnect();
    }, [width]);

    return (
        <BreakpointContext.Provider value={breakpoint}>
            <div ref={surface} className={`site-viewport ${className ?? ""}`} style={width ? { width, zoom } : undefined}>
                {children}
            </div>
        </BreakpointContext.Provider>
    );
}
