import CoreMIDI
import Darwin
import Foundation

/// Only notes are sent, to a single FM-1. Never changes its programs,
/// system-exclusive state, firmware, or persistent settings.
final class Instrument {
  private var client = MIDIClientRef()
  private var port = MIDIPortRef()
  private(set) var endpoint = MIDIEndpointRef()
  var onTopologyChange: (() -> Void)?
  private var active = [Int: UInt64]()
  private var error: OSStatus = 0
  init() {
    error = MIDIClientCreateWithBlock("FM1 Ambient Studio" as CFString, &client) { [weak self] _ in
      DispatchQueue.main.async { self?.onTopologyChange?() }
    }
    if error == 0 { error = MIDIOutputPortCreate(client, "Camera score" as CFString, &port) }
  }
  deinit {
    silence()
    if client != 0 { MIDIClientDispose(client) }
  }
  static func matches(_ name: String) -> Bool {
    name.range(
      of: #"^(?:M[- ]?VAVE\s+)?FM-?1(?:\s+(?:MIDI|PORT)(?:\s+1)?)?$"#,
      options: [.caseInsensitive, .regularExpression]) != nil
  }
  func discover() -> String {
    guard error == 0 else { return "MIDI unavailable (\(error))" }
    let endpoints = (0..<MIDIGetNumberOfDestinations()).map { MIDIGetDestination($0) }.filter {
      destination in
      func isFM1(_ object: MIDIObjectRef, _ property: CFString) -> Bool {
        var name: Unmanaged<CFString>?
        guard MIDIObjectGetStringProperty(object, property, &name) == 0,
          let str = name?.takeRetainedValue()
        else { return false }
        return Self.matches((str as String).trimmingCharacters(in: .whitespacesAndNewlines))
      }
      var offline: Int32 = 0
      MIDIObjectGetIntegerProperty(destination, kMIDIPropertyOffline, &offline)
      guard offline == 0 else { return false }
      if isFM1(destination, kMIDIPropertyDisplayName) { return true }
      // Core MIDI may display a generic port label on a USB device.
      var entity = MIDIEntityRef()
      var parent = MIDIDeviceRef()
      return MIDIEndpointGetEntity(destination, &entity) == noErr && entity != 0
        && MIDIEntityGetDevice(entity, &parent) == noErr && parent != 0
        && isFM1(parent, kMIDIPropertyName)
    }
    let next = endpoints.count == 1 ? endpoints[0] : 0
    if next != endpoint {
      silence()
      endpoint = next
    }
    return endpoints.count > 1 ? "Connect one FM-1" : endpoint == 0 ? "Connect FM-1" : "FM-1 ready"
  }
  // Host time is shared by Core MIDI and the performance clock.
  private static let ticksPerSecond: Double = {
    var info = mach_timebase_info_data_t()
    mach_timebase_info(&info)
    return 1e9 * Double(info.denom) / Double(info.numer)
  }()
  static func now() -> Double { Double(mach_absolute_time()) / ticksPerSecond }
  @discardableResult private func send(
    _ pitch: Int, _ velocity: Int, _ channel: Int, _ tick: UInt64
  ) -> Bool {
    guard endpoint != 0, (0...127).contains(pitch), (0...127).contains(velocity),
      (0...1).contains(channel)
    else { return false }
    var list = MIDIEventList()
    let packet = MIDIEventListInit(&list, ._1_0)
    let status = velocity == 0 ? 0x80 : 0x90
    var word: UInt32 =
      0x2000_0000 | UInt32(status + channel) << 16 | UInt32(pitch) << 8 | UInt32(velocity)
    _ = MIDIEventListAdd(&list, MemoryLayout<MIDIEventList>.size, packet, tick, 1, &word)
    return MIDISendEventList(port, endpoint, &list) == noErr
  }
  func play(_ note: Int, velocity: Int, channel: Int, at: Double) -> Bool {
    let key = channel * 128 + note
    guard send(note, velocity, channel, UInt64(at * Self.ticksPerSecond)) else { return false }
    if velocity > 0 {
      active[key] = UInt64.max
    } else {
      active[key] = UInt64(at * Self.ticksPerSecond)
    }
    return true
  }
  func silence() {
    guard endpoint != 0, !active.isEmpty else { return }
    MIDIFlushOutput(endpoint)
    let now = mach_absolute_time()
    for (key, off) in active where off >= now {
      send(key % 128, 0, key / 128, 0)
    }
    active.removeAll()
  }
}
