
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
    version: "1.0.0"
  });
});

app.get("/api/health", (req, res) => {
  res.json({
    success: true,
    message: "Rio API работает!"
  });
});

// Поиск музыки через iTunes Search API
app.get("/api/search", async (req, res) => {
  try {
    const query = req.query.q;

    if (!query || !query.trim()) {
      return res.status(400).json({
        success: false,
        message: "Введите название песни или исполнителя"
      });
    }

    const url = new URL(
      "https://itunes.apple.com/search"
    );

    url.searchParams.set("term", query);
    url.searchParams.set("media", "music");
    url.searchParams.set("limit", "25");

    const response = await fetch(url);

    if (!response.ok) {
      throw new Error("Music API unavailable");
    }

    const data = await response.json();

    const tracks = data.results.map(track => ({
      id: track.trackId,
      title: track.trackName,
      artist: track.artistName,
      album: track.collectionName,
      artwork: track.artworkUrl100
        ? track.artworkUrl100.replace("100x100", "600x600")
        : null,
      previewUrl: track.previewUrl || null,
      duration: track.trackTimeMillis || null,
      source: "iTunes"
    }));

    res.json({
      success: true,
      total: tracks.length,
      tracks
    });

  } catch (error) {
    console.error("Search error:", error);

    res.status(500).json({
      success: false,
      message: "Не удалось выполнить поиск"
    });
  }
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Rio API running on port ${PORT}`);
});
    
