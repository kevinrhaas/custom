import AVFoundation
import Combine
import SwiftUI

struct Strike {
  let time: Double
  let pitch, velocity, channel: Int
}

final class Conductor: ObservableObject {
  let camera = Sight()
  private let midi = Instrument()
  private let brain = Engine()
  static let previewRatio = 1.26
  static let styles = ["Weightless", "Nocturne", "Glass pulse", "Film score"]
  static let speeds = [84, 70, 92, 78]
  static let keys = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "A♭", "A", "B♭", "B"]
  @Published var style = 0 { didSet { UserDefaults.standard.set(style, forKey: "style") } }
  @Published var bpm = 84 { didSet { UserDefaults.standard.set(bpm, forKey: "bpm") } }
  @Published var key = 2 { didSet { UserDefaults.standard.set(key, forKey: "key") } }
  @Published var front = false { didSet { UserDefaults.standard.set(front, forKey: "front") } }
  @Published var twoParts = false {
    didSet { UserDefaults.standard.set(twoParts, forKey: "twoParts") }
  }
  @Published var motifs = [Motif]()
  @Published var ratio = 0.75
  @Published var connection = ""
  @Published var problem: String?
  @Published var armed = false
  @Published var sounding = false
  @Published var replay = false
  @Published var beat = 0
  @Published var current: Measure?
  @Published var saved = [Performance]()
  @Published var saveNotice = ""
  @Published var linked = PhoneLink.current() != nil
  @Published var sending = false
  @Published var syncMessage = ""
  var syncTask: Task<Void, Never>?
  var connected: Bool { midi.endpoint != 0 }
  var busy: Bool { armed || sounding }
  private var timer: Timer?
  private var take: Performance?
  private var position = 0
  private var barTimes = [(Double, Measure)]()
  private var pending = [Strike]()
  private var downbeat = 0.0
  private var next = 0.0
  private var runID = 0
  private let library = URL.documentsDirectory.appending(
    path: "Camera scores", directoryHint: .isDirectory)
  init() {
    let defaults = UserDefaults.standard
    defaults.register(defaults: ["bpm": 84, "key": 2])
    bpm = min(140, max(38, defaults.integer(forKey: "bpm")))
    style = min(Self.styles.count - 1, max(0, defaults.integer(forKey: "style")))
    key = min(11, max(0, defaults.integer(forKey: "key")))
    front = defaults.bool(forKey: "front")
    twoParts = defaults.bool(forKey: "twoParts")
    if let files = try? FileManager.default.contentsOfDirectory(
      at: library, includingPropertiesForKeys: nil)
    {
      saved = files.filter { $0.pathExtension == "json" }.compactMap { url -> Performance? in
        guard let data = try? Data(contentsOf: url) else { return nil }
        return try? JSONDecoder().decode(Performance.self, from: data)
      }.sorted { $0.date > $1.date }
    }
    midi.onTopologyChange = { [weak self] in self?.scan() }
    camera.onFrame = { [weak self] frame, aspect in self?.observe(frame, aspect) }
    camera.onError = { [weak self] message in
      if self?.armed == true {
        self?.stop()
        self?.problem = message
      }
    }
    scan()
    #if targetEnvironment(simulator) && DEBUG
      if CommandLine.arguments.contains("--vision-test") { fixture() }
    #endif
  }
  func scan() {
    let previous = midi.endpoint
    connection = midi.discover()
    if previous != midi.endpoint && sounding {
      stop()
      problem = "FM-1 disconnected. Reconnect the USB cable."
    }
    if armed && !sounding && connected && !motifs.isEmpty { startClock() }
  }
  func start() {
    guard !busy else { return }
    problem = nil
    saveNotice = ""
    scan()
    if let fault = brain.fault {
      problem = fault
      return
    }
    brain.reset(style, key)
    armed = true
    runID += 1
    let token = runID
    AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
      DispatchQueue.main.async {
        guard let self, self.runID == token, self.armed else { return }
        if granted {
          self.camera.start(front: self.front)
        } else {
          self.stop()
          self.problem = "Allow Camera in Settings for FM1 Ambient Studio."
        }
      }
    }
  }
  private func observe(_ frame: Observation, _ aspect: Double) {
    guard armed else { return }
    ratio = aspect
    let margin = max(0, (1 - aspect / Self.previewRatio) / 2)
    let visible = frame.boxes.filter { b in
      min(1 - margin, b[1] + b[3]) - max(margin, b[1]) > 0.15 * b[3]
    }
    motifs = brain.see(visible, frame.colors)
    if let fault = brain.fault {
      stop()
      problem = fault
      return
    }
    if !sounding && !motifs.isEmpty { startClock() }
  }
  func play(_ score: Performance) {
    guard !busy, connected, !score.bars.isEmpty else { return }
    replay = true
    take = score
    problem = nil
    saveNotice = ""
    startClock()
  }
  private func startClock() {
    guard !sounding else { return }
    if !replay { take = Performance(bpm: bpm, style: Self.styles[style], key: key) }
    sounding = true
    UIApplication.shared.isIdleTimerDisabled = true
    beat = 0
    position = 0
    current = nil
    downbeat = Instrument.now() + 0.12
    next = downbeat
    let t = Timer(timeInterval: 0.025, repeats: true) { [weak self] _ in self?.tick() }
    t.tolerance = 0.003
    timer = t
    RunLoop.main.add(t, forMode: .common)
    tick()
  }
  private func tick() {
    guard sounding, let tempo = take?.bpm else { return }
    let now = Instrument.now()
    let span = 60 / Double(tempo)
    if now - next > 0.4 {
      stop()
      problem = "Playback interrupted. Tap Start to resume."
      return
    }
    if next <= now + 0.105 {
      if replay && position == take!.bars.count {
        if now >= next {
          stop()
          return
        }
      } else {
        if !replay && position == 16 {
          store()
          take = Performance(bpm: bpm, style: Self.styles[style], key: key)
          brain.begin(key)
          position = 0
        }
        guard let bar = replay ? take!.bars[position] : brain.bar(position) else {
          stop()
          problem = "Unable to compose this phrase."
          return
        }
        if !replay { take?.bars.append(bar) }
        barTimes.append((next, bar))
        for e in bar.notes {
          let channel = twoParts && [1, 2, 3, 5, 6].contains(e.track) ? 1 : 0
          pending.append(
            Strike(time: next + e.at * span, pitch: e.pitch, velocity: e.velocity, channel: channel)
          )
          pending.append(
            Strike(
              time: next + (e.at + e.length) * span, pitch: e.pitch, velocity: 0, channel: channel))
        }
        pending.sort { $0.time == $1.time ? $0.velocity < $1.velocity : $0.time < $1.time }
        position += 1
        next += span * 4
      }
    }
    while let event = pending.first, event.time <= now + 0.085 {
      if connected
        && !midi.play(event.pitch, velocity: event.velocity, channel: event.channel, at: event.time)
      {
        stop()
        scan()
        problem = "Check the USB cable and reconnect the FM-1."
        return
      }
      pending.removeFirst()
    }
    while let first = barTimes.first, first.0 <= now {
      current = first.1
      barTimes.removeFirst()
    }
    let visible = max(0, Int((now - downbeat) / span)) % 64
    if beat != visible { beat = visible }
  }
  private func store() {
    guard let t = take, !t.bars.isEmpty else { return }
    saved.insert(t, at: 0)
    do {
      try FileManager.default.createDirectory(at: library, withIntermediateDirectories: true)
      try JSONEncoder().encode(t).write(to: scoreFile(t.id), options: .atomic)
      saveNotice = "Saved on this iPhone"
      sync()
    } catch { problem = "Unable to save this score. Check available storage." }
  }
  private func scoreFile(_ id: UUID) -> URL { library.appending(path: id.uuidString + ".json") }
  func remove(_ id: UUID) {
    do {
      let file = scoreFile(id)
      if FileManager.default.fileExists(atPath: file.path) {
        try FileManager.default.removeItem(at: file)
      }
      saved.removeAll { $0.id == id }
    } catch { problem = "Unable to remove this score." }
  }
  func stop() {
    runID += 1
    timer?.invalidate()
    timer = nil
    midi.silence()
    if armed { camera.stop() }
    if sounding && !replay { store() }
    take = nil
    current = nil
    motifs = []
    pending.removeAll()
    barTimes.removeAll()
    armed = false
    sounding = false
    replay = false
    UIApplication.shared.isIdleTimerDisabled = false
  }
  #if targetEnvironment(simulator) && DEBUG
    @Published var testImage: UIImage?
    private func fixture() {
      let file = URL.documentsDirectory.appending(path: "fixture.jpg")
      guard let image = UIImage(contentsOfFile: file.path), let cg = image.cgImage else { return }
      brain.reset(style, key)
      camera.queue.async { [weak self] in
        let detection = Detector.detect(cg)
        DispatchQueue.main.async {
          guard let self else { return }
          self.testImage = image
          self.ratio = Double(cg.width) / Double(cg.height)
          for _ in 0..<3 { self.motifs = self.brain.see(detection.boxes, detection.colors) }
          let bars = (0..<16).compactMap { self.brain.bar($0) }
          try? JSONEncoder().encode(bars).write(
            to: file.deletingLastPathComponent().appending(path: "fixture-score.json"))
        }
      }
    }
  #endif
}
