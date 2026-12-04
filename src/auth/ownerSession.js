export async function checkOwnerSession(client, session) {
    if (!session) return null;
    const { data, error } = await client.rpc("is_website_owner");
    if (error || data !== true) return null;
    return session;
}

export async function restoreOwnerSession(client) {
    const { data, error } = await client.auth.getSession();
    return error ? null : checkOwnerSession(client, data.session);
}
