/**
 * Stand-ins for everything outside the app: the page, the camera, p5, and
 * MediaPipe. The app's own modules always run for real, so the tests check what
 * the app does rather than how its code is organized.
 */
import { registerHooks } from 'node:module';
import { BLAZEPOSE_33_TOPOLOGY } from '../js/blazePose.js';

const P5_DRAWING_FUNCTIONS = [
    'frameRate', 'background', 'translate', 'scale',
    'fill', 'stroke', 'strokeWeight', 'ellipse', 'line',
];

/** Waits until the app has done all the work it can do right now. */
export function settle() {
    return new Promise((resolve) => setImmediate(resolve));
}

/**
 * Creates the camera's stream.
 * @returns {Object} The stream. `isOn` tells whether the camera is still running.
 *   Call unplug() to lose the camera, which is the only time a browser sends `ended`.
 */
export function createFakeStream() {
    const track = new EventTarget();
    const stream = {
        isOn: true,
        getTracks: () => [track],
        unplug() {
            stream.isOn = false;
            track.dispatchEvent(new Event('ended'));
        },
    };
    track.stop = () => {
        stream.isOn = false;
    };
    return stream;
}

/**
 * Creates the video element that shows the camera.
 * @param {number} [videoWidth] - Width of the camera's frames.
 * @param {number} [videoHeight] - Height of the camera's frames.
 * @returns {Object} The element. Call showFrame() to deliver one camera frame.
 */
export function createFakeVideo(videoWidth = 640, videoHeight = 480) {
    let onNextFrame;

    return {
        videoWidth,
        videoHeight,
        isPlaying: false,
        async play() {
            this.isPlaying = true;
        },
        requestVideoFrameCallback(callback) {
            onNextFrame = callback;
        },
        async showFrame(metadata = { captureTime: 1000, presentationTime: 1005 }) {
            onNextFrame(0, metadata);
            await settle();
        },
    };
}

/**
 * Installs the page: its status line, and the video element the app creates.
 * @param {Object} video - The video element to hand out.
 * @returns {Object} The status line. Its `messages` list every text written to it.
 */
export function installFakePage(video) {
    const status = {
        messages: [],
        isError: false,
        set textContent(message) {
            this.messages.push(message);
        },
        classList: {
            toggle(name, isOn) {
                if (name === 'status--error') status.isError = isOn;
            },
        },
    };

    globalThis.window = globalThis;
    globalThis.document = {
        getElementById: (id) => (id === 'status' ? status : null),
        createElement: () => video,
    };
    return status;
}

/**
 * Installs the camera.
 * @param {Function} [answer] - Receives the app's request, then returns a stream
 *   or throws. Leave it out for a browser without camera support.
 */
export function installFakeCamera(answer) {
    const mediaDevices = answer && { getUserMedia: async (request) => answer(request) };
    Object.defineProperty(navigator, 'mediaDevices', { value: mediaDevices, configurable: true });
}

let installedModel;
globalThis.fakeMediaPipe = {
    FilesetResolver: { forVisionTasks: async (...source) => ({ source }) },
    PoseLandmarker: { createFromOptions: (engine, options) => installedModel.create(engine, options) },
};

// Node can't import from a web address, so MediaPipe's is answered with the stand-in above.
registerHooks({
    resolve: (specifier, context, next) => (specifier.includes('@mediapipe/tasks-vision')
        ? { url: 'data:text/javascript,export const { FilesetResolver, PoseLandmarker } = fakeMediaPipe;', format: 'module', shortCircuit: true }
        : next(specifier, context)),
});

// The real worker file, run here instead of in a thread of its own.
globalThis.self = {};
await import('../js/poseWorker.js');

/**
 * Installs MediaPipe, with a model that loads and detects on command.
 * @returns {Object} Call finishLoading() or failLoading() to end the download,
 *   and replace detect() to choose what the model sees. `settings` holds what
 *   the app asked MediaPipe for. Set `canStart` to false for a worker whose
 *   files can't be downloaded, and `hasWebGL` to false for a browser without it.
 */
export function installFakeBlazePose() {
    const model = { detect: () => [], canStart: true, hasWebGL: true };
    const ready = new Promise((resolve, reject) => {
        model.finishLoading = () => resolve({
            detectForVideo: (image, timeMs) => ({ landmarks: model.detect(image, timeMs) }),
        });
        model.failLoading = (error) => reject(error);
    });
    model.create = (engine, options) => {
        model.settings = { engine, ...options };
        return ready;
    };
    installedModel = model;
    globalThis.OffscreenCanvas = class {
        getContext = (type) => (type === 'webgl2' && model.hasWebGL ? {} : null);
    };

    globalThis.Worker = class {
        constructor(url, options) {
            model.worker = { file: url.pathname.split('/').pop(), ...options };
            self.postMessage = (data) => this.onmessage({ data: structuredClone(data) });
        }

        postMessage(data) {
            if (model.canStart) self.onmessage({ data });
            else this.onerror({});
        }
    };
    globalThis.createImageBitmap = async ({ videoWidth: width, videoHeight: height }) => {
        const image = { width, height, isOpen: true, close: () => { image.isOpen = false; } };
        model.lastImage = image;
        return image;
    };
    return model;
}

/**
 * Installs p5, whose functions the app uses as globals.
 * @returns {Array[]} Every call the app makes, as [name, ...arguments].
 */
export function installFakeP5() {
    const calls = [];
    const record = (name) => (...args) => {
        calls.push([name, ...args]);
    };
    const setSize = (name) => (width, height, ...rest) => {
        calls.push([name, width, height, ...rest]);
        Object.assign(globalThis, { width, height });
    };

    globalThis.p5 = {};
    for (const name of P5_DRAWING_FUNCTIONS) {
        globalThis[name] = record(name);
    }
    globalThis.drawingContext = { drawImage: record('drawImage') };
    globalThis.resizeCanvas = setSize('resizeCanvas');
    globalThis.createCanvas = (width, height) => {
        setSize('createCanvas')(width, height);
        return {
            parent(id) {
                calls.push(['parent', id]);
                return { elt: { setAttribute: record('setAttribute') } };
            },
        };
    };
    return calls;
}

/**
 * Builds one person, as MediaPipe reports them: always with every landmark.
 * @param {Object<string, number[]>} parts - Body parts as [x, y, visibility], from 0 to 1
 *   across the picture. The rest get a visibility of 0.
 * @returns {Object[]} The person's landmarks in MediaPipe's format.
 */
export function person(parts) {
    return BLAZEPOSE_33_TOPOLOGY.landmarkNames.map((name) => {
        const [x, y, visibility] = parts[name] ?? [0, 0, 0];
        return { x, y, z: 0, visibility };
    });
}
