import CoreMIDI
import Foundation

let url = URL(fileURLWithPath: "Studio/Composer.txt")
let engine = Engine(url: url)
let device = Instrument()
let play = CommandLine.arguments.contains("--hardware")
let input = CommandLine.arguments.firstIndex(of: "--input-score")
let level = Array(repeating: UInt8(115), count: 24 * 16 * 4)
let pair: [[Double]] = [[0.03, 0.18, 0.29, 0.55, 1], [0.56, 0.25, 0.3, 0.61, 0]]
precondition(Instrument.matches("FM-1") && !Instrument.matches("FM-10"))
for mode in 0...3 {
  engine.reset(mode, 2)
  precondition(engine.fault == nil, engine.fault ?? "")
  for _ in 0...2 { _ = engine.see(pair, level) }
  var bars: [Measure] = []
  for i in 0..<16 {
    let visible = (5...8).contains(i) ? [pair[0]] : pair
    for _ in 0..<6 { _ = engine.see(visible, level) }
    guard let bar = engine.bar(i) else { fatalError(engine.fault ?? "Missing bar") }
    precondition(
      bar.notes.allSatisfy {
        $0.at * 2 == round($0.at * 2) && $0.at + $0.length <= 4 && $0.pitch < 128
          && $0.velocity <= 127
      })
    bars.append(bar)
  }
  let notes = bars.map { $0.notes.filter { $0.track == 4 }.map { $0.pitch } }
  precondition(notes[0] == notes[2] && notes[0] == notes[12] && notes[1] == notes[13])
  print("Style", mode, bars.count, "bars", bars[0].theme, bars[0].answer ?? "solo")
  if play && mode == 0 {
    if let input {
      let source = URL(fileURLWithPath: CommandLine.arguments[input + 1])
      bars = try JSONDecoder().decode([Measure].self, from: Data(contentsOf: source))
      precondition(bars.count == 16 && bars[0].theme != "Prelude")
      print("Playing", bars[0].theme, "from camera score")
    }
    print(device.discover())
    guard device.endpoint != 0 else { fatalError("FM-1 missing") }
    var events: [(Double, Int, Int)] = []
    for (i, b) in bars.prefix(input == nil ? 4 : 16).enumerated() {
      for n in b.notes {
        let at = Double(i * 4) + n.at
        events.append((at, n.pitch, n.velocity))
        events.append((at + n.length, n.pitch, 0))
      }
    }
    events.sort { $0.0 < $1.0 }
    let start = Instrument.now() + 0.2
    for (t, n, v) in events {
      let at = start + t * 60 / 84
      Thread.sleep(forTimeInterval: max(0, at - Instrument.now() - 0.06))
      guard device.play(n, velocity: v, channel: 0, at: at) else {
        device.silence()
        fatalError("Send error")
      }
    }
    Thread.sleep(forTimeInterval: 0.4)
    device.silence()
    print("Sent", events.count, "timestamped MIDI events")
  }
}

engine.reset(0, 2)
for _ in 0..<7 { precondition(engine.see([], level).isEmpty) }
let landscape = engine.see([], level)
precondition(landscape.count == 1 && landscape[0].width == 0)
precondition(engine.bar(0)?.theme == landscape[0].name)
for _ in 0..<3 { _ = engine.see(pair, level) }
let foreground = engine.see(pair, level)
precondition(foreground.count == 2 && foreground.allSatisfy { $0.id != landscape[0].id })
for i in 1..<16 { precondition(engine.bar(i) != nil) }
engine.begin(2)
precondition(foreground.map { $0.name }.contains(engine.bar(0)?.theme ?? ""))
print("Landscape, incoming subjects and second movement passed.")
