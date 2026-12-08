
"use strict";

// =====================================
// FILMSPELET – APP.JS
// =====================================

const MAX_PLAYS = 2;

let cards = [];
let currentMovie = null;
let scanner = null;
let ytPlayer = null;
let plays = 0;
let playerReady = false;
let playerTimeout = null;

const $ = id => document.getElementById(id);


// =====================================
// SKÄRMHANTERING
// =====================================

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  $(id).classList.add("active");
}


// =====================================
// LADDA FILMKORT FRÅN JSON
// =====================================

async function loadCards() {

  const url = new URL("./movies.json", location.href);

  url.searchParams.set("_", Date.now());

  const response = await fetch(url, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(
      "Kunde inte läsa movies.json: " + response.status
    );
  }

  const data = await response.json();

  if (!Array.isArray(data.cards)) {
    throw new Error("Felaktigt format i movies.json");
  }

  cards = data.cards;

  console.log("Filmkort laddade:", cards.length);
}


// =====================================
// STARTA APPEN
// =====================================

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

    console.error("Initieringsfel:", error);

    showScreen("homeScreen");

    alert(
      "Kunde inte ladda filmkorten. Kontrollera internetanslutningen."
    );

  }

}


// =====================================
// HITTA FILMKORT
// =====================================

async function selectCard(id) {

  const cleanId = String(id).trim();

  console.log("Söker efter kort:", cleanId);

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

    $("videoButton").textContent = "SKANNA IGEN";
    $("videoButton").style.display = "block";
    $("videoButton").onclick = returnToScanner;

    console.error("Kort saknas:", cleanId);

    return;
  }

  $("videoMessage").textContent = "Redo att spela";

  $("videoButton").textContent = "▶ SPELA TRAILER";
  $("videoButton").style.display = "block";
  $("videoButton").onclick = playTrailer;

}


// =====================================
// LADDA YOUTUBE API
// =====================================

let youtubeApiPromise = null;

function loadYouTubeAPI() {

  if (window.YT && window.YT.Player) {
    return Promise.resolve();
  }

  if (youtubeApiPromise) {
    return youtubeApiPromise;
  }

  youtubeApiPromise = new Promise((resolve, reject) => {

    const timeout = setTimeout(() => {
      youtubeApiPromise = null;
      reject(new Error("YouTube API tog för lång tid"));
    }, 20000);

    const previousCallback =
      window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {

      clearTimeout(timeout);

      if (previousCallback) {
        previousCallback();
      }

      resolve();

    };

    let script = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );

    if (!script) {

      script = document.createElement("script");

      script.src = "https://www.youtube.com/iframe_api";

      script.onerror = () => {

        clearTimeout(timeout);
        youtubeApiPromise = null;

        reject(new Error("YouTube API kunde inte laddas"));

      };

      document.head.appendChild(script);

    }

  });

  return youtubeApiPromise;

}


// =====================================
// SPELA TRAILER
// =====================================

async function playTrailer() {

  if (!currentMovie || plays >= MAX_PLAYS) return;

  if (playerTimeout) {
    clearTimeout(playerTimeout);
  }

  plays++;

  playerReady = false;

  $("videoCover").classList.remove("hidden");

  $("videoMessage").textContent = "Laddar trailer...";

  $("videoButton").style.display = "none";

  try {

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

        start: Number(currentMovie.start) || 0,
        end: Number(currentMovie.end) || undefined,

        autoplay: 1,
        controls: 1,
        rel: 0,
        fs: 0,
        playsinline: 1,
        enablejsapi: 1

      },

      events: {

        onReady: event => {

          playerReady = true;

          event.target.seekTo(
            Number(currentMovie.start) || 0,
            true
          );

          event.target.playVideo();

          playerTimeout = setTimeout(() => {

            if (
              ytPlayer &&
              ytPlayer.getPlayerState() !== YT.PlayerState.PLAYING
            ) {

              showPlayerError(
                "Videon kunde inte starta. Tryck för att försöka igen."
              );

            }

          }, 12000);

        },

        onStateChange: event => {

          if (event.data === YT.PlayerState.PLAYING) {

            clearTimeout(playerTimeout);

            $("videoCover").classList.add("hidden");

          }

          if (event.data === YT.PlayerState.ENDED) {

            showEndScreen();

          }

        },

        onError: event => {

          console.error("YouTube-felkod:", event.data);

          const messages = {

            2: "Ogiltigt video-ID.",
            5: "HTML5-spelaren kunde inte spela videon.",
            100: "Videon finns inte eller är privat.",
            101: "Videon tillåter inte inbäddning.",
            150: "Videon tillåter inte inbäddning."

          };

          showPlayerError(
            messages[event.data] ||
            "Ett okänt YouTube-fel inträffade."
          );

        }

      }

    });

  } catch (error) {

    console.error("Spelarfel:", error);

    plays--;

    showPlayerError(
      "Kunde inte ansluta till YouTube. Kontrollera internetanslutningen."
    );

  }

}


// =====================================
// VISA SPELARFEL
// =====================================

function showPlayerError(message) {

  if (playerTimeout) {
    clearTimeout(playerTimeout);
  }

  $("videoCover").classList.remove("hidden");

  $("videoMessage").textContent = message;

  $("videoButton").textContent = "FÖRSÖK IGEN";

  $("videoButton").style.display = "block";

  $("videoButton").onclick = () => {

    playTrailer();

  };

}


// =====================================
// SLUTSKÄRM OCH REPRIS
// =====================================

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


// =====================================
// QR-SKANNER
// =====================================

function extractCardId(value) {

  try {

    const url = new URL(value);

    return (
      url.searchParams.get("card") ||
      url.pathname.split("/").filter(Boolean).pop()
    );

  } catch {

    return value.trim();

  }

}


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

      {
        fps: 10,
        qrbox: {
          width: 230,
          height: 230
        }
      },

      async decodedText => {

        await scanner.stop();

        scanner = null;

        const cardId = extractCardId(decodedText);

        await selectCard(cardId);

      }

    );

    $("scannerStatus").textContent = "Kameran är redo";

  } catch (error) {

    console.error("Kamerafel:", error);

    $("scannerStatus").textContent =
      "Kunde inte starta kameran. Kontrollera kamerabehörigheten.";

  }

}


// =====================================
// NÄSTA KORT
// =====================================

async function returnToScanner() {

  if (playerTimeout) {
    clearTimeout(playerTimeout);
  }

  if (ytPlayer) {

    ytPlayer.destroy();
    ytPlayer = null;

  }

  playerReady = false;

  $("videoFrame").innerHTML = "";

  currentMovie = null;
  plays = 0;

  await openScanner();

}


// =====================================
// KNAPPAR
// =====================================

$("scanButton").addEventListener(
  "click",
  openScanner
);

$("homeButton").addEventListener(
  "click",
  async () => {

    if (scanner) {

      await scanner.stop();
      scanner = null;

    }

    showScreen("homeScreen");

  }
);


// =====================================
// SERVICE WORKER
// =====================================

if ("serviceWorker" in navigator) {

  navigator.serviceWorker.register("./sw.js")
    .catch(error => console.error("PWA-fel:", error));

}


// =====================================
// START
// =====================================

initializeApp();
