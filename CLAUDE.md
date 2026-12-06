# CLAUDE.md

A React Native (Expo) weather app with a native iOS home screen widget and a Live Activity. Weather comes from Open-Meteo, which needs no API key.

## Layout
- `App.tsx`, `src/`: the React Native app. `src/services/widgetBridge.ts` saves data for the widget.
- `ios/WeatherApp/`: the native app. `WidgetDataModule.swift` writes to the shared App Group and drives the Live Activity.
- `ios/weather/`: the widget extension (`weather.swift`) and the Live Activity (`weatherLiveActivity.swift`).
- `app.config.ts`: Expo config with the bundle ID, App Group and Live Activity setting.

## Build and test (as CI runs them)
- Type check: `npm ci && npx tsc --noEmit`
- iOS build: `npm ci`, `pod install` in `ios/`, then `xcodebuild build -workspace ios/WeatherApp.xcworkspace -scheme WeatherApp -configuration Debug -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO`
- CI (`.github/workflows/ci.yml`) runs both on pushes to `main` and on pull requests, with Node 26. The type check runs on `ubuntu-latest`, the iOS build on `macos-26`. There are no unit tests.
- Run locally with `npx expo run:ios`. Expo Go can't run the widget or the Live Activity.

## Rules
- `ios/` is committed because it holds the widget target. Never run `expo prebuild --clean`: it deletes the widget target.
- The App Group `group.com.weatherapp.shared` and the bundle IDs must match in Xcode, `app.config.ts`, `weather.swift`, `WidgetDataModule.swift` and `widgetBridge.ts`. Change them everywhere at once.
- `WeatherActivityAttributes` is copied in `WidgetDataModule.swift` and `weatherLiveActivity.swift`. ActivityKit matches them by name, so keep the fields in sync.
- Keep `ios/WeatherApp/Info.plist` and `ios/weather/Info.plist` committed. The `.gitignore` re-includes them on purpose.
- Keep the design mockup (`docs/design-mockup.png`) in the README. Do not remove it without asking.
