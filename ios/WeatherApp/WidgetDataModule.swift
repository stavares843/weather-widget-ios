import Foundation
import WidgetKit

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
  
  @objc
  static func requiresMainQueueSetup() -> Bool {
    return false
  }
}