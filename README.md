# Pose Detection using BlazePose

## Overview
This project is a browser-based, real-time human pose detection and visualization tool. It uses **BlazePose** (via MediaPipe) to detect body keypoints from a webcam feed and renders them as an overlay — red dots for keypoints and yellow lines for the skeleton — on a mirrored video canvas.

**Current capability:** pose detection and visualization only. There is no gesture recognition or sign language interpretation implemented in this repository today. Those are long-term goals — see [Future Improvements](#future-improvements-scope-of-gesture-recognition) below for what that would require.

**Technologies used:**
- **p5.js** 0.7.3 (canvas rendering)
- **MediaPipe Tasks Vision** 0.10.35 (`PoseLandmarker`, running in a Web Worker)
- **BlazePose** lite, a pose estimation model with 33 keypoints
- **HTML/CSS** — semantic markup with a dedicated stylesheet (`css/styles.css`), no build tooling

## Features
- **Real-time pose detection**: detects and visualizes BlazePose's 33 body keypoints, including hands and feet, for one person at a time.
- **Private by design**: detection runs in the browser, so the camera's picture never leaves the device.
- **Confidence-based filtering**: keypoints and skeleton segments below a 0.5 confidence score are hidden to reduce visual jitter.
- **Skeleton visualization**: draws lines between detected keypoints.
- **Mirrored video**: the feed is flipped horizontally so it behaves like a front-facing camera.
- **Fits the screen**: the canvas takes the camera's shape, so the picture isn't stretched, and it scales to fit phones held upright or sideways.
- **Loading and error feedback**: an accessible status message below the canvas shows "Loading pose model...", "Waiting for camera access...", or a specific error message (e.g. camera permission denied, no camera found, or the pose model failing to load) instead of failing silently.

## Setup Instructions

1. **Clone the repository:**
   ```
   git clone https://github.com/Umang1023/PoseNet-Position-Detection.git
   ```

2. **Dependencies:**
   None to install. `index.html` loads p5.js from a CDN, and the app downloads MediaPipe and the BlazePose model when it starts.

3. **Run the project:**
   Serve the folder with a local HTTP server rather than opening `index.html` directly by double-clicking it. For example:
   ```
   npx serve .
   ```
   or
   ```
   python -m http.server
   ```
   Then open the printed `localhost` URL in your browser. Serving the project is now required, not merely recommended: `index.html` loads `js/main.js` as a native ES module, and browsers block module scripts from loading over `file://`, so opening the file directly will fail to load the app at all.

4. **Compatibility:**
   Requires a browser with `getUserMedia` (webcam) and `requestVideoFrameCallback` support, which current versions of the major browsers have. Pose detection also needs WebGL 2, which browsers provide when graphics acceleration is on; the page says so if it is missing. If the camera is unavailable or permission is denied, an explanatory message appears in the status area below the canvas, and the canvas itself stays blank.

## Usage
1. Open the served page. While the BlazePose model loads, a "Loading pose model..." message is shown below the canvas.
2. Allow camera access when prompted. The camera is only on while its picture is in use: it opens after the model has loaded, and turns off if something fails.
3. Once ready, red dots appear over detected keypoints (head, shoulders, elbows, wrists, etc.) with a confidence score of at least 0.5.
4. Yellow skeleton lines connect keypoint pairs that both meet that same confidence threshold.
5. If the camera, a library, or the pose model can't be loaded, or the camera is lost while the app is running, an error message appears in the status area below the canvas, and the canvas itself stays blank.

## Running the Tests

```
node --test
```

Run it in the project folder. It needs Node 22.15 or newer and nothing to install. The tests replace the camera and both libraries with stand-ins, so they need no webcam and no internet connection.

## Future Improvements (Scope of Gesture Recognition)
The current project is limited to pose detection and visualization. Extending it toward gesture or sign language recognition would require substantial additional work not yet started, such as:
- **Gesture classification**: interpreting sequences of poses/keypoints as discrete gestures.
- **Sign language interpretation**: recognizing hand shapes and motion patterns, which likely requires a hand/finger-tracking model in addition to BlazePose (its 33 keypoints include only the thumb, index finger, and little finger of each hand).
- **Gesture-based control**: mapping recognized gestures to application or device actions.
- **Assistive technology use cases**: applying the above to communication aids for people with hearing or speech impairments.

These are documented here as direction, not as implemented features.
