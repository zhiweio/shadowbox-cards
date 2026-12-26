import Foundation
import Vision
import CoreImage
import AppKit

/// Usage: swift vision_mask.swift <inputImagePath> <outputMaskPngPath>
/// Extracts a high-precision foreground subject alpha mask using macOS Vision
/// (`VNGenerateForegroundInstanceMaskRequest`) and prints JSON with detected face anchor.

let args = CommandLine.arguments
guard args.count >= 3 else {
    fputs("Usage: swift vision_mask.swift <input> <outputMaskPng>\n", stderr)
    exit(1)
}

let inputURL = URL(fileURLWithPath: args[1])
let outputURL = URL(fileURLWithPath: args[2])

guard let nsImage = NSImage(contentsOf: inputURL),
      let tiff = nsImage.tiffRepresentation,
      let rep = NSBitmapImageRep(data: tiff),
      let cgImage = rep.cgImage else {
    fputs("Failed to load image: \(inputURL.path)\n", stderr)
    exit(2)
}

let handler = VNImageRequestHandler(cgImage: cgImage, options: [:])
let maskRequest = VNGenerateForegroundInstanceMaskRequest()
let faceRequest = VNDetectFaceRectanglesRequest()

do {
    try handler.perform([maskRequest, faceRequest])
} catch {
    fputs("Vision perform failed: \(error)\n", stderr)
    exit(3)
}

var faceCx: Double = 0.5
var faceCy: Double = 0.28
var faceSpan: Double = 0.42
var faceDetected = false

if let faces = faceRequest.results,
   let best = faces.max(by: { $0.boundingBox.width * $0.boundingBox.height < $1.boundingBox.width * $1.boundingBox.height }) {
    let bb = best.boundingBox
    // Vision boundingBox uses bottom-left origin; convert to top-down UV
    faceCx = Double(bb.midX)
    faceCy = Double(1.0 - bb.midY)
    faceSpan = max(0.36, min(0.50, Double(max(bb.width, bb.height)) * 2.25))
    faceDetected = true
}

func printMetadata(hasMask: Bool) throws {
    let data = try JSONSerialization.data(withJSONObject: [
        "hasMask": hasMask,
        "faceDetected": faceDetected,
        "cx": faceCx,
        "cy": faceCy,
        "span": faceSpan,
    ] as [String: Any])
    print(String(decoding: data, as: UTF8.self))
}

do {
    guard let obs = maskRequest.results?.first, !obs.allInstances.isEmpty else {
        try printMetadata(hasMask: false)
        exit(0)
    }
    let maskBuffer = try obs.generateScaledMaskForImage(forInstances: obs.allInstances, from: handler)
    let ciImage = CIImage(cvPixelBuffer: maskBuffer)
    let ciCtx = CIContext(options: nil)
    guard let outCG = ciCtx.createCGImage(ciImage, from: ciImage.extent) else {
        fputs("Failed to create CGImage from mask buffer.\n", stderr)
        exit(5)
    }
    let bitmapRep = NSBitmapImageRep(cgImage: outCG)
    guard let pngData = bitmapRep.representation(using: .png, properties: [:]) else {
        fputs("Failed to encode PNG.\n", stderr)
        exit(6)
    }
    try pngData.write(to: outputURL)
    try printMetadata(hasMask: true)
} catch {
    fputs("Failed to render foreground mask: \(error)\n", stderr)
    exit(7)
}
