// What the app uses from p5 and MediaPipe, so that editors can check it.
// The page never loads this file.

interface Window {
    p5?: unknown;
    setup: () => void;
    draw: () => void;
}

// p5 0.7.3 in global mode
declare const width: number;
declare const height: number;
declare const drawingContext: CanvasRenderingContext2D;
declare function createCanvas(width: number, height: number): { parent(id: string): { elt: HTMLCanvasElement } };
declare function resizeCanvas(width: number, height: number, noRedraw?: boolean): void;
declare function frameRate(framesPerSecond: number): void;
declare function background(gray: number): void;
declare function translate(x: number, y: number): void;
declare function scale(x: number, y: number): void;
declare function fill(...color: number[]): void;
declare function stroke(...color: number[]): void;
declare function strokeWeight(weight: number): void;
declare function ellipse(x: number, y: number, width: number, height: number): void;
declare function line(x1: number, y1: number, x2: number, y2: number): void;

declare module 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.35/vision_bundle.mjs' {
    interface NormalizedLandmark {
        x: number;
        y: number;
        visibility: number;
    }

    class FilesetResolver {
        static forVisionTasks(basePath: string, useModule: boolean): Promise<object>;
    }

    class PoseLandmarker {
        static createFromOptions(engine: object, options: {
            baseOptions: { modelAssetPath: string; delegate: 'CPU' | 'GPU' };
            canvas: OffscreenCanvas;
            runningMode: 'VIDEO';
        }): Promise<PoseLandmarker>;
        detectForVideo(image: ImageBitmap, timestampMs: number): { landmarks: NormalizedLandmark[][] };
    }
}
