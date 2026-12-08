
let cards = [];
let currentMovie = null;
let scanner = null;
let ytPlayer = null;
let plays = 0;

const MAX_PLAYS = 2;

const $ = id => document.getElementById(id);

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  $(id).classList.add("active");
}

async function loadCards() {
  const response = await fetch("./movies.json");

  if (!response.ok) {
    throw new Error("Kunde inte läsa movies.json");
  }

  const data = await response.json();
  cards = data.cards;
}

async function openScanner() {
  showScreen("scannerScreen");
  $("scannerStatus").textContent = "Startar kameran...";

  try {
    scanner = new Html5Qrcode("reader");

    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 230, height: 230 } },

      async decodedText => {
        await scanner.stop();
        scanner = null;

        const id = extractCardId(decodedText);
        await selectCard(id);
      }
    );

    $("scannerStatus").textContent = "Kameran är redo.";

  } catch (error) {
    $("scannerStatus").textContent =
      "Kameran kunde inte startas. Kontrollera behörigheten.";
  }
}

function extractCardId(value) {
  try {
    const url = new URL(value);
    const parts = url.pathname.split("/").filter(Boolean);
    return parts.at(-1);
  } catch {
    return value.trim();
  }
}

async function selectCard(id) {
  currentMovie = cards.find(
    card => card.id === id && card.active
  );

  showScreen("playerScreen");

  plays = 0;

  $("videoCover").classList.remove("hidden");
  $("videoMessage").textContent = currentMovie
    ? "Redo att spela"
    : "Kortet kunde inte hittas";

  $("videoButton").style.display = "block";
  $("videoButton").textContent = currentMovie
    ? "▶ SPELA TRAILER"
    : "SKANNA IGEN";

  $("videoButton").onclick = currentMovie
    ? playTrailer
    : returnToScanner;
}

function playTrailer() {
  if (!currentMovie || plays >= MAX_PLAYS) return;

  plays++;

  $("videoCover").classList.remove("hidden");
  $("videoMessage").textContent = "Laddar trailer...";
  $("videoButton").style.display = "none";

  if (ytPlayer) {
    ytPlayer.destroy();
    ytPlayer = null;
  }

  $("videoFrame").innerHTML =
    '<div id="youtube-player"></div>';

  ytPlayer = new YT.Player("youtube-player", {
    host: "https://www.youtube-nocookie.com",
    width: "100%",
    height: "100%",
    videoId: currentMovie.youtubeId,

    playerVars: {
      start: currentMovie.start,
      end: currentMovie.end,
      autoplay: 1,
      controls: 1,
      rel: 0,
      modestbranding: 1,
      fs: 0,
      playsinline: 1
    },

    events: {
      onReady: event => {
        event.target.seekTo(currentMovie.start, true);
        event.target.playVideo();
      },

      onStateChange: event => {
        if (event.data === YT.PlayerState.PLAYING) {
          $("videoCover").classList.add("hidden");
        }

        if (event.data === YT.PlayerState.ENDED) {
          showEndScreen();
        }
      }
    }
  });
}

function showEndScreen() {
  $("videoCover").classList.remove("hidden");
  $("videoMessage").textContent = "Trailern är slut";

  $("videoButton").style.display = "block";

  if (plays < MAX_PLAYS) {
    $("videoButton").textContent = "↻ SPELA REPRIS";
    $("videoButton").onclick = playTrailer;
  } else {
    $("videoButton").textContent = "SKANNA NÄSTA KORT";
    $("videoButton").onclick = returnToScanner;
  }
}

async function returnToScanner() {
  if (ytPlayer) {
    ytPlayer.destroy();
    ytPlayer = null;
  }

  currentMovie = null;
  plays = 0;

  $("videoFrame").innerHTML = "";

  await openScanner();
}

// Knappar
$("scanButton").addEventListener("click", openScanner);

$("homeButton").addEventListener("click", async () => {
  if (scanner) {
    await scanner.stop();
    scanner = null;
  }

  showScreen("homeScreen");
});

// PWA
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./sw.js")
    .catch(console.error);
}

// Läs kortdatabasen
loadCards().catch(error => {
  console.error(error);
});

const params = new URLSearchParams(location.search);
const cardId = params.get("card");

if (cardId) {
  loadCards().then(() => selectCard(cardId));
}