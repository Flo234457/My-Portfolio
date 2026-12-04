import { useEffect, useRef, useState } from "react";

let scriptLoad;

function loadTurnstile() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (!scriptLoad) {
        scriptLoad = new Promise((resolve, reject) => {
            const script = document.createElement("script");
            const timer = setTimeout(fail, 10_000);
            function fail() {
                clearTimeout(timer);
                script.remove();
                reject(new Error("Could not load the security check"));
            }
            script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
            script.async = true;
            script.onerror = fail;
            script.onload = () => {
                if (!window.turnstile) return fail();
                clearTimeout(timer);
                resolve(window.turnstile);
            };
            document.head.append(script);
        }).catch(error => {
            scriptLoad = undefined;
            throw error;
        });
    }
    return scriptLoad;
}

export function TurnstileWidget({ siteKey, onToken }) {
    const container = useRef(null);
    const [state, setState] = useState("checking");
    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        let api;
        let widgetId;
        function settle(status, token = "") {
            if (!active) return;
            setState(status);
            onToken(token);
        }
        void loadTurnstile().then(turnstile => {
            if (!active) return;
            api = turnstile;
            widgetId = api.render(container.current, {
                sitekey: siteKey,
                action: "owner_otp",
                theme: "light",
                size: "compact",
                appearance: "interaction-only",
                "response-field": false,
                retry: "never",
                "refresh-expired": "never",
                callback: token => settle("ready", token),
                "error-callback": () => { settle("error"); return true; },
                "expired-callback": () => settle("expired"),
                "timeout-callback": () => settle("expired"),
                "unsupported-callback": () => settle("error"),
            });
        }).catch(() => settle("error"));
        return () => {
            active = false;
            if (widgetId !== undefined) api.remove(widgetId);
        };
    }, [siteKey, onToken, attempt]);

    const failure = state === "error" || state === "expired";
    return (
        <div className="space-y-2 text-sm">
            <div ref={container} />
            {state === "checking" && <p role="status">Waiting for the security check.</p>}
            {state === "ready" && <p className="sr-only" role="status">Security check complete. You can request a code.</p>}
            {failure && (
                <>
                    <p role="alert">{state === "expired" ? "The security check expired." : "The security check is unavailable."}</p>
                    <button type="button" className="rounded px-2 py-1 underline" onClick={() => {
                        setState("checking");
                        setAttempt(value => value + 1);
                    }}>Retry security check</button>
                </>
            )}
        </div>
    );
}
