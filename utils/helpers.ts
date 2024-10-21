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
};

export const getBase64FromUrl: (imageUrl: string) => Promise<string> = async (imageUrl) => {
  try {
    const response = await fetch(imageUrl);
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result);
        } else {
          reject(`Received unexpected type: ${typeof reader.result}`)
        }
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    return "";
  }
};