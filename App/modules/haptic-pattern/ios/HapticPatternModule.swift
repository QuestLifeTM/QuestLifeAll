import CoreHaptics
import ExpoModulesCore

/// Plays Core Haptics patterns that arrive in Apple's AHAP layout. Patterns of one call start together.
/// Every function runs on the main queue, so the engine is never touched from two threads.
public final class HapticPatternModule: Module {
  private var engine: CHHapticEngine?
  private var players: [CHHapticPatternPlayer] = []

  public func definition() -> ModuleDefinition {
    Name("HapticPattern")

    Constant("isSupported") {
      CHHapticEngine.capabilitiesForHardware().supportsHaptics
    }

    // Starting the engine takes a moment. Doing it early keeps the first hit on the beat.
    AsyncFunction("prepare") {
      _ = try self.startedEngine()
    }.runOnQueue(.main)

    AsyncFunction("play") { (patterns: [[String: Any]]) in
      self.stopPlayers()
      let engine = try self.startedEngine()
      let players = try patterns.map { try engine.makePlayer(with: Self.pattern(from: $0)) }
      self.players = players
      for player in players {
        try player.start(atTime: CHHapticTimeImmediate)
      }
    }.runOnQueue(.main)

    AsyncFunction("stop") {
      self.stopPlayers()
    }.runOnQueue(.main)

    AsyncFunction("release") {
      self.shutDown()
    }.runOnQueue(.main)

    OnAppEntersBackground {
      DispatchQueue.main.async { self.shutDown() }
    }

    OnDestroy {
      DispatchQueue.main.async { self.shutDown() }
    }
  }

  private func startedEngine() throws -> CHHapticEngine {
    if let engine {
      try engine.start()
      return engine
    }
    let engine = try CHHapticEngine()
    // The film owns the sound. Without this the engine would take part in the audio session.
    engine.playsHapticsOnly = true
    engine.resetHandler = { [weak self] in
      // The system's haptic server restarted: the old players are gone, the next play() begins afresh.
      DispatchQueue.main.async { self?.players = [] }
    }
    try engine.start()
    self.engine = engine
    return engine
  }

  private func stopPlayers() {
    players.forEach { try? $0.stop(atTime: CHHapticTimeImmediate) }
    players = []
  }

  private func shutDown() {
    stopPlayers()
    engine?.stop()
    engine = nil
  }

  private static func pattern(from ahap: [String: Any]) throws -> CHHapticPattern {
    try CHHapticPattern(dictionary: Dictionary(uniqueKeysWithValues: ahap.map { (CHHapticPattern.Key(rawValue: $0.key), $0.value) }))
  }
}
