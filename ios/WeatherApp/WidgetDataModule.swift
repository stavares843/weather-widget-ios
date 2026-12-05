import Foundation
import WidgetKit
#if canImport(ActivityKit)
import ActivityKit
#endif

/// Identical copy of WeatherActivityAttributes in ios/weather/weatherLiveActivity.swift.
/// ActivityKit matches the app's and the widget's types by name, so keep the fields in sync.
#if canImport(ActivityKit)
@available(iOS 16.1, *)
struct WeatherActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var temperature: Int
    var emoji: String
    var updatedAt: Date
  }

  var city: String
  var unit: String
}
#endif

/// What JavaScript sends to the Live Activity methods (see src/services/widgetBridge.ts).
private struct LiveActivityPayload: Decodable {
  let city: String
  let unit: String
  let temperature: Int
  let emoji: String
  /// When the weather was fetched, in milliseconds since 1970 (JavaScript Date.getTime())
  let updatedAt: Double?

  var updatedDate: Date { updatedAt.map { Date(timeIntervalSince1970: $0 / 1000) } ?? Date() }
}

@objc(WidgetDataModule)
class WidgetDataModule: NSObject {
  
  private let appGroupId = "group.com.weatherapp.shared"
  private let widgetDataKey = "widget_weather_data"
  
  @objc
  func saveToAppGroup(_ data: String, resolver: RCTPromiseResolveBlock, rejecter: RCTPromiseRejectBlock) {
    guard let sharedDefaults = UserDefaults(suiteName: appGroupId) else {
      rejecter("ERROR", "Failed to access App Group", nil)
      return
    }
    
    sharedDefaults.set(data, forKey: widgetDataKey)
    
    if #available(iOS 14.0, *) {
      WidgetCenter.shared.reloadAllTimelines()
    }
    
    resolver(true)
  }
  
  @objc
  func loadFromAppGroup(_ resolver: RCTPromiseResolveBlock, rejecter: RCTPromiseRejectBlock) {
    guard let sharedDefaults = UserDefaults(suiteName: appGroupId) else {
      rejecter("ERROR", "Failed to access App Group", nil)
      return
    }
    
    let data = sharedDefaults.string(forKey: widgetDataKey)
    resolver(data)
  }
  
  @objc
  func reloadWidgets(_ resolver: RCTPromiseResolveBlock, rejecter: RCTPromiseRejectBlock) {
    if #available(iOS 14.0, *) {
      WidgetCenter.shared.reloadAllTimelines()
      resolver(true)
    } else {
      rejecter("ERROR", "WidgetKit not available on iOS < 14.0", nil)
    }
  }
  
  // MARK: - Live Activity

  private func decodePayload(_ json: String) -> LiveActivityPayload? {
    guard let data = json.data(using: .utf8) else { return nil }
    return try? JSONDecoder().decode(LiveActivityPayload.self, from: data)
  }

  /// Starts the Live Activity, or updates the one already running.
  @objc
  func startLiveActivity(_ json: String, resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    #if canImport(ActivityKit)
    guard #available(iOS 17.2, *) else {
      // The widget extension that draws the Live Activity requires iOS 17.2
      rejecter("UNSUPPORTED", "Live Activities in this app need iOS 17.2 or later", nil)
      return
    }
    guard ActivityAuthorizationInfo().areActivitiesEnabled else {
      rejecter("DISABLED", "Live Activities are turned off for this app in Settings", nil)
      return
    }
    guard let p = decodePayload(json) else {
      rejecter("BAD_DATA", "Invalid Live Activity data", nil)
      return
    }

    let state = WeatherActivityAttributes.ContentState(temperature: p.temperature, emoji: p.emoji, updatedAt: p.updatedDate)
    // Mark the content stale after an hour so iOS can show that it's old
    let content = ActivityContent(state: state, staleDate: Date().addingTimeInterval(60 * 60))

    if let running = Activity<WeatherActivityAttributes>.activities.first,
       running.attributes.city == p.city, running.attributes.unit == p.unit {
      Task {
        await running.update(content)
        resolver(true)
      }
      return
    }

    Task {
      // A different city or unit: end the old one and start a new one
      for activity in Activity<WeatherActivityAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      do {
        _ = try Activity.request(
          attributes: WeatherActivityAttributes(city: p.city, unit: p.unit),
          content: content,
          pushType: nil
        )
        resolver(true)
      } catch {
        rejecter("START_FAILED", error.localizedDescription, error)
      }
    }
    #else
    rejecter("UNSUPPORTED", "ActivityKit is not available", nil)
    #endif
  }

  /// Updates the running Live Activity, if there is one. Resolves false when none is running.
  @objc
  func updateLiveActivity(_ json: String, resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    #if canImport(ActivityKit)
    guard #available(iOS 17.2, *), let running = Activity<WeatherActivityAttributes>.activities.first else {
      resolver(false)
      return
    }
    guard let p = decodePayload(json) else {
      rejecter("BAD_DATA", "Invalid Live Activity data", nil)
      return
    }
    if running.attributes.city != p.city || running.attributes.unit != p.unit {
      startLiveActivity(json, resolver: resolver, rejecter: rejecter)
      return
    }
    let state = WeatherActivityAttributes.ContentState(temperature: p.temperature, emoji: p.emoji, updatedAt: p.updatedDate)
    Task {
      await running.update(ActivityContent(state: state, staleDate: Date().addingTimeInterval(60 * 60)))
      resolver(true)
    }
    #else
    resolver(false)
    #endif
  }

  @objc
  func endLiveActivity(_ resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    #if canImport(ActivityKit)
    guard #available(iOS 17.2, *) else {
      resolver(true)
      return
    }
    Task {
      for activity in Activity<WeatherActivityAttributes>.activities {
        await activity.end(nil, dismissalPolicy: .immediate)
      }
      resolver(true)
    }
    #else
    resolver(true)
    #endif
  }

  @objc
  func isLiveActivityRunning(_ resolver: @escaping RCTPromiseResolveBlock, rejecter: @escaping RCTPromiseRejectBlock) {
    #if canImport(ActivityKit)
    if #available(iOS 17.2, *) {
      resolver(!Activity<WeatherActivityAttributes>.activities.isEmpty)
      return
    }
    #endif
    resolver(false)
  }

  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}