export const handleError: (err: unknown) => void = (err) => {
    if (typeof err === "string") {
        console.error(err);
    } else if (err instanceof Error) {
        console.error(err.message);
    }
};

export const fetchJson: (url: string) => Promise<any> = async (url) => {
    const resp = await fetch(url, { method: "GET" });
    if (!resp.ok) { throw new Error(resp.statusText); }
    return await resp.json();
}