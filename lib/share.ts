/** Opens X with a ready-made post. The visitor still presses Post. */
export function postOnX(text: string, path = "/") {
  const params = new URLSearchParams({
    text,
    url: new URL(path, window.location.origin).toString(),
  });
  window.open(
    `https://x.com/intent/post?${params}`,
    "_blank",
    "noopener,noreferrer",
  );
}
