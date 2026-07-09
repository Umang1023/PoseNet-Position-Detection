const CONFIDENCE_THRESHOLD = 0.5;

let capture;
let posenet;
let singlePose;
let skeleton;
let isModelReady = false;
let cameraError = null;

function setup() {
    createCanvas (800, 500);
    frameRate(30)

    if (!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)) {
        cameraError = 'Camera access is not supported in this browser.';
        return;
    }

    navigator.mediaDevices.getUserMedia({ video: true })
        .then(function (stream) {
            stream.getTracks().forEach(function (track) { track.stop(); });

            capture = createCapture(VIDEO)
            capture.size(800, 500);
            capture.hide();
            posenet = ml5.poseNet(capture, modelLoaded);

            // Yes, exactly! In your case, the callback function (modelLoaded) that prints "Model has loaded" will only be executed after the PoseNet deep learning (DL) model has been completely loaded.
            // Knowns Asynchronous Loading
            posenet.on('pose', recievedPoses)
        })
        .catch(function () {
            cameraError = 'Camera access was denied or unavailable.';
        });
}
function recievedPoses(poses){
    if(poses.length > 0){
        singlePose = poses[0].pose;
        skeleton = poses[0].skeleton;
    }

}
function modelLoaded(){
    console.log('Model has loaded')
    isModelReady = true;
}
function draw() {
    if (cameraError) {
        background(0);
        fill(255, 0, 0);
        textAlign(CENTER, CENTER);
        text(cameraError, width / 2, height / 2);
        return;
    }

    if (!capture) {
        background(0);
        fill(255);
        textAlign(CENTER, CENTER);
        text('Waiting for camera access...', width / 2, height / 2);
        return;
    }

    if (!isModelReady) {
        background(0);
        fill(255);
        textAlign(CENTER, CENTER);
        text('Loading pose model...', width / 2, height / 2);
        return;
    }

    // Flip the video horizontally for mirror effect
    translate(width, 0);
    scale(-1, 1);

    image(capture, 0, 0, 800, 500);
    fill(255, 0, 0);

    // Check if singlePose and keypoints are available
    if (singlePose && singlePose.keypoints) {
        for (let i = 0; i < singlePose.keypoints.length; i++) {
            let keypoint = singlePose.keypoints[i];
            if (keypoint.score >= CONFIDENCE_THRESHOLD) {
                ellipse(keypoint.position.x, keypoint.position.y, 17, 17);
            }
        }
    }
     // Draw skeleton (bones) if available
     if (skeleton && skeleton.length > 0) {
        stroke(255, 255, 0); // Set color for skeleton lines
        strokeWeight(2);

        for (let j = 0; j < skeleton.length; j++) {
            let partA = skeleton[j][0];
            let partB = skeleton[j][1];

            // Check if both partA and partB have valid positions
            if (partA.position && partB.position) {
                if (partA.score >= CONFIDENCE_THRESHOLD && partB.score >= CONFIDENCE_THRESHOLD) {
                    line(partA.position.x, partA.position.y, partB.position.x, partB.position.y);
                }
            }
        }
   
    }

}
        
