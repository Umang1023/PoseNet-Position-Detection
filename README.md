# Pose Detection using PoseNet

## Overview
This project is a browser-based, real-time human pose detection and visualization tool. It uses **PoseNet** (via ml5.js) to detect body keypoints from a webcam feed and renders them as an overlay — red dots for keypoints and yellow lines for the skeleton — on a mirrored video canvas.

**Current capability:** pose detection and visualization only. There is no gesture recognition or sign language interpretation implemented in this repository today. Those are long-term goals — see [Future Improvements](#future-improvements-scope-of-gesture-recognition) below for what that would require.

**Technologies used:**
- **p5.js** 0.7.3 (canvas rendering, webcam capture)
- **ml5.js** 0.2.3 (`ml5.poseNet`, wrapping TensorFlow.js PoseNet)
- **PoseNet** — 17-keypoint pose estimation model
- **HTML** — single static page, no CSS or build tooling

## Features
- **Real-time pose detection**: detects and visualizes PoseNet's 17 body keypoints.
- **Confidence-based filtering**: keypoints and skeleton segments below a 0.5 confidence score are hidden to reduce visual jitter.
- **Skeleton visualization**: draws lines between detected keypoints.
- **Mirrored video**: the feed is flipped horizontally so it behaves like a front-facing camera.
- **Loading and error feedback**: the canvas shows "Waiting for camera access...", "Loading pose model...", or a specific error message (e.g. camera permission denied, or camera unsupported in this browser) instead of failing silently.

## Setup Instructions

1. **Clone the repository:**
   ```
   git clone https://github.com/Umang1023/PoseNet-Position-Detection.git
   ```

2. **Dependencies:**
   p5.js, p5.dom, and ml5.js are loaded via CDN links in `index.html` — no local install is required.

3. **Run the project:**
   Serve the folder with a local HTTP server rather than opening `index.html` directly by double-clicking it. For example:
   ```
   npx serve .
   ```
   or
   ```
   python -m http.server
   ```
   Then open the printed `localhost` URL in your browser. Running from `file://` is not recommended — some browsers restrict camera access outside a served context, and `index.html` loads `sketch.js` via an absolute path (`/sketch.js`) that only resolves correctly when served from the project's root.

4. **Compatibility:**
   Requires a browser with WebGL and `getUserMedia` (webcam) support. If either is unavailable, or camera permission is denied, the canvas displays an explanatory message instead of a blank screen.

## Usage
1. Open the served page and allow camera access when prompted.
2. While the PoseNet model loads, a "Loading pose model..." message is shown.
3. Once ready, red dots appear over detected keypoints (head, shoulders, elbows, wrists, etc.) with a confidence score of at least 0.5.
4. Yellow skeleton lines connect keypoint pairs that both meet that same confidence threshold.
5. If camera access is denied or unsupported, an error message is shown in place of the video.

## Future Improvements (Scope of Gesture Recognition)
The current project is limited to pose detection and visualization. Extending it toward gesture or sign language recognition would require substantial additional work not yet started, such as:
- **Gesture classification**: interpreting sequences of poses/keypoints as discrete gestures.
- **Sign language interpretation**: recognizing hand shapes and motion patterns, which likely requires a hand/finger-tracking model in addition to PoseNet (PoseNet's 17 keypoints do not include individual fingers).
- **Gesture-based control**: mapping recognized gestures to application or device actions.
- **Assistive technology use cases**: applying the above to communication aids for people with hearing or speech impairments.

These are documented here as direction, not as implemented features.
