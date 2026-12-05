//
//  weather.swift
//  weather
//
//  Created by Sara on 07/10/2025.
//

import WidgetKit
import SwiftUI

// MARK: - Constants

private let APP_GROUP_ID = "group.com.weatherapp.shared"
private let WEATHER_KEY  = "widget_weather_data"

// MARK: - Data Models

/// What the app saves to the App Group (see src/services/widgetBridge.ts).
/// latitude, longitude and unit are optional so older saved data still decodes.
struct WeatherData: Codable {
    var city: String
    var temp: Double
    var emoji: String
    var updatedAt: Date
    var latitude: Double?
    var longitude: Double?
    var unit: String?
}

struct WeatherEntry: TimelineEntry {
    let date: Date
    let city: String
    let temperature: Int
    let emoji: String
    let lastUpdated: Date

    static var placeholder: WeatherEntry {
        WeatherEntry(
            date: Date(),
            city: "Open the app",
            temperature: 0,
            emoji: "☀️",
            lastUpdated: Date()
        )
    }

    init(date: Date, city: String, temperature: Int, emoji: String, lastUpdated: Date) {
        self.date = date
        self.city = city
        self.temperature = temperature
        self.emoji = emoji
        self.lastUpdated = lastUpdated
    }

    init(_ w: WeatherData) {
        self.init(date: Date(), city: w.city, temperature: Int(w.temp.rounded()), emoji: w.emoji, lastUpdated: w.updatedAt)
    }
}

/// Same mapping as weatherCodeToEmoji in src/types/weather.ts (WMO weather codes):
/// at night, clear and cloudy skies use the moon.
func weatherEmoji(for code: Int, isDay: Bool = true) -> String {
    switch code {
    case 0, 1: return isDay ? "☀️" : "🌙"
    case 2, 3: return isDay ? "⛅️" : "☁️"
    case 45...48: return "🌫️"
    case 51...67: return "🌧️"
    case 71...77: return "❄️"
    case 80...99: return "⛈️"
    default: return isDay ? "☀️" : "🌙"
    }
}

// MARK: - Storage

enum WeatherStore {
    static func load() -> WeatherData? {
        guard let ud = UserDefaults(suiteName: APP_GROUP_ID) else { return nil }

        let payload: Data
        if let d = ud.data(forKey: WEATHER_KEY) {
            payload = d
        } else if let s = ud.string(forKey: WEATHER_KEY)?.data(using: .utf8) {
            payload = s
        } else {
            return nil
        }

        let decoder = JSONDecoder()
        // ISO8601 with or without fractional seconds (JavaScript's toISOString has them)
        let isoFrac = ISO8601DateFormatter()
        isoFrac.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        decoder.dateDecodingStrategy = .custom { dec in
            let c = try dec.singleValueContainer()
            let s = try c.decode(String.self)
            if let d = isoFrac.date(from: s) { return d }
            if let d = ISO8601DateFormatter().date(from: s) { return d }
            throw DecodingError.dataCorrupted(.init(codingPath: c.codingPath, debugDescription: "Invalid ISO8601 date: \(s)"))
        }
        return try? decoder.decode(WeatherData.self, from: payload)
    }

    static func save(_ w: WeatherData) {
        guard let ud = UserDefaults(suiteName: APP_GROUP_ID) else { return }
        let encoder = JSONEncoder()
        encoder.dateEncodingStrategy = .iso8601
        if let data = try? encoder.encode(w), let json = String(data: data, encoding: .utf8) {
            ud.set(json, forKey: WEATHER_KEY)
        }
    }
}

// MARK: - Open-Meteo

private struct OpenMeteoResponse: Decodable {
    struct Current: Decodable {
        let temperature_2m: Double
        let weather_code: Int
        let is_day: Int?
    }
    let current: Current
}

/// Fetches current weather for the saved location. Calls back with nil on any failure.
func fetchCurrentWeather(for saved: WeatherData, completion: @escaping (WeatherData?) -> Void) {
    guard let lat = saved.latitude, let lon = saved.longitude else { return completion(nil) }

    var components = URLComponents(string: "https://api.open-meteo.com/v1/forecast")!
    components.queryItems = [
        URLQueryItem(name: "latitude", value: String(lat)),
        URLQueryItem(name: "longitude", value: String(lon)),
        URLQueryItem(name: "current", value: "temperature_2m,weather_code,is_day"),
        URLQueryItem(name: "temperature_unit", value: saved.unit == "F" ? "fahrenheit" : "celsius"),
        URLQueryItem(name: "timezone", value: "auto"),
    ]
    guard let url = components.url else { return completion(nil) }

    var request = URLRequest(url: url)
    request.timeoutInterval = 15
    URLSession.shared.dataTask(with: request) { data, response, _ in
        guard let data,
              let http = response as? HTTPURLResponse, http.statusCode == 200,
              let decoded = try? JSONDecoder().decode(OpenMeteoResponse.self, from: data)
        else { return completion(nil) }

        var fresh = saved
        fresh.temp = decoded.current.temperature_2m
        fresh.emoji = weatherEmoji(for: decoded.current.weather_code, isDay: decoded.current.is_day != 0)
        fresh.updatedAt = Date()
        completion(fresh)
    }.resume()
}

// MARK: - Timeline Provider

struct WeatherProvider: TimelineProvider {
    /// How often the widget asks for fresh weather. iOS may refresh less often to save battery.
    private let refreshInterval: TimeInterval = 30 * 60

    func placeholder(in context: Context) -> WeatherEntry {
        .placeholder
    }

    func getSnapshot(in context: Context, completion: @escaping (WeatherEntry) -> Void) {
        if context.isPreview {
            completion(.placeholder)
            return
        }
        completion(WeatherStore.load().map(WeatherEntry.init) ?? .placeholder)
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<WeatherEntry>) -> Void) {
        let next = Date().addingTimeInterval(refreshInterval)

        guard let saved = WeatherStore.load() else {
            // Nothing saved yet: the app hasn't been opened. Saving in the app reloads the widget.
            completion(Timeline(entries: [.placeholder], policy: .after(next)))
            return
        }

        fetchCurrentWeather(for: saved) { fresh in
            if let fresh {
                WeatherStore.save(fresh)
            }
            completion(Timeline(entries: [WeatherEntry(fresh ?? saved)], policy: .after(next)))
        }
    }
}

// MARK: - Widget View

struct WeatherWidgetView: View {
    var entry: WeatherEntry

    var body: some View {
        ZStack {
            // Background gradient (full-bleed)
            LinearGradient(
                gradient: Gradient(colors: [
                    Color(red: 0.4, green: 0.7, blue: 1.0),
                    Color(red: 0.2, green: 0.5, blue: 0.9)
                ]),
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            VStack(spacing: 8) {
                // City name
                Text(entry.city)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(.white)
                    .lineLimit(1)
                    .minimumScaleFactor(0.7)

                // Weather emoji
                Text(entry.emoji)
                    .font(.system(size: 40))

                // Temperature
                Text("\(entry.temperature)°")
                    .font(.system(size: 32, weight: .bold))
                    .foregroundColor(.white)

                // Last updated
                Text("Updated \(timeAgo(from: entry.lastUpdated))")
                    .font(.system(size: 10))
                    .foregroundColor(.white.opacity(0.8))
            }
            .padding()
        }
        // NOTE: Removed extra clipShape/background to prevent white side padding
    }

    // MARK: - Helper Functions

    private func timeAgo(from date: Date) -> String {
        let minutes = Int(Date().timeIntervalSince(date) / 60)
        if minutes < 1 {
            return "just now"
        } else if minutes < 60 {
            return "\(minutes)m ago"
        } else {
            let hours = minutes / 60
            return "\(hours)h ago"
        }
    }
}

// MARK: - Widget Configuration

struct WeatherWidget: Widget {
    let kind: String = "weather"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: WeatherProvider()) { entry in
            WeatherWidgetView(entry: entry)
                .containerBackground(.fill.tertiary, for: .widget)
        }
        .contentMarginsDisabled() // ⟵ Removes the white padding on sides
        .configurationDisplayName("Weather")
        .description("Shows your local weather at a glance")
        .supportedFamilies([.systemSmall])
    }
}

// MARK: - Preview

#Preview(as: .systemSmall) {
    WeatherWidget()
} timeline: {
    WeatherEntry(
        date: .now,
        city: "San Francisco, US",
        temperature: 72,
        emoji: "☀️",
        lastUpdated: Date().addingTimeInterval(-300)
    )
    WeatherEntry(
        date: .now,
        city: "New York, US",
        temperature: 65,
        emoji: "🌧️",
        lastUpdated: Date().addingTimeInterval(-600)
    )
}
