/**
 * Stand-ins for everything outside the app: the page, the camera, p5, and ml5.
 * The app's own modules always run for real, so the tests check what the app
 * does rather than how its code is organized.
 */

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

/**
 * Installs ml5, with a model that loads and detects on command.
 * @returns {Object} Call finishLoading() or failLoading() to end the download,
 *   and replace detect() to choose what the model sees.
 */
export function installFakeMl5() {
    const model = { detect: () => [] };
    const ready = new Promise((resolve, reject) => {
        model.finishLoading = () => resolve({ multiPose: async (video) => model.detect(video) });
        model.failLoading = (error) => reject(error);
    });

    globalThis.ml5 = { poseNet: () => ({ ready }) };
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
 * Builds one ml5 detection.
 * @param {Object<string, number[]>} parts - Body parts as [x, y, confidence], in camera pixels.
 * @returns {Object} A detection in ml5's format.
 */
export function person(parts) {
    const keypoints = Object.entries(parts).map(([part, [x, y, score]]) => ({ part, score, position: { x, y } }));
    return { pose: { keypoints } };
}
