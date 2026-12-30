import Foundation
import Security
import SwiftUI
import VisionKit

struct PhoneLink {
  let owner, secret: String
  init?(_ code: String) {
    let parts = code.trimmingCharacters(in: .whitespacesAndNewlines).components(separatedBy: ".")
    guard parts.count == 3, parts[0] == "fm1-v1",
      parts[1].range(of: "^[a-zA-Z0-9_-]{8,128}$", options: .regularExpression) != nil,
      parts[2].range(of: "^[a-f0-9]{64}$", options: .regularExpression) != nil
    else { return nil }
    owner = parts[1]
    secret = parts[2]
  }
  var code: String { "fm1-v1." + owner + "." + secret }
  private static let query: [String: Any] = [
    kSecClass as String: kSecClassGenericPassword,
    kSecAttrService as String: "live.polecat.fm1ambientstudio.sync",
    kSecAttrAccount as String: "camera",
  ]
  static func current() -> PhoneLink? {
    var q = query
    q[kSecReturnData as String] = true
    var result: CFTypeRef?
    guard SecItemCopyMatching(q as CFDictionary, &result) == errSecSuccess,
      let value = result as? Data
    else { return nil }
    return PhoneLink(String(decoding: value, as: UTF8.self))
  }
  static func forget() -> Bool {
    let s = SecItemDelete(query as CFDictionary)
    return s == errSecSuccess || s == errSecItemNotFound
  }
  func remember() -> Bool {
    var q = Self.query
    q[kSecValueData as String] = Data(code.utf8)
    q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
    return SecItemAdd(q as CFDictionary, nil) == errSecSuccess
  }
  func request(for song: Performance) throws -> URLRequest {
    let path = "projects/favorable-beach-192305/databases/fm1-studio/documents"
    let id = song.id.uuidString.lowercased().replacingOccurrences(of: "-", with: "")
    let encoder = JSONEncoder()
    encoder.outputFormatting = [.sortedKeys]
    let body = String(decoding: try encoder.encode(song), as: UTF8.self)
    let fields = ["body": ["stringValue": body], "key": ["stringValue": secret]]
    let update: [String: Any] = [
      "name": path + "/users/" + owner + "/items/p" + id, "fields": fields,
    ]
    var req = URLRequest(
      url: URL(string: "https://firestore.googleapis.com/v1/" + path + ":commit")!)
    req.timeoutInterval = 25
    req.httpMethod = "POST"
    req.setValue("application/json", forHTTPHeaderField: "Content-Type")
    req.httpBody = try JSONSerialization.data(withJSONObject: ["writes": [["update": update]]])
    return req
  }
}

struct LinkScanner: UIViewControllerRepresentable {
  let scanned: (String) -> Void
  class Delegate: NSObject, DataScannerViewControllerDelegate {
    var received: ((String) -> Void)?
    func dataScanner(
      _ dataScanner: DataScannerViewController, didAdd addedItems: [RecognizedItem],
      allItems: [RecognizedItem]
    ) {
      for item in addedItems {
        if case .barcode(let code) = item, let value = code.payloadStringValue,
          PhoneLink(value) != nil
        {
          dataScanner.stopScanning()
          received?(value)
          received = nil
          return
        }
      }
    }
  }
  func makeCoordinator() -> Delegate {
    let d = Delegate()
    d.received = scanned
    return d
  }
  func makeUIViewController(context: Context) -> DataScannerViewController {
    let v = DataScannerViewController(
      recognizedDataTypes: [.barcode(symbologies: [.qr])], recognizesMultipleItems: false)
    v.delegate = context.coordinator
    try? v.startScanning()
    return v
  }
  func updateUIViewController(_ controller: DataScannerViewController, context: Context) {}
  static func dismantleUIViewController(
    _ controller: DataScannerViewController, coordinator: Delegate
  ) { controller.stopScanning() }
}

struct PhoneSettings: View {
  @ObservedObject var studio: Conductor
  @State private var scanning = false
  @State private var code = ""
  @State private var unlink = false
  var body: some View {
    Section("Cloud sync") {
      if studio.linked {
        Label(studio.syncMessage, systemImage: "icloud")
        Button("Sync now") { studio.sync() }.disabled(studio.sending)
        Button("Unlink this iPhone", role: .destructive) { unlink = true }
          .confirmationDialog(
            "Existing cloud copies stay in your library. Revoke the link on your Mac to disable it everywhere.",
            isPresented: $unlink
          ) { Button("Unlink", role: .destructive) { studio.disconnectCloud() } }
      } else {
        DisclosureGroup("Link this iPhone") {
          Text(
            "On your Mac, open Studio home → Cloud sync → Link iPhone. Use only a code from your own account. Linking sends all your saved camera scores and future takes. Video stays on this iPhone."
          ).font(.footnote)
          if DataScannerViewController.isSupported && DataScannerViewController.isAvailable {
            Button("Scan code") { scanning = true }.sheet(isPresented: $scanning) {
              NavigationStack {
                LinkScanner { value in
                  code = value
                  scanning = false
                }
                .navigationTitle("Scan your Mac’s code").navigationBarTitleDisplayMode(.inline)
                .toolbar { Button("Cancel") { scanning = false } }
              }
            }
          }
          HStack {
            SecureField("Private link", text: $code).textInputAutocapitalization(.never)
              .autocorrectionDisabled()
            PasteButton(payloadType: String.self) { values in code = values.first ?? "" }
          }
          if let link = PhoneLink(code) {
            Button("Link & sync scores") {
              studio.linkCloud(link)
              code = ""
            }
          } else if !code.isEmpty {
            Text("Use the complete link from Studio home.").font(.footnote)
          }
          if !studio.syncMessage.isEmpty { Text(studio.syncMessage).font(.footnote) }
        }
      }
      Link(
        "All songs & hooks in Safari", destination: URL(string: "https://custom.polecat.live/fm1/")!
      )
    }
  }
}

extension Conductor {
  func linkCloud(_ link: PhoneLink) {
    guard link.remember() else {
      syncMessage = "Couldn’t save the link. Please retry."
      return
    }
    linked = true
    sync()
  }
  func disconnectCloud() {
    guard PhoneLink.forget() else {
      syncMessage = "Couldn’t remove the link."
      return
    }
    syncTask?.cancel()
    syncTask = nil
    linked = false
    sending = false
    syncMessage = ""
  }
  func sync() {
    guard !sending, let link = PhoneLink.current() else { return }
    linked = true
    let store = "fm1.sent." + link.owner
    var sent = Set(UserDefaults.standard.stringArray(forKey: store) ?? [])
    let pending = saved.filter { !sent.contains($0.id.uuidString) }
    guard !pending.isEmpty else {
      syncMessage = "All scores synced"
      return
    }
    sending = true
    syncMessage = "Sending \(pending.count) to your library…"
    syncTask = Task { @MainActor [weak self] in
      guard let self else { return }
      do {
        for song in pending {
          try Task.checkCancellation()
          guard self.saved.contains(where: { $0.id == song.id }) else { continue }
          let (_, response) = try await URLSession.shared.data(for: link.request(for: song))
          try Task.checkCancellation()
          guard (response as? HTTPURLResponse)?.statusCode == 200 else {
            self.syncMessage = "Sync refused. Unlink and scan a new code."
            self.sending = false
            return
          }
          sent.insert(song.id.uuidString)
          UserDefaults.standard.set(Array(sent), forKey: store)
        }
        self.sending = false
        self.syncMessage = "All scores synced"
        if self.saved.contains(where: { !sent.contains($0.id.uuidString) }) { self.sync() }
      } catch {
        guard !Task.isCancelled else { return }
        self.sending = false
        self.syncMessage = "Saved here · waiting for a connection"
      }
    }
  }
}
