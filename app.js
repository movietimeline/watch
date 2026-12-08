
let cards = [];
let currentMovie = null;
let scanner = null;
let ytPlayer = null;
let plays = 0;

const MAX_PLAYS = 2;

const $ = id => document.getElementById(id);


// ================================
// VISA SKÄRM
// ================================

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  $(id).classList.add("active");
}


// ================================
// LADDA JSON
// ================================

async function loadCards() {

  const response = await fetch(
    new URL("./movies.json", location.href),
    { cache: "no-store" }
  );

  if (!response.ok) {
    throw new Error("movies.json kunde inte laddas: " + response.status);
  }

  const data = await response.json();

  if (!data.cards || !Array.isArray(data.cards)) {
    throw new Error("Felaktigt format i movies.json");
  }

  cards = data.cards;

  console.log("Filmkort laddade:", cards.length);
}


// ================================
// STARTA APPEN
// ================================

async function initializeApp() {

  try {

    await loadCards();

    const params = new URLSearchParams(location.search);
    const cardId = params.get("card");

    if (cardId) {
      await selectCard(cardId);
    } else {
      showScreen("homeScreen");
    }

  } catch (error) {

    console.error(error);

    showScreen("homeScreen");

    alert("Kunde inte ladda filmkorten. Kontrollera internetanslutningen.");

  }
}


// ================================
// HITTA FILMKORT
// ================================

async function selectCard(id) {

  const cleanId = id.trim();

  console.log("Söker efter:", cleanId);

  currentMovie = cards.find(card =>
    String(card.id).trim() === cleanId &&
    card.active !== false
  );

  showScreen("playerScreen");

  plays = 0;

  $("videoCover").classList.remove("hidden");

  if (!currentMovie) {

    $("videoMessage").textContent =
      "Kortet kunde inte hittas";

    $("videoButton").textContent = "TILLBAKA";

    $("videoButton").style.display = "block";
    $("videoButton").onclick = returnToScanner;

    console.error("Kort saknas:", cleanId);
    console.log("Tillgängliga kort:", cards);

    return;
  }

  $("videoMessage").textContent = "Redo att spela";

  $("videoButton").textContent = "▶ SPELA TRAILER";
  $("videoButton").style.display = "block";
  $("videoButton").onclick = playTrailer;
}


// ================================
// LADDA YOUTUBE API
// ================================

function loadYouTubeAPI() {

  if (window.YT && window.YT.Player) {
    return Promise.resolve();
  }

  return new Promise(resolve => {

    const previousCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      if (previousCallback) previousCallback();
      resolve();
    };

    if (!document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    )) {

      const script = document.createElement("script");

      script.src = "https://www.youtube.com/iframe_api";

      document.head.appendChild(script);
    }

  });
}


// ================================
// SPELA TRAILER
// ================================

async function playTrailer() {

  if (!currentMovie || plays >= MAX_PLAYS) return;

  plays++;

  $("videoMessage").textContent = "Laddar trailer...";
  $("videoButton").style.display = "none";

  $("videoCover").classList.remove("hidden");

  await loadYouTubeAPI();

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

      },

      onError: event => {

        console.error("YouTube-fel:", event.data);

        $("videoCover").classList.remove("hidden");

        $("videoMessage").textContent =
          "Videon kunde inte spelas";

        $("videoButton").textContent = "FÖRSÖK IGEN";
        $("videoButton").style.display = "block";

        plays--;

        $("videoButton").onclick = playTrailer;

      }

    }

  });

}


// ================================
// SLUTSKÄRM
// ================================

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


// ================================
// QR-SKANNER
// ================================

async function openScanner() {

  showScreen("scannerScreen");

  $("scannerStatus").textContent = "Startar kameran...";

  try {

    if (scanner) {
      await scanner.stop();
      scanner = null;
    }

    $("reader").innerHTML = "";

    scanner = new Html5Qrcode("reader");

    await scanner.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: 230 },

      async decodedText => {

        await scanner.stop();
        scanner = null;

        const id = extractCardId(decodedText);

        await selectCard(id);

      }
    );

    $("scannerStatus").textContent = "Kameran är redo";

  } catch (error) {

    console.error(error);

    $("scannerStatus").textContent =
      "Kunde inte starta kameran. Kontrollera behörigheten.";

  }

}


function extractCardId(value) {

  try {

    const url = new URL(value);

    return url.searchParams.get("card") ||
      url.pathname.split("/").filter(Boolean).pop();

  } catch {

    return value.trim();

  }

}


// ================================
// NÄSTA KORT
// ================================

async function returnToScanner() {

  if (ytPlayer) {
    ytPlayer.destroy();
    ytPlayer = null;
  }

  $("videoFrame").innerHTML = "";

  currentMovie = null;
  plays = 0;

  await openScanner();

}


// ================================
// KNAPPAR
// ================================

$("scanButton").addEventListener("click", openScanner);

$("homeButton").addEventListener("click", async () => {

  if (scanner) {
    await scanner.stop();
    scanner = null;
  }

  showScreen("homeScreen");

});


// ================================
// PWA
// ================================

if ("serviceWorker" in navigator) {

  navigator.serviceWorker.register("./sw.js")
    .catch(console.error);

}


// STARTA
initializeApp();
