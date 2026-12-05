//
//  weatherLiveActivity.swift
//  weather
//
//  Created by Sara on 07/10/2025.
//

import ActivityKit
import WidgetKit
import SwiftUI

/// Shown on the Lock Screen and in the Dynamic Island while the app keeps it running.
/// The app target has an identical copy of this type in WidgetDataModule.swift:
/// ActivityKit matches the two by name, so keep the fields in sync.
struct WeatherActivityAttributes: ActivityAttributes {
    public struct ContentState: Codable, Hashable {
        var temperature: Int
        var emoji: String
        var updatedAt: Date
    }

    var city: String
    var unit: String
}

struct weatherLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: WeatherActivityAttributes.self) { context in
            // Lock Screen and notification banner
            HStack(spacing: 14) {
                Text(context.state.emoji)
                    .font(.system(size: 40))
                VStack(alignment: .leading, spacing: 2) {
                    Text(context.attributes.city)
                        .font(.headline)
                        .lineLimit(1)
                    Text("Updated \(context.state.updatedAt, style: .relative) ago")
                        .font(.caption)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                Text("\(context.state.temperature)°\(context.attributes.unit)")
                    .font(.system(size: 34, weight: .bold))
                    .monospacedDigit()
            }
            .padding()
            .activityBackgroundTint(Color(red: 0.2, green: 0.5, blue: 0.9).opacity(0.25))

        } dynamicIsland: { context in
            DynamicIsland {
                DynamicIslandExpandedRegion(.leading) {
                    Text(context.state.emoji)
                        .font(.system(size: 34))
                }
                DynamicIslandExpandedRegion(.trailing) {
                    Text("\(context.state.temperature)°")
                        .font(.system(size: 30, weight: .bold))
                        .monospacedDigit()
                }
                DynamicIslandExpandedRegion(.bottom) {
                    Text(context.attributes.city)
                        .font(.subheadline)
                        .lineLimit(1)
                }
            } compactLeading: {
                Text(context.state.emoji)
            } compactTrailing: {
                Text("\(context.state.temperature)°")
                    .monospacedDigit()
            } minimal: {
                Text("\(context.state.temperature)°")
                    .monospacedDigit()
            }
        }
    }
}

extension WeatherActivityAttributes {
    fileprivate static var preview: WeatherActivityAttributes {
        WeatherActivityAttributes(city: "Lisbon, Portugal", unit: "C")
    }
}

extension WeatherActivityAttributes.ContentState {
    fileprivate static var sunny: WeatherActivityAttributes.ContentState {
        .init(temperature: 21, emoji: "☀️", updatedAt: .now.addingTimeInterval(-300))
    }
    fileprivate static var rainy: WeatherActivityAttributes.ContentState {
        .init(temperature: 14, emoji: "🌧️", updatedAt: .now)
    }
}

#Preview("Lock Screen", as: .content, using: WeatherActivityAttributes.preview) {
    weatherLiveActivity()
} contentStates: {
    WeatherActivityAttributes.ContentState.sunny
    WeatherActivityAttributes.ContentState.rainy
}
