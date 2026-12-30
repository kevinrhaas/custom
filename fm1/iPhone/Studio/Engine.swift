import Foundation
import JavaScriptCore

struct Motif: Codable, Identifiable {
  let id: Int
  let name, hex: String
  let originX, originY, width, height: Double
  let cell: [Int]
}
struct Tone: Codable {
  let pitch, velocity, track: Int
  let at, length: Double
}
struct Measure: Codable {
  let notes: [Tone]
  let theme, section: String
  let answer: String?
  let hook: Bool
}
struct Performance: Codable, Identifiable {
  var id = UUID()
  var date = Date()
  var bpm: Int
  var style: String
  var key: Int? = nil
  var bars: [Measure] = []
}

final class Engine {
  private let js = JSContext()!
  var fault: String?
  init(url: URL? = Bundle.main.url(forResource: "Composer", withExtension: "txt")) {
    js.exceptionHandler = { [weak self] _, error in
      self?.fault = error?.toString() ?? "Composer error"
    }
    guard let url, let code = try? String(contentsOf: url, encoding: .utf8) else {
      fault = "Missing composer"
      return
    }
    js.evaluateScript(code)
  }
  private func run(_ function: String, _ args: [Any]) -> Data? {
    guard fault == nil else { return nil }
    return js.objectForKeyedSubscript(function)?.call(withArguments: args)?.toString().data(
      using: .utf8)
  }
  func reset(_ style: Int, _ key: Int) { _ = run("reset", [style, key]) }
  func begin(_ key: Int) { _ = run("begin", [key]) }
  func see(_ objects: [[Double]], _ pixels: [UInt8]) -> [Motif] {
    guard let data = run("see", [objects, pixels]) else { return [] }
    return (try? JSONDecoder().decode([Motif].self, from: data)) ?? []
  }
  func bar(_ i: Int) -> Measure? {
    guard let data = run("measure", [i]) else { return nil }
    return try? JSONDecoder().decode(Measure.self, from: data)
  }
}
