import { useEffect, useState } from "react";
import { AuthContext } from "./authContext";
import { checkOwnerSession, restoreOwnerSession } from "./ownerSession";
import { ownerAuthRequest, supabase } from "./supabaseClient";

export function AuthProvider({ children }) {
    const [access, setAccess] = useState({ checking: Boolean(supabase), session: null });

    useEffect(() => {
        if (!supabase) return;
        let sequence = 0;
        let active = true;
        const apply = (id, session) => {
            if (active && id === sequence) setAccess({ checking: false, session });
        };
        const initial = ++sequence;
        void restoreOwnerSession(supabase).then(session => apply(initial, session), () => apply(initial, null));
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
            if (event === "INITIAL_SESSION") return;
            const id = ++sequence;
            if (!session) {
                apply(id, null);
                return;
            }
            // Supabase auth callbacks run inside its session lock.
            setTimeout(() => {
                if (!active || id !== sequence) return;
                void checkOwnerSession(supabase, session).then(owner => apply(id, owner), () => apply(id, null));
            }, 0);
        });
        return () => {
            active = false;
            subscription.unsubscribe();
        };
    }, []);

    async function verifyCode(challenge, code) {
        const tokens = await ownerAuthRequest({ action: "verify", challenge, code });
        const { data, error } = await supabase.auth.setSession({ access_token: tokens.access_token, refresh_token: tokens.refresh_token });
        if (error || !await checkOwnerSession(supabase, data.session)) {
            await supabase.auth.signOut({ scope: "local" });
            throw new Error("Could not establish an owner session.");
        }
        setAccess({ checking: false, session: data.session });
    }

    async function logout() {
        const revoked = await supabase.rpc("revoke_owner_session");
        if (revoked.error) throw new Error("Could not revoke the owner session. Please try again.");
        const { error } = await supabase.auth.signOut({ scope: "local" });
        setAccess({ checking: false, session: null });
        if (error) throw new Error("Owner access was revoked. Supabase could not clear the browser session.");
    }

    return (
        <AuthContext.Provider value={{
            ...access,
            configured: Boolean(supabase),
            requestCode: turnstileToken => ownerAuthRequest({ action: "request", turnstileToken }),
            verifyCode,
            logout,
        }}>
            {children}
        </AuthContext.Provider>
    );
}
