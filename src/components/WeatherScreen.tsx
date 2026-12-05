import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Platform,
  Pressable,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import { useWeather } from '../context/WeatherContext';
import { getCurrentLocation, LocationError, isLocationAvailable } from '../services/locationService';
import { getCurrentWeather, searchLocations } from '../services/weatherApi';
import {
  weatherCodeToEmoji,
  weatherCodeToText,
  celsiusToFahrenheit,
  Location,
  HourlyPoint,
} from '../types/weather';
import { skyPalette, SkyPalette } from '../theme/sky';
import {
  endLiveActivity,
  isLiveActivityRunning,
  isLiveActivitySupported,
  startLiveActivity,
} from '../services/widgetBridge';

const DEBOUNCE_MS = 350;

const WeatherScreen: React.FC = () => {
  const {
    state,
    setLoading,
    setWeather,
    setError,
    clearError,
    setSavedLocation,
    setTemperatureUnit,
    setLocationPermission,
    getWidgetSnapshot,
  } = useWeather();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Location[]>([]);
  const [searching, setSearching] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [liveActivityOn, setLiveActivityOn] = useState(false);

  useEffect(() => {
    isLiveActivityRunning().then(setLiveActivityOn);
  }, []);

  const toggleLiveActivity = useCallback(async () => {
    try {
      if (liveActivityOn) {
        await endLiveActivity();
        setLiveActivityOn(false);
        return;
      }
      const snapshot = getWidgetSnapshot();
      if (!snapshot) return;
      await startLiveActivity(snapshot);
      setLiveActivityOn(true);
    } catch (e) {
      Alert.alert('Lock Screen', e instanceof Error ? e.message : 'Could not start the Live Activity.');
    }
  }, [getWidgetSnapshot, liveActivityOn]);

  // ——— Initial load, once the saved city has been read from storage
  useEffect(() => {
    if (state.hydrated) loadInitial();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.hydrated]);

  const loadInitial = useCallback(async () => {
    setLoading(true);
    try {
      if (state.savedLocation) {
        await loadForLocation(state.savedLocation);
        return;
      }
      const available = await isLocationAvailable();
      if (available) {
        await loadForCurrentLocation();
      } else {
        setLocationPermission(false);
        setError('Location access denied. Search for a city to see the weather.');
      }
    } catch (e) {
      console.error('Initial load error:', e);
      setError('Failed to load weather. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [setError, setLoading, setLocationPermission, state.savedLocation]);

  const loadForCurrentLocation = useCallback(async () => {
    try {
      const coords = await getCurrentLocation();
      setLocationPermission(true);

      const weather = await getCurrentWeather(coords);
      setWeather(weather);
      setSavedLocation(weather.location);
    } catch (e) {
      if (e instanceof LocationError) {
        setLocationPermission(false);
        if (e.type === 'permission_denied') {
          setError('Location permission denied. Please search for a city instead.');
        } else {
          setError(`Location unavailable: ${e.message}`);
        }
      } else {
        setError('Failed to get your location. Please try again.');
      }
    }
  }, [setError, setLocationPermission, setSavedLocation, setWeather]);

  const loadForLocation = useCallback(
    async (location: Location) => {
      try {
        const weather = await getCurrentWeather(
          { latitude: location.latitude, longitude: location.longitude },
          location
        );
        setWeather(weather);
        setSavedLocation(location);
      } catch {
        setError('Failed to load weather for this location.');
      }
    },
    [setError, setSavedLocation, setWeather]
  );

  // ——— Pull to refresh
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadInitial();
    setRefreshing(false);
  }, [loadInitial]);

  // ——— Debounced search
  const debounceRef = useRef<NodeJS.Timeout | null>(null);
  const onChangeQuery = useCallback((text: string) => {
    setQuery(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (!text.trim()) {
      setResults([]);
      setSearching(false);
      return;
    }

    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await searchLocations(text.trim());
        setResults(res);
      } catch (e) {
        console.error('Search error:', e);
        Alert.alert('Search Error', 'Failed to search locations. Please try again.');
      } finally {
        setSearching(false);
      }
    }, DEBOUNCE_MS);
  }, []);

  const onSelectLocation = useCallback(
    async (loc: Location) => {
      Keyboard.dismiss();
      setQuery('');
      setResults([]);
      setLoading(true);
      try {
        await loadForLocation(loc);
      } finally {
        setLoading(false);
      }
    },
    [loadForLocation, setLoading]
  );

  const toggleUnit = useCallback(() => {
    setTemperatureUnit(state.temperatureUnit === 'C' ? 'F' : 'C');
  }, [setTemperatureUnit, state.temperatureUnit]);

  // Convert a °C value to the chosen unit, rounded, without the unit letter
  const deg = useCallback(
    (c: number) => `${Math.round(state.temperatureUnit === 'F' ? celsiusToFahrenheit(c) : c)}°`,
    [state.temperatureUnit]
  );

  const weather = state.currentWeather;
  // Before the first load, use the day palette for clear sky
  const palette = useMemo(
    () => skyPalette(weather?.weatherCode ?? 0, weather?.details?.isDay ?? true),
    [weather]
  );

  // ——— Renderers
  const renderSearchItem = useCallback(
    ({ item }: { item: Location }) => (
      <Pressable
        style={[styles.searchItem, { borderBottomColor: palette.glass }]}
        onPress={() => onSelectLocation(item)}
      >
        <Text style={[styles.searchItemText, { color: palette.text }]}>
          {item.name}
          {item.region ? `, ${item.region}` : ''}
          {item.country ? `, ${item.country}` : ''}
        </Text>
      </Pressable>
    ),
    [onSelectLocation, palette]
  );

  const keyExtractor = useCallback((item: Location) => `${item.latitude}-${item.longitude}`, []);

  // ——— UI
  const isSearching = query.trim().length > 0;
  const text = { color: palette.text };
  const subtle = { color: palette.subtle };
  const glass = { backgroundColor: palette.glass };

  return (
    <LinearGradient colors={palette.gradient} style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <StatusBar style={palette.statusBar} />

        <View style={styles.topBar}>
          <TextInput
            style={[styles.searchInput, glass, text]}
            placeholder="Search for a city"
            placeholderTextColor={palette.subtle}
            value={query}
            onChangeText={onChangeQuery}
            autoCorrect={false}
            clearButtonMode="while-editing"
            returnKeyType="search"
            onSubmitEditing={Keyboard.dismiss}
          />
          <Pressable
            style={[styles.unitBtn, glass]}
            onPress={toggleUnit}
            accessibilityRole="button"
            accessibilityLabel={`Show temperatures in ${state.temperatureUnit === 'C' ? 'Fahrenheit' : 'Celsius'}`}
          >
            <Text style={[styles.unitBtnText, text]}>°{state.temperatureUnit}</Text>
          </Pressable>
        </View>

        {isSearching ? (
          <View style={[styles.panel, glass, styles.searchPanel]}>
            {searching ? (
              <View style={styles.centerRow}>
                <ActivityIndicator color={palette.text} />
                <Text style={subtle}>Searching…</Text>
              </View>
            ) : results.length ? (
              <FlatList
                data={results}
                renderItem={renderSearchItem}
                keyExtractor={keyExtractor}
                keyboardShouldPersistTaps="handled"
              />
            ) : (
              <Text style={[styles.message, subtle]}>No places match “{query}”. Check the spelling or try a bigger city nearby.</Text>
            )}
          </View>
        ) : (
          <ScrollView
            style={styles.fill}
            contentContainerStyle={styles.scrollContent}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={palette.text} />}
            keyboardShouldPersistTaps="handled"
          >
            {state.isLoading && !refreshing ? (
              <View style={styles.center}>
                <ActivityIndicator color={palette.text} />
                <Text style={subtle}>Loading weather…</Text>
              </View>
            ) : state.error ? (
              <View style={[styles.panel, glass, styles.center]}>
                <Text style={[styles.message, text]}>{state.error}</Text>
                <Pressable
                  style={[styles.btn, { backgroundColor: palette.accent }]}
                  onPress={() => {
                    clearError();
                    loadInitial();
                  }}
                >
                  <Text style={[styles.btnText, { color: palette.onAccent }]}>Try again</Text>
                </Pressable>
              </View>
            ) : weather ? (
              <>
                <View style={styles.hero}>
                  <Text style={[styles.city, text]} numberOfLines={1}>
                    {weather.location.name}
                  </Text>
                  <Text style={[styles.bigTemp, text]}>{deg(weather.temperature)}</Text>
                  <Text style={[styles.condition, text]}>
                    {weatherCodeToEmoji(weather.weatherCode, weather.details?.isDay ?? true)} {weatherCodeToText(weather.weatherCode)}
                  </Text>
                  {weather.details ? (
                    <Text style={[styles.highLow, subtle]}>
                      H {deg(weather.details.high)}   L {deg(weather.details.low)}
                    </Text>
                  ) : null}
                </View>

                {weather.details?.hourly.length ? (
                  <HourlyChart hours={weather.details.hourly} deg={deg} palette={palette} />
                ) : null}

                {weather.details ? (
                  <View style={styles.stats}>
                    <Stat label="Feels like" value={deg(weather.details.feelsLike)} palette={palette} />
                    <Stat
                      label="Rain chance"
                      value={
                        weather.details.hourly[0]?.precipitationProbability != null
                          ? `${weather.details.hourly[0].precipitationProbability}%`
                          : '–'
                      }
                      palette={palette}
                    />
                    <Stat
                      label="Wind"
                      value={
                        state.temperatureUnit === 'F'
                          ? `${Math.round(weather.details.windSpeed * 0.621371)} mph`
                          : `${Math.round(weather.details.windSpeed)} km/h`
                      }
                      palette={palette}
                    />
                    <Stat
                      label="UV max"
                      value={weather.details.uvMax != null ? String(Math.round(weather.details.uvMax)) : '–'}
                      palette={palette}
                    />
                  </View>
                ) : null}

                {Platform.OS === 'ios' && isLiveActivitySupported() ? (
                  <Pressable
                    style={[styles.btn, styles.wide, { backgroundColor: palette.accent }]}
                    onPress={toggleLiveActivity}
                    accessibilityRole="button"
                  >
                    <Text style={[styles.btnText, { color: palette.onAccent }]}>
                      {liveActivityOn ? 'Remove from Lock Screen' : 'Show on Lock Screen'}
                    </Text>
                  </Pressable>
                ) : null}

                <Text style={[styles.updated, subtle]}>
                  Updated {weather.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} · pull to refresh
                </Text>
              </>
            ) : (
              <View style={[styles.panel, glass, styles.center]}>
                <Text style={[styles.message, text]}>Search for a city to see its weather.</Text>
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
    </LinearGradient>
  );
};

/* ——— Small presentational components ——— */

const Stat: React.FC<{ label: string; value: string; palette: SkyPalette }> = ({ label, value, palette }) => (
  <View style={[styles.stat, { backgroundColor: palette.glass }]}>
    <Text style={[styles.statLabel, { color: palette.subtle }]}>{label}</Text>
    <Text style={[styles.statValue, { color: palette.text }]}>{value}</Text>
  </View>
);

/** Next hours as columns: each dot sits higher the warmer that hour is. */
const CHART_HEIGHT = 70;
const HourlyChart: React.FC<{ hours: HourlyPoint[]; deg: (c: number) => string; palette: SkyPalette }> = ({
  hours,
  deg,
  palette,
}) => {
  const temps = hours.map((h) => h.temperature);
  const min = Math.min(...temps);
  const range = Math.max(...temps) - min || 1;
  return (
    <View style={[styles.panel, { backgroundColor: palette.glass }]}>
      <Text style={[styles.panelLabel, { color: palette.subtle }]}>Next 12 hours</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hours}>
        {hours.map((h, i) => {
          const y = ((h.temperature - min) / range) * CHART_HEIGHT;
          return (
            <View key={h.time} style={styles.hour} accessible accessibilityLabel={`${i === 0 ? 'Now' : h.time.slice(11, 16)}, ${deg(h.temperature)}, ${weatherCodeToText(h.weatherCode)}`}>
              <Text style={[styles.hourTemp, { color: palette.text }]}>{deg(h.temperature)}</Text>
              <View style={styles.track}>
                <View style={[styles.bar, { height: y + 8, backgroundColor: palette.accent }]} />
              </View>
              <Text style={styles.hourIcon}>{weatherCodeToEmoji(h.weatherCode, h.isDay)}</Text>
              <Text style={[styles.hourTime, { color: palette.subtle }]}>{i === 0 ? 'Now' : h.time.slice(11, 13) + 'h'}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
};

/* ——— Styles ——— */

const styles = StyleSheet.create({
  fill: { flex: 1 },

  topBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: Platform.select({ ios: 8, default: 16 }),
    paddingBottom: 8,
  },
  searchInput: { flex: 1, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 11, fontSize: 16 },
  unitBtn: { borderRadius: 12, paddingHorizontal: 14, justifyContent: 'center', minWidth: 52, alignItems: 'center' },
  unitBtnText: { fontWeight: '600', fontSize: 16 },

  searchPanel: { marginHorizontal: 16, maxHeight: 320, paddingVertical: 4 },
  searchItem: { paddingHorizontal: 14, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
  searchItemText: { fontSize: 16 },

  scrollContent: { flexGrow: 1, paddingHorizontal: 16, paddingBottom: 32 },
  center: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: 40 },
  centerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 20 },
  message: { fontSize: 16, textAlign: 'center', lineHeight: 22, padding: 16 },

  hero: { alignItems: 'center', paddingTop: 24, paddingBottom: 20 },
  city: { fontSize: 28, fontWeight: '500' },
  bigTemp: { fontSize: 96, fontWeight: '200', lineHeight: 104, marginLeft: 24, fontVariant: ['tabular-nums'] },
  condition: { fontSize: 18, fontWeight: '500' },
  highLow: { fontSize: 16, marginTop: 4, fontVariant: ['tabular-nums'] },

  panel: { borderRadius: 18, padding: 14, marginTop: 12 },
  panelLabel: { fontSize: 13, marginBottom: 10 },
  hours: { gap: 14, paddingRight: 4 },
  hour: { alignItems: 'center', width: 40 },
  hourTemp: { fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  track: { height: CHART_HEIGHT + 8, justifyContent: 'flex-end', marginVertical: 6 },
  bar: { width: 6, borderRadius: 3, opacity: 0.85 },
  hourIcon: { fontSize: 18 },
  hourTime: { fontSize: 12, marginTop: 2 },

  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  stat: { flexGrow: 1, flexBasis: '45%', borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  statLabel: { fontSize: 13 },
  statValue: { fontSize: 22, fontWeight: '600', marginTop: 2, fontVariant: ['tabular-nums'] },

  btn: { borderRadius: 14, paddingHorizontal: 24, paddingVertical: 14, alignItems: 'center' },
  wide: { marginTop: 16 },
  btnText: { fontWeight: '600', fontSize: 16 },
  updated: { textAlign: 'center', fontSize: 13, marginTop: 14 },
});

export default WeatherScreen;
