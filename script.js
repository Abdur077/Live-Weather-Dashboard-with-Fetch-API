const form = document.getElementById("search-form");
const cityInput = document.getElementById("city-input");
const searchButton = document.getElementById("search-button");
const statusMessage = document.getElementById("status");
const weatherContent = document.getElementById("weather-content");

const weatherDescriptions = {
  0: ["Clear sky", "☀️"], 1: ["Mainly clear", "🌤️"], 2: ["Partly cloudy", "⛅"],
  3: ["Overcast", "☁️"], 45: ["Fog", "🌫️"], 48: ["Depositing rime fog", "🌫️"],
  51: ["Light drizzle", "🌦️"], 53: ["Drizzle", "🌦️"], 55: ["Heavy drizzle", "🌧️"],
  56: ["Freezing drizzle", "🌧️"], 57: ["Freezing drizzle", "🌧️"],
  61: ["Light rain", "🌦️"], 63: ["Rain", "🌧️"], 65: ["Heavy rain", "🌧️"],
  66: ["Freezing rain", "🌧️"], 67: ["Heavy freezing rain", "🌧️"],
  71: ["Light snow", "🌨️"], 73: ["Snow", "🌨️"], 75: ["Heavy snow", "❄️"],
  77: ["Snow grains", "❄️"], 80: ["Rain showers", "🌦️"], 81: ["Rain showers", "🌧️"],
  82: ["Heavy rain showers", "⛈️"], 85: ["Snow showers", "🌨️"], 86: ["Heavy snow showers", "❄️"],
  95: ["Thunderstorm", "⛈️"], 96: ["Thunderstorm with hail", "⛈️"], 99: ["Thunderstorm with hail", "⛈️"]
};

function weatherInfo(code) {
  return weatherDescriptions[code] || ["Unknown conditions", "🌡️"];
}

function showStatus(message, isError = false) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", isError);
}

function formatDay(dateString) {
  return new Date(`${dateString}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" });
}

function renderForecast(daily) {
  const forecastList = document.getElementById("forecast-list");
  forecastList.replaceChildren();

  daily.time.slice(1, 6).forEach((date, index) => {
    const dayIndex = index + 1;
    const [description, icon] = weatherInfo(daily.weather_code[dayIndex]);
    const card = document.createElement("article");
    card.className = "forecast-day";

    const day = document.createElement("p");
    day.className = "day";
    day.textContent = formatDay(date);

    const weatherIcon = document.createElement("p");
    weatherIcon.className = "icon";
    weatherIcon.textContent = icon;
    weatherIcon.setAttribute("aria-label", description);

    const range = document.createElement("p");
    range.className = "range";
    range.textContent = `${Math.round(daily.temperature_2m_max[dayIndex])}° / ${Math.round(daily.temperature_2m_min[dayIndex])}°`;

    const rain = document.createElement("p");
    rain.className = "rain";
    rain.textContent = `Rain ${Math.round(daily.precipitation_probability_max[dayIndex] ?? 0)}%`;

    card.append(day, weatherIcon, range, rain);
    forecastList.append(card);
  });
}

async function getWeather(city) {
  const geoUrl = new URL("https://geocoding-api.open-meteo.com/v1/search");
  geoUrl.search = new URLSearchParams({ name: city, count: "1", language: "en", format: "json" });

  const geoResponse = await fetch(geoUrl);
  if (!geoResponse.ok) throw new Error("City search is temporarily unavailable. Please try again.");
  const geoData = await geoResponse.json();
  const place = geoData.results?.[0];
  if (!place) throw new Error(`We couldn't find "${city}". Check the spelling or try another city.`);

  const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
  weatherUrl.search = new URLSearchParams({
    latitude: place.latitude,
    longitude: place.longitude,
    current: "temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m",
    daily: "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    timezone: "auto",
    forecast_days: "6"
  });

  const weatherResponse = await fetch(weatherUrl);
  if (!weatherResponse.ok) throw new Error("Weather data could not be loaded. Please try again.");
  const data = await weatherResponse.json();
  if (!data.current || !data.daily) throw new Error("Weather information is incomplete for this location.");

  return { place, data };
}

function renderWeather(place, data) {
  const current = data.current;
  const todayIndex = 0;
  const [description, icon] = weatherInfo(current.weather_code);

  document.getElementById("city-name").textContent =
    [place.name, place.admin1, place.country].filter(Boolean).join(", ");
  document.getElementById("local-time").textContent =
    `Local time · ${current.time.replace("T", " ")}`;
  document.getElementById("current-icon").textContent = icon;
  document.getElementById("current-temp").textContent = Math.round(current.temperature_2m);
  document.getElementById("current-description").textContent = description;
  document.getElementById("feels-like").textContent =
    `Feels like ${Math.round(current.apparent_temperature)}°C`;
  document.getElementById("humidity").textContent = `${current.relative_humidity_2m}%`;
  document.getElementById("wind").textContent = `${Math.round(current.wind_speed_10m)} km/h`;
  document.getElementById("high-low").textContent =
    `${Math.round(data.daily.temperature_2m_max[todayIndex])}° / ${Math.round(data.daily.temperature_2m_min[todayIndex])}°`;

  renderForecast(data.daily);
  weatherContent.hidden = false;
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const city = cityInput.value.trim();

  if (!city) {
    weatherContent.hidden = true;
    showStatus("Please enter a city name before searching.", true);
    cityInput.focus();
    return;
  }
  if (!/^[\p{L}\p{M} .,'-]+$/u.test(city)) {
    weatherContent.hidden = true;
    showStatus("Please use a valid city name.", true);
    cityInput.focus();
    return;
  }

  searchButton.disabled = true;
  searchButton.textContent = "Loading…";
  showStatus(`Fetching weather for ${city}…`);

  try {
    const { place, data } = await getWeather(city);
    renderWeather(place, data);
    showStatus(`Weather successfully updated for ${place.name}.`);
  } catch (error) {
    weatherContent.hidden = true;
    showStatus(error.message || "Something went wrong. Please try again.", true);
  } finally {
    searchButton.disabled = false;
    searchButton.textContent = "Search";
  }
});
