/** Runs the globe off the page's own thread, see lib/globeView.ts. */
import { Globe } from "@/lib/globe";
import type { FromGlobe, ToGlobe } from "@/lib/globeView";

const port = globalThis as unknown as {
  onmessage: ((event: MessageEvent<ToGlobe>) => void) | null;
  postMessage: (message: FromGlobe) => void;
};
let globe: Globe | null = null;

port.onmessage = ({ data }) => {
  if (data.name !== "start") {
    globe?.[data.name](...(data.args as [never, never, never, never, never, never]));
    return;
  }
  const [canvas, setup] = data.args;
  // Opening the canvas can take seconds on a weak computer.
  port.postMessage({ name: "alive", args: [] });
  try {
    globe = new Globe(
      canvas,
      {
        onTap: (...args) => port.postMessage({ name: "onTap", args }),
        onHover: (...args) => port.postMessage({ name: "onHover", args }),
        onReady: (...args) => port.postMessage({ name: "onReady", args }),
        onExplore: (...args) => port.postMessage({ name: "onExplore", args }),
        onCatch: (...args) => port.postMessage({ name: "onCatch", args }),
        onSharpness: (...args) => port.postMessage({ name: "onSharpness", args }),
      },
      setup,
    );
    port.postMessage({ name: "started", args: [] });
  } catch {
    port.postMessage({ name: "failed", args: [] });
  }
};
