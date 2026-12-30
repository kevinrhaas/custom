import AVFoundation
import SwiftUI

@main struct StudioApp: App {
  var body: some Scene { WindowGroup { StudioView().preferredColorScheme(.dark) } }
}
private let orange = Color(red: 1, green: 0.60, blue: 0.43)
private let plate = Color(red: 0.112, green: 0.111, blue: 0.14)
private let edge = Color.white.opacity(0.11)

struct Lens: UIViewRepresentable {
  let session: AVCaptureSession
  final class Surface: UIView {
    override class var layerClass: AnyClass { AVCaptureVideoPreviewLayer.self }
    var preview: AVCaptureVideoPreviewLayer { layer as! AVCaptureVideoPreviewLayer }
  }
  func makeUIView(context: Context) -> Surface {
    let view = Surface()
    view.preview.videoGravity = .resizeAspectFill
    view.preview.session = session
    return view
  }
  func updateUIView(_ uiView: Surface, context: Context) {}
}

extension Motif {
  fileprivate var color: Color {
    let value = UInt32(hex.dropFirst(), radix: 16) ?? 0xffffff
    return Color(
      red: Double(value >> 16) / 255, green: Double(value >> 8 & 255) / 255,
      blue: Double(value & 255) / 255)
  }
}

struct StudioView: View {
  @StateObject private var studio = Conductor()
  @Environment(\.scenePhase) private var phase
  @State private var library = false
  @State private var settings = false
  @AppStorage("startOnConnect") private var automatic = true
  private var buttonTitle: String {
    if !studio.busy { return studio.connected ? "Start live" : "Record camera score" }
    return studio.sounding && !studio.replay ? "Stop & save" : "Stop"
  }
  private var message: String {
    if let problem = studio.problem { return problem }
    if studio.replay { return "Playing saved score" }
    if studio.sounding {
      return (studio.connected ? "Live on FM-1 · " : "Recording silently · ") + studio.currentTitle
    }

    if studio.armed { return "Finding the opening theme…" }
    if !studio.saveNotice.isEmpty { return studio.saveNotice }
    if !studio.connected { return "Record notes silently or connect the FM-1 to hear them live." }
    return "Listen on the FM-1 speaker or headphones."
  }
  var body: some View {
    ZStack {
      Color(red: 0.07, green: 0.07, blue: 0.087).ignoresSafeArea()
      ScrollView {
        VStack(alignment: .leading, spacing: 16) {
          header
          HStack {
            Text("Camera composer").font(.title2.weight(.bold))
            Spacer()
            Button {
              settings = true
            } label: {
              Image(systemName: "slider.horizontal.3").frame(width: 39, height: 39).background(
                plate, in: Circle())
            }.accessibilityLabel("Performance settings").disabled(studio.busy)
          }
          if !studio.busy {
            Button {
              library = true
            } label: {
              Label(
                studio.linked ? studio.syncMessage : "Link iPhone to your Mac library",
                systemImage: "icloud"
              )
              .font(.subheadline.weight(.medium))
            }
          }
          viewfinder
          if !studio.motifs.isEmpty { themes }
          controls
          meter
          Text(message).font(.subheadline).foregroundStyle(
            studio.problem == nil ? Color.secondary : orange
          ).fixedSize(horizontal: false, vertical: true)
        }.padding(.horizontal, 18).padding(.vertical, 12)
      }
    }
    .safeAreaInset(edge: .bottom) {
      Button {
        if studio.busy { studio.stop() } else { studio.start() }
      } label: {
        Label(
          buttonTitle, systemImage: studio.busy ? "stop.fill" : "play.fill"
        ).font(.headline)
          .frame(maxWidth: .infinity, minHeight: 56).foregroundStyle(Color.black)
          .background(orange, in: RoundedRectangle(cornerRadius: 17))
      }.padding(.horizontal, 18).padding(.vertical, 10).background(.ultraThinMaterial)
    }
    .tint(orange)
    .sheet(isPresented: $settings) { options }
    .sheet(isPresented: $library) { scores }
    .onChange(of: phase, initial: true) { _, new in
      if new == .active {
        studio.sync()
        studio.scan()
        startIfReady()
      } else if new == .background || (new == .inactive && studio.sounding) {
        studio.stop()
      }
    }
    .onReceive(Timer.publish(every: 45, on: .main, in: .common).autoconnect()) { _ in
      if phase == .active && studio.linked && !studio.sending { studio.sync() }
    }
    .onChange(of: studio.connected) { _, ready in if ready { startIfReady() } }
  }
  private func startIfReady() {
    if automatic && phase == .active && studio.connected && !studio.busy && !settings && !library {
      studio.start()
    }
  }
  private var header: some View {
    HStack(spacing: 9) {
      Image(systemName: "waveform").font(.title2.weight(.bold)).foregroundStyle(orange)
      Text("FM1 Ambient Studio").font(.headline.weight(.semibold))
      Spacer()
      Button {
        library = true
      } label: {
        Label("Saved", systemImage: "folder").font(.subheadline.weight(.medium)).frame(
          minHeight: 40)
      }.disabled(studio.busy)
    }
  }
  private var viewfinder: some View {
    GeometryReader { g in
      ZStack {
        LinearGradient(
          colors: [
            Color(red: 0.22, green: 0.13, blue: 0.17), Color(red: 0.088, green: 0.092, blue: 0.15),
          ], startPoint: .topLeading, endPoint: .bottomTrailing)
        if studio.armed { Lens(session: studio.camera.session) }
        #if targetEnvironment(simulator) && DEBUG
          if let test = studio.testImage {
            Image(uiImage: test).resizable().scaledToFill().frame(
              width: g.size.width, height: g.size.height)
          }
        #endif
        if !studio.armed && studio.motifs.isEmpty {
          VStack(spacing: 12) {
            HStack(spacing: 5) {
              ForEach(0..<26, id: \.self) { index in
                Capsule().fill(
                  LinearGradient(
                    colors: [orange, Color.pink.opacity(0.6)], startPoint: .top, endPoint: .bottom)
                )
                .frame(
                  width: 4,
                  height: 10 + abs(sin(Double(index) * 0.61) * cos(Double(index) * 0.132)) * 65)
              }
            }
            Text(studio.replay ? "Saved performance" : "Camera off").font(
              .subheadline.weight(.medium))
          }
        }
        ForEach(studio.motifs) { m in
          let w = max(g.size.width, g.size.height * studio.ratio)
          let h = w / studio.ratio
          let visible = CGRect(
            x: (g.size.width - w) * 0.5 + m.originX * w,
            y: (g.size.height - h) * 0.5 + m.originY * h,
            width: m.width * w, height: m.height * h
          ).intersection(CGRect(origin: .zero, size: g.size).insetBy(dx: 5, dy: 5))
          if !visible.isNull {
            RoundedRectangle(cornerRadius: 9).stroke(m.color, lineWidth: 2.5)
              .frame(width: visible.width, height: visible.height)
              .position(x: visible.midX, y: visible.midY)
          }
        }
      }
      .frame(width: g.size.width, height: g.size.height)
      .overlay(alignment: .topLeading) {
        HStack(spacing: 6) {
          Circle().fill(studio.connected ? Color.mint : orange).frame(width: 7, height: 7)
          Text(studio.connection).font(.caption.weight(.semibold))
        }.padding(.horizontal, 12).padding(.vertical, 8).background(
          .black.opacity(0.6), in: Capsule()
        ).padding(12)
      }
      .overlay(alignment: .bottomTrailing) {
        if !studio.busy {
          Button {
            studio.front.toggle()
          } label: {
            Label(studio.front ? "Front" : "Rear", systemImage: "camera.rotate").font(
              .caption.weight(.semibold)
            ).padding(.horizontal, 13).frame(height: 39).background(
              .black.opacity(0.6), in: Capsule())
          }.tint(.white).padding(12)
        }
      }
      .clipShape(RoundedRectangle(cornerRadius: 21))
      .overlay(RoundedRectangle(cornerRadius: 21).stroke(edge))
    }.aspectRatio(Conductor.previewRatio, contentMode: .fit)
  }
  private var themes: some View {
    ScrollView(.horizontal, showsIndicators: false) {
      HStack {
        ForEach(studio.motifs) { m in
          HStack(spacing: 8) {
            HStack(spacing: 2) {
              ForEach(0..<m.cell.count, id: \.self) { i in
                Capsule().frame(width: 6, height: 4).offset(y: CGFloat(2 - m.cell[i]) * 2)
              }
            }
            Text(m.name).font(.caption.bold())
            if m.name == studio.current?.theme { Image(systemName: "music.note") }
          }.foregroundStyle(m.color).padding(.horizontal, 11).frame(height: 38).background(
            m.color.opacity(0.10), in: Capsule())
        }
      }
    }
  }
  private var controls: some View {
    HStack(spacing: 12) {
      VStack(alignment: .leading, spacing: 7) {
        Text("STYLE").font(.caption2.weight(.semibold)).tracking(1.3).foregroundStyle(.secondary)
        Menu {
          ForEach(0..<4, id: \.self) { i in
            Button(Conductor.styles[i]) {
              studio.style = i
              studio.bpm = Conductor.speeds[i]
            }
          }
        } label: {
          HStack {
            Text(Conductor.styles[studio.style])
            Image(systemName: "chevron.down").font(.caption)
          }.font(.subheadline.bold()).frame(minHeight: 32)
        }
      }
      Spacer()
      VStack(alignment: .leading, spacing: 7) {
        Text("TEMPO").font(.caption2.weight(.semibold)).tracking(1.3).foregroundStyle(.secondary)
        HStack(spacing: 6) {
          Button {
            studio.bpm = max(38, studio.bpm - 1)
          } label: {
            Image(systemName: "minus.circle").font(.title2).frame(width: 31, height: 32)
          }.accessibilityLabel("Slower")
          Text("\(studio.bpm)").font(.headline.monospacedDigit()).frame(minWidth: 32)
          Button {
            studio.bpm = min(140, studio.bpm + 1)
          } label: {
            Image(systemName: "plus.circle").font(.title2).frame(width: 31, height: 32)
          }.accessibilityLabel("Faster")
        }
      }
    }.disabled(studio.busy).padding(15).background(plate, in: RoundedRectangle(cornerRadius: 16))
  }
  private var meter: some View {
    VStack(spacing: 10) {
      HStack {
        Text(
          studio.sounding
            ? "Bar \(studio.beat/4+1) of 16" : "16 bars · 4/4 · " + Conductor.keys[studio.key]
        ).font(.subheadline.weight(.medium))
        Spacer()
        ForEach(0..<4, id: \.self) { i in
          Circle().fill(studio.sounding && studio.beat % 4 == i ? orange : Color.white.opacity(0.2))
            .frame(width: 8, height: 8)
        }
      }
      HStack(spacing: 4) {
        ForEach(0..<16, id: \.self) { i in
          Capsule().fill(
            studio.sounding && studio.beat / 4 >= i ? orange : Color.white.opacity(0.15)
          ).frame(height: 5)
        }
      }
    }
  }
  private var options: some View {
    NavigationStack {
      Form {
        Section("Performance") {
          Picker("Key", selection: $studio.key) {
            ForEach(0..<12, id: \.self) { i in Text(Conductor.keys[i]).tag(i) }
          }
          Toggle("Start on connection", isOn: $automatic)
          Toggle("Strings on channel 2", isOn: $studio.twoParts)
        }
        Section {
          Text(
            "With Start on connection enabled, the camera starts when this app is active and the FM-1 is connected. Keep the app open while playing."
          )
          Text(
            "Select a sound on Voice 1, MIDI channel 1. For a second sound, enable Voice 2 on channel 2. The app sends notes only."
          )
          Text(
            "Each 16-bar score saves automatically. Video stays on this device and is never saved. Your camera and the performance stop when you leave the app."
          )
        }
      }.navigationTitle("Performance").toolbar {
        Button("Done") {
          settings = false
          startIfReady()
        }
      }
    }.presentationDetents([.medium, .large])
  }
  private var scores: some View {
    NavigationStack {
      List {
        PhoneSettings(studio: studio)
        Section("On this iPhone") {
          if studio.saved.isEmpty {
            Text("Start playing to save your first score.").foregroundStyle(.secondary)
          }
          if !studio.connected {
            Text("Connect your FM-1 to play a saved score.").foregroundStyle(orange)
          }
          ForEach(studio.saved) { score in
            Button {
              library = false
              studio.play(score)
            } label: {
              HStack {
                Image(systemName: "play.fill")
                VStack(alignment: .leading) {
                  Text(score.style + " · \(score.bpm) BPM").foregroundStyle(.primary)
                  Text(score.date.formatted() + " · \(score.bars.count) bars").font(.caption)
                    .foregroundStyle(.secondary)
                }
              }
            }.disabled(!studio.connected).swipeActions {
              Button("Remove from iPhone", role: .destructive) { studio.remove(score.id) }
            }
          }
        }
      }.navigationTitle("Saved scores").toolbar { Button("Done") { library = false } }
    }
  }
}
extension Conductor {
  var currentTitle: String {
    guard let bar = current else { return "Starting" }
    return (bar.hook ? "Hook" : bar.section) + " · " + bar.theme
      + (bar.answer.map { " + " + $0 } ?? "")
  }
}
