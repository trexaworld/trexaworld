import { inTime } from "@/lib/inTime";
import {
  Globe,
  type GlobeHandlers,
  type GlobeInput,
  type GlobeSetup,
} from "@/lib/globe";

type Controls = Pick<
  Globe,
  | "setTheme"
  | "setHeat"
  | "setPadding"
  | "setHidden"
  | "setPaused"
  | "setSize"
  | "select"
  | "flyToCountry"
  | "goHome"
  | "zoomBy"
  | "strike"
  | "setAmmo"
  | "arrive"
  | "setFires"
  | "setRevellers"
  | "celebrate"
  | "endCelebration"
  | "input"
  | "beat"
  | "load"
>;
type Message<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => void
    ? { name: K; args: A }
    : never;
}[keyof T];

export type ToGlobe =
  | Message<Controls>
  | { name: "start"; args: [OffscreenCanvas, GlobeSetup] };
export type FromGlobe =
  | Message<GlobeHandlers>
  | { name: "alive" | "started" | "failed"; args: [] };

const SHARPNESS_KEY = "ms_sharpness_v1";
/** Then it may try again: maybe the phone was only hot that day. */
const SHARPNESS_KEPT_MS = 3 * 86_400_000;

/** A slow phone starts out smooth the next time, not only after stuttering. */
function readSharpness(): number | null {
  try {
    const [ratio, at] = (window.localStorage.getItem(SHARPNESS_KEY) ?? "").split(" ").map(Number);
    return ratio && at && Date.now() - at < SHARPNESS_KEPT_MS ? ratio : null;
  } catch {
    return null;
  }
}

function saveSharpness(ratio: number) {
  try {
    window.localStorage.setItem(SHARPNESS_KEY, `${ratio} ${Date.now()}`);
  } catch {
    // Private mode: it finds out again.
  }
}

/** How often a globe that keeps its own time hears when the screen draws. */
const BEAT_MS = 500;
/** A worker that has not said a word by then never will. */
const START_MS = 5_000;
/** One that did is only slow: starting over on the page would take as long again. */
const SLOW_START_MS = 20_000;
/** Those that broke, maybe before anybody was there to listen. */
const broken = new WeakSet<Worker>();
/** Said again to the globe that takes over from a worker that failed. */
const LASTING = new Set<ToGlobe["name"]>([
  "setAmmo",
  "setTheme",
  "setHeat",
  "setFires",
  "setRevellers",
  "setPadding",
  "setHidden",
  "select",
  "goHome",
]);

function startWorker(): Worker | null {
  if (
    typeof window === "undefined" ||
    typeof Worker === "undefined" ||
    typeof OffscreenCanvas === "undefined" ||
    !("transferControlToOffscreen" in HTMLCanvasElement.prototype)
  ) {
    return null;
  }
  try {
    const worker = new Worker(new URL("./globe.worker.ts", import.meta.url), {
      type: "module",
    });
    worker.addEventListener("error", () => broken.add(worker));
    return worker;
  } catch {
    return null;
  }
}

// Started with the script, before React has rendered anything.
let warmWorker = startWorker();

/** For the first word of the answer; the map itself gets three times as long. */
const LOAD_LIMIT_MS = 15_000;

/**
 * The page's side of the globe. The globe draws in a worker, so nothing the page
 * does makes it stutter, and an iPhone in Low Power Mode, which halves the frames
 * of a page, leaves it all of them. Older browsers draw it on the page.
 */
export class GlobeView {
  private canvas!: HTMLCanvasElement;
  private worker: Worker | null = null;
  private globe: Globe | null = null;
  private startTimer = 0;
  private beatTimer = 0;
  private isCovered = false;
  private hasTouched = false;
  private readonly lasting = new Map<ToGlobe["name"], ToGlobe>();
  private readonly abort = new AbortController();
  private readonly resizer = new ResizeObserver(() => this.measure());

  constructor(
    private readonly host: HTMLElement,
    private readonly handlers: Omit<GlobeHandlers, "onSharpness">,
    private readonly dataUrl: string,
  ) {
    this.addCanvas();
    this.resizer.observe(host);
    document.addEventListener("visibilitychange", () => this.updatePaused(), {
      signal: this.abort.signal,
    });
    const worker = warmWorker ?? startWorker();
    warmWorker = null;
    if (worker && !broken.has(worker)) this.startIn(worker);
    else this.startHere();
  }

  destroy() {
    this.abort.abort();
    this.resizer.disconnect();
    this.stopWorker();
    this.globe?.destroy();
    this.canvas.remove();
  }

  // -- controls

  setTheme(...args: Parameters<Globe["setTheme"]>) {
    this.send({ name: "setTheme", args });
  }
  setHeat(...args: Parameters<Globe["setHeat"]>) {
    this.send({ name: "setHeat", args });
  }
  setPadding(...args: Parameters<Globe["setPadding"]>) {
    this.send({ name: "setPadding", args });
  }
  setHidden(...args: Parameters<Globe["setHidden"]>) {
    this.send({ name: "setHidden", args });
  }
  select(...args: Parameters<Globe["select"]>) {
    this.send({ name: "select", args });
  }
  flyToCountry(...args: Parameters<Globe["flyToCountry"]>) {
    this.send({ name: "flyToCountry", args });
  }
  goHome(...args: Parameters<Globe["goHome"]>) {
    this.send({ name: "goHome", args });
  }
  zoomBy(...args: Parameters<Globe["zoomBy"]>) {
    this.send({ name: "zoomBy", args });
  }
  strike(...args: Parameters<Globe["strike"]>) {
    this.send({ name: "strike", args });
  }
  setAmmo(...args: Parameters<Globe["setAmmo"]>) {
    this.send({ name: "setAmmo", args });
  }
  setRevellers(...args: Parameters<Globe["setRevellers"]>) {
    this.send({ name: "setRevellers", args });
  }
  setFires(...args: Parameters<Globe["setFires"]>) {
    this.send({ name: "setFires", args });
  }
  arrive() {
    this.send({ name: "arrive", args: [] });
  }
  celebrate(...args: Parameters<Globe["celebrate"]>) {
    this.send({ name: "celebrate", args });
  }
  endCelebration(...args: Parameters<Globe["endCelebration"]>) {
    this.send({ name: "endCelebration", args });
  }
  /** Stops drawing while a page covers the globe, and leaves the phone to it. */
  setPaused(isCovered: boolean) {
    this.isCovered = isCovered;
    this.updatePaused();
  }

  /** True once someone has put a finger or the mouse on the globe. */
  get isTouched() {
    return this.hasTouched;
  }

  // -- where it runs

  private startIn(worker: Worker) {
    this.worker = worker;
    const giveUp = () => {
      if (this.worker !== worker) return;
      this.stopWorker();
      // A canvas that was given away never comes back.
      this.canvas.remove();
      this.addCanvas();
      this.startHere();
    };
    worker.onerror = giveUp;
    worker.onmessage = ({ data }: MessageEvent<FromGlobe>) => {
      if (data.name === "failed") giveUp();
      else if (data.name === "started") window.clearTimeout(this.startTimer);
      else if (data.name === "alive") {
        window.clearTimeout(this.startTimer);
        this.startTimer = window.setTimeout(giveUp, SLOW_START_MS);
      } else this.receive(data as Message<GlobeHandlers>);
    };
    this.startTimer = window.setTimeout(giveUp, START_MS);
    const canvas = this.canvas.transferControlToOffscreen();
    // Only Safari has these events, and only its workers need their own pace.
    const isSelfPaced = "GestureEvent" in window;
    const start: ToGlobe = { name: "start", args: [canvas, this.setup(isSelfPaced)] };
    worker.postMessage(start, [canvas]);
    if (isSelfPaced) this.beatTimer = window.setInterval(() => this.beat(), BEAT_MS);
    this.updatePaused();
    void this.load();
  }

  private beat() {
    if (this.isCovered || document.visibilityState !== "visible") return;
    requestAnimationFrame((time) => {
      this.worker?.postMessage({ name: "beat", args: [performance.timeOrigin + time] } satisfies ToGlobe);
    });
  }

  private startHere() {
    try {
      this.globe = new Globe(
        this.canvas,
        {
          onTap: (...args) => this.receive({ name: "onTap", args }),
          onHover: (...args) => this.receive({ name: "onHover", args }),
          onReady: (...args) => this.receive({ name: "onReady", args }),
          onExplore: (...args) => this.receive({ name: "onExplore", args }),
          onCatch: (...args) => this.receive({ name: "onCatch", args }),
          onSharpness: (...args) => this.receive({ name: "onSharpness", args }),
        },
        this.setup(false),
      );
    } catch {
      // No WebGL: the country list still does everything the globe does.
      return;
    }
    this.updatePaused();
    for (const message of this.lasting.values()) this.send(message);
    void this.load();
  }

  private stopWorker() {
    window.clearTimeout(this.startTimer);
    this.worker?.terminate();
    this.worker = null;
    window.clearInterval(this.beatTimer);
  }

  private setup(isSelfPaced: boolean): GlobeSetup {
    return {
      width: this.host.clientWidth,
      height: this.host.clientHeight,
      pixelRatio: window.devicePixelRatio || 1,
      isPhone: window.matchMedia("(pointer: coarse)").matches,
      isStill: window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      isSelfPaced,
      sharpness: readSharpness(),
    };
  }

  private async load() {
    // Without it there is no world at all, so it is worth asking until it comes.
    for (let pause = 1_000; ; pause = Math.min(pause * 2, 10_000)) {
      try {
        const response = await inTime(
          fetch(this.dataUrl, { signal: this.abort.signal }),
          LOAD_LIMIT_MS,
        );
        if (!response.ok) throw new Error(`Globe data: ${response.status}`);
        const buffer = await inTime(response.arrayBuffer(), LOAD_LIMIT_MS * 3);
        this.send({ name: "load", args: [buffer] }, [buffer]);
        return;
      } catch (error) {
        if (this.abort.signal.aborted) return;
        console.warn(error);
      }
      await new Promise((resolve) => window.setTimeout(resolve, pause));
      if (this.abort.signal.aborted) return;
    }
  }

  private send(message: ToGlobe, transfer: Transferable[] = []) {
    if (LASTING.has(message.name)) this.lasting.set(message.name, message);
    if (this.worker) this.worker.postMessage(message, transfer);
    else if (message.name !== "start") {
      this.globe?.[message.name](...(message.args as [never, never, never, never, never, never]));
    }
  }

  private receive({ name, args }: Message<GlobeHandlers>) {
    if (this.abort.signal.aborted) return;
    if (name === "onSharpness") {
      saveSharpness(args[0]);
      return;
    }
    if (name === "onHover") this.canvas.style.cursor = args[0] ? "pointer" : "";
    this.handlers[name](...(args as [never, never, never]));
  }

  // -- the page

  private measure() {
    this.send({
      name: "setSize",
      args: [this.host.clientWidth, this.host.clientHeight, window.devicePixelRatio || 1],
    });
  }

  /** A worker would go on drawing for a page nobody sees. */
  private updatePaused() {
    this.send({
      name: "setPaused",
      args: [this.isCovered || document.visibilityState !== "visible"],
    });
  }

  private addCanvas() {
    const canvas = document.createElement("canvas");
    canvas.className = "block h-full w-full touch-none select-none";
    this.canvas = canvas;
    this.host.append(canvas);

    const passive = { signal: this.abort.signal, passive: true };
    const active = { signal: this.abort.signal, passive: false };
    const forward = (event: PointerEvent | WheelEvent) => {
      const { type, button, clientX, clientY, timeStamp, ctrlKey } = event;
      const pointer = event as PointerEvent;
      const wheel = event as WheelEvent;
      const input: GlobeInput = {
        type,
        button,
        clientX,
        clientY,
        timeStamp,
        ctrlKey,
        pointerId: pointer.pointerId ?? 0,
        pointerType: pointer.pointerType ?? "",
        isPrimary: pointer.isPrimary ?? true,
        deltaY: wheel.deltaY ?? 0,
        deltaMode: wheel.deltaMode ?? 0,
      };
      this.send({ name: "input", args: [input] });
    };
    canvas.addEventListener(
      "pointerdown",
      (event) => {
        this.hasTouched = true;
        try {
          canvas.setPointerCapture(event.pointerId);
        } catch {
          // The pointer is already gone.
        }
        forward(event);
      },
      passive,
    );
    for (const type of ["pointermove", "pointerup", "pointercancel", "pointerleave"] as const) {
      canvas.addEventListener(type, forward, passive);
    }
    canvas.addEventListener(
      "wheel",
      (event) => {
        event.preventDefault();
        forward(event);
      },
      active,
    );
    // A tap can bring buttons up under the finger. The click a phone sends right
    // after it would then press one of them.
    canvas.addEventListener("touchend", (e) => e.preventDefault(), active);
    // Or an app that shows the site would scroll its own page along.
    canvas.addEventListener(
      "touchmove",
      (e) => {
        if (e.cancelable) e.preventDefault();
      },
      active,
    );
    // Safari would otherwise zoom the whole page on a pinch.
    canvas.addEventListener("gesturestart", (e) => e.preventDefault(), active);
  }
}
