
"use strict";

const MAX_PLAYS = 2;

let cards = [];
let currentMovie = null;
let scanner = null;
let plays = 0;
let playerTimer = null;

const $ = id => document.getElementById(id);


// =====================================
// SKÄRMAR
// =====================================

function showScreen(id) {
  document.querySelectorAll(".screen").forEach(s => {
    s.classList.remove("active");
  });

  $(id).classList.add("active");
}


// =====================================
// LADDA JSON
// =====================================

async function loadCards() {

  const response = await fetch("./movies.json?t=" + Date.now(), {
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error("JSON kunde inte laddas");
  }

  const data = await response.json();

  cards = data.cards;
}


// =====================================
// START
// =====================================

async function initializeApp() {

  try {

    await loadCards();

    const params = new URLSearchParams(location.search);
    const cardId = params.get("card");

    if (cardId) {
      selectCard(cardId);
    } else {
      showScreen("homeScreen");
    }

  } catch (error) {

    console.error(error);

    showScreen("homeScreen");

    alert("Kunde inte ladda filmkorten.");

  }

}


// =====================================
// VÄLJ KORT
// =====================================

function selectCard(id) {

  currentMovie = cards.find(card =>
    String(card.id).trim() === String(id).trim() &&
    card.active !== false
  );

  plays = 0;

  showScreen("playerScreen");

  $("videoCover").classList.remove("hidden");

  if (!currentMovie) {

    $("videoMessage").textContent = "Kortet kunde inte hittas";

    $("videoButton").textContent = "SKANNA IGEN";
    $("videoButton").style.display = "block";
    $("videoButton").onclick = returnToScanner;

    return;
  }

  $("videoMessage").textContent = "Redo att spela";

  $("videoButton").textContent = "▶ SPELA TRAILER";
  $("videoButton").style.display = "block";
  $("videoButton").onclick = playTrailer;

}


// =====================================
// SPELA TRAILER
// =====================================

function playTrailer() {

  if (!currentMovie || plays >= MAX_PLAYS) return;

  plays++;

  if (playerTimer) {
    clearInterval(playerTimer);
  }

  $("videoCover").classList.add("hidden");

  const start = Number(currentMovie.start) || 0;
  const end = Number(currentMovie.end) || start + 10;

  const videoId = encodeURIComponent(currentMovie.youtubeId);

  const url =
    "https://www.youtube-nocookie.com/embed/" +
    videoId +
    "?autoplay=1" +
    "&controls=0" +
    "&rel=0" +
    "&modestbranding=1" +
    "&playsinline=1" +
    "&fs=0" +
    "&start=" + start +
    "&enablejsapi=1" +
    "&origin=" + encodeURIComponent(location.origin);

  $("videoFrame").innerHTML = "";

  const iframe = document.createElement("iframe");

  iframe.src = url;
  iframe.allow = "autoplay; encrypted-media; picture-in-picture";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  iframe.title = "Filmtrailer";

  iframe.style.width = "100%";
  iframe.style.height = "100%";
  iframe.style.border = "0";

  $("videoFrame").appendChild(iframe);

  $("videoMessage").textContent = "Laddar trailer...";

  // Reservlösning: visa spelaren även om uppspelningen inte startar.
  $("videoCover").classList.remove("hidden");

  $("videoButton").textContent = "ÖPPNA SPELAREN";
  $("videoButton").style.display = "block";
  $("videoButton").onclick = () => {
    $("videoCover").classList.add("hidden");
  };

  // Visa videospelaren efter kort laddning.
  setTimeout(() => {
    $("videoCover").classList.add("hidden");
  }, 1800);

  // Begränsa uppspelningstiden.
  playerTimer = setTimeout(() => {
    showEndScreen();
  }, (end - start) * 1000 + 1500);

}


// =====================================
// SLUTSKÄRM
// =====================================

function showEndScreen() {

  if (playerTimer) {
    clearInterval(playerTimer);
    clearTimeout(playerTimer);
  }

  $("videoFrame").innerHTML = "";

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

    return url.searchParams.get("card") ||
      url.pathname.split("/").filter(Boolean).pop();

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
      { fps: 10, qrbox: 230 },

      async decodedText => {

        await scanner.stop();
        scanner = null;

        selectCard(extractCardId(decodedText));

      }
    );

    $("scannerStatus").textContent = "Kameran är redo";

  } catch (error) {

    console.error(error);

    $("scannerStatus").textContent =
      "Kunde inte starta kameran.";

  }

}


// =====================================
// NÄSTA KORT
// =====================================

async function returnToScanner() {

  if (playerTimer) {
    clearTimeout(playerTimer);
    clearInterval(playerTimer);
  }

  $("videoFrame").innerHTML = "";

  currentMovie = null;
  plays = 0;

  await openScanner();

}


// =====================================
// KNAPPAR
// =====================================

$("scanButton").addEventListener("click", openScanner);

$("homeButton").addEventListener("click", async () => {

  if (scanner) {
    await scanner.stop();
    scanner = null;
  }

  showScreen("homeScreen");

});


// =====================================
// PWA
// =====================================

if ("serviceWorker" in navigator) {

  navigator.serviceWorker.register("./sw.js")
    .catch(console.error);

}


// =====================================
// STARTA
// =====================================

initializeApp();
