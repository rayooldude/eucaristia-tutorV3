import { questions } from "../questions.js";

let currentQuestion = 0;
let results = [];

const startBtn = document.getElementById("start-btn");
const questionContainer = document.getElementById("question-container");
const questionNumber = document.getElementById("question-number");
const questionText = document.getElementById("question-text");
const hintBtn = document.getElementById("hint-btn");
const questionAudio = document.getElementById("question-audio");
const recordBtn = document.getElementById("record-btn");
const stopBtn = document.getElementById("stop-btn");
const status = document.getElementById("status");
const nextBtn = document.getElementById("next-btn");
const resultsContainer = document.getElementById("results-container");
const resultsList = document.getElementById("results-list");
const breakTimer = document.getElementById("break-timer");
const readyBtn = document.getElementById("ready-btn");
const bgMusic = document.getElementById("background-music");

let mediaRecorder;
let audioChunks = [];

startBtn.addEventListener("click", async () => {
  startBtn.classList.add("hidden");
  questionContainer.classList.remove("hidden");
  bgMusic.volume = 0.1;
  bgMusic.play();
  await playQuestion();
});

async function playQuestion() {
  const q = questions[currentQuestion];
  questionNumber.textContent = `Pregunta ${q.id}`;
  questionText.textContent = q.question;

  // AI voice
  const res = await fetch("/ai-voice", {
    method: "POST",
    headers: {"Content-Type": "application/json"},
    body: JSON.stringify({ text: q.question })
  });
  const blob = await res.blob();
  questionAudio.src = URL.createObjectURL(blob);
  questionAudio.play();
}

hintBtn.addEventListener("click", () => {
  alert(`Hint: Incluye palabras clave: ${questions[currentQuestion].keyConcepts.join(", ")}`);
});

// Recording
recordBtn.addEventListener("click", async () => {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  mediaRecorder = new MediaRecorder(stream);
  mediaRecorder.start();
  recordBtn.disabled = true;
  stopBtn.disabled = false;
  status.textContent = "Recording...";
  audioChunks = [];
  mediaRecorder.ondataavailable = e => audioChunks.push(e.data);
});

stopBtn.addEventListener("click", () => {
  mediaRecorder.stop();
  recordBtn.disabled = false;
  stopBtn.disabled = true;
  status.textContent = "Processing...";
  mediaRecorder.onstop = async () => {
    const audioBlob = new Blob(audioChunks, { type: "audio/wav" });
    const formData = new FormData();
    formData.append("audio", audioBlob);
    formData.append("questionId", questions[currentQuestion].id);

    const res = await fetch("/evaluate", { method: "POST", body: formData });
    const data = await res.json();

    status.textContent = `Tu respuesta: "${data.transcription}"`;
    nextBtn.disabled = false;

    questionContainer.classList.remove("correct", "partial", "incorrect");
    questionContainer.classList.add(data.correctness);

    results.push({ questionId: questions[currentQuestion].id, ...data });
  };
});

nextBtn.addEventListener("click", async () => {
  currentQuestion++;
  if (currentQuestion < questions.length) {
    nextBtn.disabled = true;
    await playQuestion();
    status.textContent = "";
  } else {
    questionContainer.classList.add("hidden");
    resultsContainer.classList.remove("hidden");
    showResults();
  }
});

function showResults() {
  resultsList.innerHTML = "";
  results.forEach(r => {
    const li = document.createElement("li");
    li.textContent = `Pregunta ${r.questionId}: ${r.correctness} (Esperado: ${r.expected})`;
    li.classList.add(r.correctness);
    resultsList.appendChild(li);
  });
  startBreak();
}

function startBreak() {
  let time = 30 * 60; // 30 minutes
  breakTimer.textContent = `Break: 30:00`;
  const interval = setInterval(() => {
    const min = Math.floor(time/60).toString().padStart(2,'0');
    const sec = (time%60).toString().padStart(2,'0');
    breakTimer.textContent = `Break: ${min}:${sec}`;
    time--;
    if (time < 0) {
      clearInterval(interval);
      readyBtn.classList.remove("hidden");
    }
  }, 1000);
}

readyBtn.addEventListener("click", () => {
  currentQuestion = 0;
  results = [];
  resultsContainer.classList.add("hidden");
  questionContainer.classList.remove("hidden");
  readyBtn.classList.add("hidden");
  nextBtn.disabled = true;
  status.textContent = "";
  playQuestion();
});
