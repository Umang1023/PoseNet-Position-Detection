// The camera is asked for this size. The canvas starts at it, then takes the
// camera's actual shape, with CANVAS_WIDTH as its longest side.
export const CANVAS_WIDTH = 800;
export const CANVAS_HEIGHT = 500;
export const TARGET_FRAME_RATE = 30;

// After this long the user is told the model is slow to load; loading itself continues.
export const MODEL_LOAD_TIMEOUT_MS = 20000;

// Keypoints/segments below this score are hidden to reduce jitter from low-confidence detections.
export const CONFIDENCE_THRESHOLD = 0.5;
export const KEYPOINT_DIAMETER = 17;
export const SKELETON_STROKE_WEIGHT = 2;

export const KEYPOINT_COLOR = [255, 0, 0];
export const SKELETON_COLOR = [255, 255, 0];
