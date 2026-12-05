# Weather Widget iOS (Expo + iOS Widget + Live Activity)

A React Native (Expo) weather app with a native iOS home screen widget and a Live Activity. Weather comes from [Open-Meteo](https://open-meteo.com), which needs no API key.

## Features
- Current weather for your location or any city you search, with today's high and low
- The next 12 hours as a chart, plus feels like, rain chance, wind and UV
- Colours that follow the sky: blue, grey or dark by day depending on the weather, and a dark view at night
- Celsius or Fahrenheit (km/h or mph for wind)
- **Home screen widget** (WidgetKit): shows the saved city and fetches fresh weather on its own every 30 minutes, so it stays current without opening the app
- **Live Activity** (ActivityKit, iOS 16.2+): "Show on Lock Screen" puts the current weather on the Lock Screen and in the Dynamic Island; it updates whenever the app refreshes

<p align="center">
  <img src="https://github.com/user-attachments/assets/12cd09b4-bff6-4747-b8c0-a11deb144391" 
       alt="Simulator Screenshot - iPhone 15 Pro - 2025-10-22 at 17 04 50" 
       height="700px" 
       style="border-radius:10px; margin-right:5px;"/>
  <img src="https://github.com/user-attachments/assets/088388f5-fb21-4aef-ad4d-4f931999248d" 
       alt="Simulator Screenshot - iPhone 15 Pro - 2025-10-22 at 17 00 51" 
       height="700px" 
       style="border-radius:10px;"/>
</p>

## How it fits together
- The app saves the current weather, location and unit to a shared App Group (`src/services/widgetBridge.ts` → `ios/WeatherApp/WidgetDataModule.swift`).
- The widget (`ios/weather/weather.swift`) reads that location and calls Open-Meteo itself, falling back to the saved value if the request fails.
- The Live Activity (`ios/weather/weatherLiveActivity.swift`) is started, updated and ended by the app through the same native module. iOS ends Live Activities after at most 8 hours.

## Setup
The `ios/` folder is committed because it contains the widget extension target, so you don't need `expo prebuild`. Don't run `expo prebuild --clean`: it would delete the widget target.

```
npm install
cd ios && pod install && cd ..
```

## Running the app
```
npx expo run:ios
```
or open `ios/WeatherApp.xcworkspace` in Xcode and run the `WeatherApp` scheme.

Expo Go can run the main screen, but not the widget or the Live Activity, because they need native code.

To try the widget, run the app once, then long-press the home screen and add the Weather widget. To try the Live Activity, tap "Show on Lock Screen" and lock the device (Dynamic Island needs an iPhone 14 Pro or later, or its simulator).

## Running on your own device
The App Group `group.com.weatherapp.shared` and the bundle IDs `com.weatherapp.main` and `com.weatherapp.main.weather` must belong to your Apple developer team. Change them in Xcode (Signing & Capabilities on both targets), in `app.config.ts`, and in the `APP_GROUP_ID` / `appGroupId` constants in `weather.swift`, `WidgetDataModule.swift` and `widgetBridge.ts`.

## CI
GitHub Actions type-checks the TypeScript and builds the app and widget for the simulator on every push and pull request.

## License
MIT
