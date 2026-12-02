
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

app.get("/", (req, res) => {
  res.json({
    name: "Rio Music Space",
    status: "online",
    version: "2.0.0"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Rio API работает!",
    youtube: Boolean(process.env.YOUTUBE_API_KEY)
  });
});

// Поиск через iTunes
async function searchITunes(query) {
  const url = new URL("https://itunes.apple.com/search");

  url.searchParams.set("term", query);
  url.searchParams.set("media", "music");
  url.searchParams.set("limit", "20");

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("iTunes API unavailable");
  }

  const data = await response.json();

  return data.results.map(track => ({
    id: "itunes_" + track.trackId,
    title: track.trackName,
    artist: track.artistName,
    album: track.collectionName,
    artwork: track.artworkUrl100
      ? track.artworkUrl100.replace("100x100", "600x600")
      : null,
    previewUrl: track.previewUrl || null,
    youtubeUrl: null,
    duration: track.trackTimeMillis || null,
    source: "iTunes",
    type: "track"
  }));
}

// Поиск через YouTube
async function searchYouTube(query) {
  const apiKey = process.env.YOUTUBE_API_KEY;

  if (!apiKey) {
    throw new Error("YouTube API key is missing");
  }

  const url = new URL(
    "https://www.googleapis.com/youtube/v3/search"
  );

  url.searchParams.set("part", "snippet");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", "20");
  url.searchParams.set("key", apiKey);

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok) {
    throw new Error(
      data.error?.message || "YouTube API unavailable"
    );
  }

  return (data.items || [])
    .filter(item => item.id?.videoId)
    .map(item => {
      const videoId = item.id.videoId;
      const snippet = item.snippet;

      return {
        id: "youtube_" + videoId,
        title: snippet.title,
        artist: snippet.channelTitle,
        album: "YouTube",
        artwork:
          snippet.thumbnails?.high?.url ||
          snippet.thumbnails?.medium?.url ||
          snippet.thumbnails?.default?.url ||
          null,
        previewUrl: null,
        youtubeUrl:
          "https://www.youtube.com/watch?v=" + videoId,
        videoId: videoId,
        duration: null,
        source: "YouTube",
        type: "video"
      };
    });
}

// Общий музыкальный поиск Rio
app.get("/api/search", async (req, res) => {
  const query = String(req.query.q || "").trim();
  const source = String(req.query.source || "all");

  if (!query) {
    return res.status(400).json({
      success: false,
      message: "Введите название песни или исполнителя"
    });
  }

  if (query.length > 150) {
    return res.status(400).json({
      success: false,
      message: "Слишком длинный поисковый запрос"
    });
  }

  const tasks = [];

  if (source === "all" || source === "youtube") {
    tasks.push({
      name: "YouTube",
      promise: searchYouTube(query)
    });
  }

  if (source === "all" || source === "itunes") {
    tasks.push({
      name: "iTunes",
      promise: searchITunes(query)
    });
  }

  if (!tasks.length) {
    return res.status(400).json({
      success: false,
      message: "Неизвестный источник поиска"
    });
  }

  const results = await Promise.allSettled(
    tasks.map(task => task.promise)
  );

  let tracks = [];
  const errors = [];

  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      tracks = tracks.concat(result.value);
    } else {
      console.error(
        tasks[index].name + " search error:",
        result.reason.message
      );

      errors.push(tasks[index].name);
    }
  });

  res.json({
    success: true,
    query: query,
    total: tracks.length,
    tracks: tracks,
    errors: errors
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log("Rio API running on port " + PORT);
});
    
