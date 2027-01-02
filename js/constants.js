// The size asked of the camera, which may deliver another. The canvas starts at it.
export const CAMERA_IDEAL_WIDTH = 800;
export const CAMERA_IDEAL_HEIGHT = 500;

// Once the camera is on, the canvas takes its shape, with the longest side this many pixels.
export const CANVAS_LONGEST_SIDE = 800;
export const TARGET_FRAME_RATE = 30;

// The version of docs/specifications/perception-frame-schema.md that frames follow.
export const PERCEPTION_FRAME_VERSION = '1.1.0';

// After this long the user is told the model is slow to load; loading itself continues.
export const MODEL_LOAD_TIMEOUT_MS = 20000;

// Keypoints/segments below this score are hidden to reduce jitter from low-confidence detections.
export const CONFIDENCE_THRESHOLD = 0.5;
export const KEYPOINT_DIAMETER = 17;
export const SKELETON_STROKE_WEIGHT = 2;

export const KEYPOINT_COLOR = [255, 0, 0];
export const SKELETON_COLOR = [255, 255, 0];
