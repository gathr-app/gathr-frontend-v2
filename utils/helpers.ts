export const handleError: (err: unknown) => void = (err) => {
    if (typeof err === "string") {
        console.error(err);
    } else if (err instanceof Error) {
        console.error(err.message);
    }
}