import { useEffect, useRef, useState } from "react";
import { FaTools } from "react-icons/fa";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "./authContext";
import { TurnstileWidget } from "./TurnstileWidget";

const turnstileSiteKey = import.meta.env.VITE_TURNSTILE_SITE_KEY?.trim();

export function OwnerTools() {
    const { checking, session, configured, requestCode, verifyCode } = useAuth();
    const location = useLocation();
    const navigate = useNavigate();
    const dialog = useRef(null);
    const [open, setOpen] = useState(Boolean(location.state?.ownerSignIn));
    const [challenge, setChallenge] = useState("");
    const [code, setCode] = useState("");
    const [busy, setBusy] = useState(false);
    const [requestingCode, setRequestingCode] = useState(false);
    const [error, setError] = useState("");
    const [deadline, setDeadline] = useState(0);
    const [seconds, setSeconds] = useState(0);
    const [turnstileToken, setTurnstileToken] = useState("");
    const [widgetAttempt, setWidgetAttempt] = useState(0);

    useEffect(() => {
        if (open && !dialog.current.open) dialog.current.showModal();
        if (!open && dialog.current.open) dialog.current.close();
    }, [open]);

    useEffect(() => {
        if (!deadline) return;
        const timer = setInterval(() => {
            const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
            setSeconds(remaining);
            if (!remaining) clearInterval(timer);
        }, 250);
        return () => clearInterval(timer);
    }, [deadline]);

    function countdown(value) {
        setSeconds(value);
        setDeadline(Date.now() + value * 1000);
    }

    function close() {
        setOpen(false);
        setTurnstileToken("");
        if (location.state?.ownerSignIn) navigate("/", { replace: true });
    }

    async function request() {
        if (!turnstileToken || busy || seconds > 0) return;
        setBusy(true);
        setRequestingCode(true);
        setError("");
        try {
            const result = await requestCode(turnstileToken);
            setChallenge(result.challenge);
            setCode("");
            countdown(Math.max(60, result.retryAfter || 0));
        } catch (failure) {
            if (failure.retryAfter) countdown(failure.retryAfter);
            setError(failure.name === "TimeoutError" ? "The request timed out. Check your inbox before trying again." : failure.message);
        } finally {
            setTurnstileToken("");
            setWidgetAttempt(value => value + 1);
            setRequestingCode(false);
            setBusy(false);
        }
    }

    async function verify(event) {
        event.preventDefault();
        setBusy(true);
        setError("");
        try {
            await verifyCode(challenge, code);
            navigate("/dev", { replace: true });
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <button type="button" aria-label="Owner tools" title="Owner tools" disabled={checking}
                className="absolute top-3 right-3 z-20 grid size-10 place-items-center rounded-full border border-text/20 bg-cream text-text hover:bg-primary disabled:opacity-50"
                onClick={() => session ? navigate("/dev") : setOpen(true)}>
                <FaTools aria-hidden="true" />
            </button>
            <dialog ref={dialog} onClose={close} aria-labelledby="owner-signin-title"
                className="m-auto w-[min(90%,24rem)] rounded-2xl bg-cream p-5 text-text shadow-xl backdrop:bg-black/40">
                <header className="mb-4 flex items-center justify-between gap-2">
                    <h2 id="owner-signin-title" className="text-lg font-semibold">Owner sign-in</h2>
                    <button type="button" className="rounded px-2 py-1 hover:bg-primary" onClick={close}>Close</button>
                </header>
                {configured ? (
                    <form className="space-y-3" onSubmit={verify}>
                        <p className="text-sm">{challenge ? "Enter the code sent to the owner’s inbox." : "Request a code to sign in as the site owner."}</p>
                        {challenge && (
                            <label className="block space-y-1 text-sm">
                                <span>Verification code</span>
                                <input name="otp" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
                                    className="w-full rounded-md border border-text/25 bg-white p-2 tracking-widest"
                                    value={code} onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
                            </label>
                        )}
                        {error && <p className="text-sm text-red-800" role="alert">{error}</p>}
                        {requestingCode && <p className="text-sm" role="status">Requesting a sign-in code.</p>}
                        {open && seconds === 0 && (turnstileSiteKey
                            ? <TurnstileWidget key={widgetAttempt} siteKey={turnstileSiteKey} onToken={setTurnstileToken} />
                            : <p className="text-sm" role="status">The security check has not been configured.</p>)}
                        <div className="flex flex-wrap gap-2">
                            <button type="button" onClick={request} disabled={busy || seconds > 0 || !turnstileToken}
                                className="rounded-md border border-text/25 px-3 py-2 text-sm disabled:opacity-50">
                                {seconds > 0 ? `Resend in ${seconds}s` : challenge ? "Resend code" : "Send code"}
                            </button>
                            {challenge && <button type="submit" disabled={busy || code.length !== 6}
                                className="rounded-md bg-text px-3 py-2 text-sm text-cream disabled:opacity-50">Verify</button>}
                        </div>
                    </form>
                ) : <p className="text-sm">Owner sign-in has not been configured.</p>}
            </dialog>
        </>
    );
}
