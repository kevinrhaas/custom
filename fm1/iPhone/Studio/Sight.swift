import AVFoundation
import CoreImage
import Foundation
import Vision

struct Observation {
  var boxes: [[Double]]
  var colors: [UInt8]
}

// Vision reports rectangles in lower-left coordinates. The preview and
// tracker work in top-left coordinates. Both use the same portrait image.
enum Detector {
  static func detect(_ image: CGImage) -> Observation {
    let people = VNDetectHumanRectanglesRequest()
    people.upperBodyOnly = true
    let subjects = VNGenerateObjectnessBasedSaliencyImageRequest()
    let handler = VNImageRequestHandler(cgImage: image)
    #if targetEnvironment(simulator)
      for request in [people as VNRequest, subjects] {
        if let devices = try? request.supportedComputeStageDevices {
          for (stage, choices) in devices {
            if let cpu = choices.first(where: {
              if case .cpu = $0 { return true }
              return false
            }) {
              request.setComputeDevice(cpu, for: stage)
            }
          }
        }
      }
    #endif
    for request in [people as VNRequest, subjects] {
      do { try handler.perform([request]) } catch {
        #if DEBUG
          print("Vision unavailable", error.localizedDescription)
        #endif
      }
    }
    var boxes = [[Double]]()
    func insert(_ rect: CGRect, _ type: Double) {
      let r = rect.intersection(CGRect(x: 0, y: 0, width: 1, height: 1))
      guard !r.isNull, r.width * r.height > 0.009, r.width * r.height < 0.96, boxes.count < 6 else {
        return
      }
      let top = 1 - r.maxY
      for b in boxes {
        let other = CGRect(x: b[0], y: b[1], width: b[2], height: b[3])
        let overlap = other.intersection(
          CGRect(x: r.minX, y: top, width: r.width, height: r.height))
        if !overlap.isNull
          && overlap.width * overlap.height > 0.62
            * min(r.width * r.height, other.width * other.height)
        {
          return
        }
      }
      boxes.append([r.minX, top, r.width, r.height, type])
    }
    for p in people.results ?? [] where p.confidence > 0.42 { insert(p.boundingBox, 1) }
    for item in subjects.results?.first?.salientObjects ?? [] { insert(item.boundingBox, 0) }
    var colors = [UInt8](repeating: 0, count: 24 * 16 * 4)
    colors.withUnsafeMutableBytes { bytes in
      let ctx = CGContext(
        data: bytes.baseAddress, width: 24, height: 16, bitsPerComponent: 8, bytesPerRow: 96,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      ctx?.draw(image, in: CGRect(x: 0, y: 0, width: 24, height: 16))
    }
    return Observation(boxes: boxes, colors: colors)
  }
}

final class Sight: NSObject, AVCaptureVideoDataOutputSampleBufferDelegate {
  let session = AVCaptureSession()
  let queue = DispatchQueue(label: "fm1.vision", qos: .userInitiated)
  private let renderer = CIContext(options: [.cacheIntermediates: false])
  private var last = 0.0
  var onFrame: ((Observation, Double) -> Void)?
  var onError: ((String) -> Void)?
  func start(front: Bool) {
    queue.async { [weak self] in
      guard let self else { return }
      do {
        try self.configure(front: front)
        self.session.startRunning()
        if !self.session.isRunning {
          self.fail("Camera busy. Close other camera apps and try again.")
        }
      } catch { self.fail("Camera unavailable. Check camera access in Settings.") }
    }
  }
  private func configure(front: Bool) throws {
    session.beginConfiguration()
    defer { session.commitConfiguration() }
    session.inputs.forEach { session.removeInput($0) }
    session.outputs.forEach { session.removeOutput($0) }
    session.sessionPreset = .vga640x480
    guard
      let device = AVCaptureDevice.default(
        .builtInWideAngleCamera, for: .video, position: front ? .front : .back)
    else { throw Failure.unavailable }
    let input = try AVCaptureDeviceInput(device: device)
    let output = AVCaptureVideoDataOutput()
    output.alwaysDiscardsLateVideoFrames = true
    output.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA]
    output.setSampleBufferDelegate(self, queue: queue)
    guard session.canAddInput(input) else { throw Failure.unavailable }
    session.addInput(input)
    guard session.canAddOutput(output) else { throw Failure.unavailable }
    session.addOutput(output)
    if let connection = output.connection(with: .video) {
      if connection.isVideoRotationAngleSupported(90) { connection.videoRotationAngle = 90 }
      if connection.isVideoMirroringSupported {
        connection.automaticallyAdjustsVideoMirroring = false
        connection.isVideoMirrored = front
      }
    }
  }
  enum Failure: Error { case unavailable }
  private func fail(_ message: String) { DispatchQueue.main.async { self.onError?(message) } }
  func stop() { queue.async { [self] in if session.isRunning { session.stopRunning() } } }
  func captureOutput(
    _ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer,
    from connection: AVCaptureConnection
  ) {
    let now = ProcessInfo.processInfo.systemUptime
    guard now - last > 0.235, let buffer = CMSampleBufferGetImageBuffer(sampleBuffer) else {
      return
    }
    last = now
    let source = CIImage(cvPixelBuffer: buffer)
    guard let image = renderer.createCGImage(source, from: source.extent) else { return }
    let result = Detector.detect(image)
    DispatchQueue.main.async { self.onFrame?(result, Double(image.width) / Double(image.height)) }
  }
}
