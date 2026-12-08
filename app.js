
"use strict";

// =============================================
// FILMSPELET - APP.JS
// YouTube IFrame API + Nocookie
// =============================================

const MAX_PLAYS = 2;

let cards = [];
let currentMovie = null;
let scanner = null;
let ytPlayer = null;
let plays = 0;

let youtubeApiPromise = null;
let playerTimeout = null;
let endTimer = null;
let isLoadingPlayer = false;

const $ = id => document.getElementById(id);


// =============================================
// SKÄRMHANTERING
// =============================================

function showScreen(id) {

  document.querySelectorAll(".screen").forEach(screen => {
    screen.classList.remove("active");
  });

  const screen = $(id);

  if (screen) {
    screen.classList.add("active");
  }

}


// =============================================
// LADDA FILMKORT
// =============================================

async function loadCards() {

  const url = new URL("./movies.json", location.href);

  url.searchParams.set("_", Date.now());

  const response = await fetch(url, {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(
      "Kunde inte ladda movies.json: " + response.status
    );
  }

  const data = await response.json();

  if (!Array.isArray(data.cards)) {
    throw new Error("Felaktigt format i movies.json");
  }

  cards = data.cards;

  console.log("Filmkort laddade:", cards.length);

}


// =============================================
// STARTA APPEN
// =============================================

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


// =============================================
// VÄLJ FILMKORT
// =============================================

async function selectCard(id) {

  const cleanId = String(id).trim();

  currentMovie = cards.find(card =>
    String(card.id).trim() === cleanId &&
    card.active !== false
  );

  plays = 0;

  cleanupPlayer();

  showScreen("playerScreen");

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


// =============================================
// LADDA YOUTUBE IFRAME API
// =============================================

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

      reject(new Error("YouTube API timeout"));

    }, 20000);

    const previousCallback =
      window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {

      clearTimeout(timeout);

      if (typeof previousCallback === "function") {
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


// =============================================
// RENSNING AV SPELAREN
// =============================================

function cleanupPlayer() {

  clearTimeout(playerTimeout);
  clearTimeout(endTimer);

  playerTimeout = null;
  endTimer = null;

  if (ytPlayer) {

    try {
      ytPlayer.destroy();
    } catch (error) {
      console.warn("Kunde inte stänga spelaren:", error);
    }

    ytPlayer = null;

  }

  isLoadingPlayer = false;

  if ($("videoFrame")) {
    $("videoFrame").innerHTML = "";
  }

  if ($("videoCover")) {
    $("videoCover").classList.remove("hidden");
  }

}


// =============================================
// SPELA TRAILER
// =============================================

async function playTrailer() {

  if (!currentMovie) return;

  if (plays >= MAX_PLAYS) return;

  if (isLoadingPlayer) return;

  isLoadingPlayer = true;

  plays++;

  cleanupPlayer();

  $("videoCover").classList.remove("hidden");

  $("videoMessage").textContent = "Laddar trailer...";

  $("videoButton").style.display = "none";

  try {

    await loadYouTubeAPI();

    const start = Number(currentMovie.start) || 80;

    const end = Number(currentMovie.end) || 90;

    const duration = end - start;

    if (duration <= 0) {
      throw new Error("Ogiltig start- eller sluttid");
    }

    const playerElement = document.createElement("div");

    playerElement.id = "youtube-player";

    playerElement.style.width = "100%";
    playerElement.style.height = "100%";

    $("videoFrame").innerHTML = "";

    $("videoFrame").appendChild(playerElement);

    ytPlayer = new YT.Player("youtube-player", {

      host: "https://www.youtube-nocookie.com",

      width: "100%",
      height: "100%",

      videoId: currentMovie.youtubeId,

      playerVars: {

        autoplay: 1,
        controls: 0,
        rel: 0,
        fs: 0,
        playsinline: 1,
        start: start,
        end: end,
        enablejsapi: 1,
        origin: location.origin

      },

      events: {

        onReady: event => {

          isLoadingPlayer = false;

          event.target.seekTo(start, true);

          event.target.playVideo();

          // Reservlösning om autoplay blockeras.
          playerTimeout = setTimeout(() => {

            if (
              ytPlayer &&
              ytPlayer.getPlayerState() !== YT.PlayerState.PLAYING
            ) {

              showPlayerError(
                "Videon kunde inte starta automatiskt. Tryck för att spela."
              );

            }

          }, 12000);

        },

        onStateChange: event => {

          // Videon har börjat spela.
          if (event.data === YT.PlayerState.PLAYING) {

            clearTimeout(playerTimeout);

            $("videoCover").classList.add("hidden");

            $("videoMessage").textContent = "";

            // Exakt tidsbegränsning.
            clearTimeout(endTimer);

            endTimer = setTimeout(() => {

              if (ytPlayer) {
                ytPlayer.pauseVideo();
                showEndScreen();
              }

            }, Math.max(0, end - ytPlayer.getCurrentTime()) * 1000);

          }

          // Videon har pausats.
          if (event.data === YT.PlayerState.PAUSED) {

            clearTimeout(endTimer);

          }

          // Videon har avslutats.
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
            "YouTube kunde inte spela videon. Felkod: " + event.data
          );

        }

      }

    });

  } catch (error) {

    console.error("Spelarfel:", error);

    plays--;

    isLoadingPlayer = false;

    showPlayerError(
      "Kunde inte ansluta till YouTube."
    );

  }

}


// =============================================
// VISA FEL
// =============================================

function showPlayerError(message) {

  clearTimeout(playerTimeout);
  clearTimeout(endTimer);

  isLoadingPlayer = false;

  $("videoCover").classList.remove("hidden");

  $("videoMessage").textContent = message;

  $("videoButton").textContent = "FÖRSÖK IGEN";

  $("videoButton").style.display = "block";

  $("videoButton").onclick = () => {

    if (plays > 0) {
      plays--;
    }

    playTrailer();

  };

}


// =============================================
// SLUTSKÄRM OCH REPRIS
// =============================================

function showEndScreen() {

  clearTimeout(playerTimeout);
  clearTimeout(endTimer);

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


// =============================================
// QR-ID
// =============================================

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


// =============================================
// QR-SKANNER
// =============================================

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
      "Kunde inte starta kameran. Kontrollera behörigheten.";

  }

}


// =============================================
// NÄSTA KORT
// =============================================

async function returnToScanner() {

  cleanupPlayer();

  currentMovie = null;

  plays = 0;

  await openScanner();

}


// =============================================
// KNAPPAR
// =============================================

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

    cleanupPlayer();

    currentMovie = null;

    showScreen("homeScreen");

  }
);


// =============================================
// SERVICE WORKER
// =============================================

if ("serviceWorker" in navigator) {

  navigator.serviceWorker.register("./sw.js")
    .catch(error => console.error("PWA-fel:", error));

}


// =============================================
// STARTA APPEN
// =============================================

initializeApp();
