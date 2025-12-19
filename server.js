import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import multer from "multer";
import fs from "fs";
import { OpenAI } from "openai";
import path from "path";

dotenv.config();
const app = express();
const PORT = process.env.PORT || 3000;
const openai = new OpenAI({ apiKey: process.env.OPENAI_KEY });

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const upload = multer({ dest: "uploads/" });

import { questions } from "./questions.js";

// Speech evaluation endpoint
app.post("/evaluate", upload.single("audio"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No audio uploaded." });

    const audioFile = fs.createReadStream(req.file.path);

    const transcription = await openai.audio.transcriptions.create({
      file: audioFile,
      model: "gpt-4o-mini-transcribe"
    });

    fs.unlinkSync(req.file.path); // delete after transcription

    const { questionId } = req.body;
    const question = questions.find(q => q.id === Number(questionId));
    const userAnswer = transcription.text.toLowerCase();
    const expectedAnswer = question.expected.toLowerCase();

    // Evaluate correctness based on key concepts
    const matched = question.keyConcepts.filter(kw => userAnswer.includes(kw.toLowerCase()));
    let correctness = "incorrect";
    if (matched.length === question.keyConcepts.length) correctness = "correct";
    else if (matched.length > 0) correctness = "partial";

    res.json({ transcription: transcription.text, correctness, matched, expected: question.expected });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Evaluation failed." });
  }
});

// AI voice endpoint
app.post("/ai-voice", async (req, res) => {
  try {
    const { text } = req.body;
    const audioResponse = await openai.audio.speech.create({
      model: "gpt-4o-mini-tts",
      voice: "alloy",
      input: text
    });
    const buffer = Buffer.from(await audioResponse.arrayBuffer());
    res.set({
      "Content-Type": "audio/mpeg",
      "Content-Length": buffer.length
    });
    res.send(buffer);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "AI voice generation failed." });
  }
});

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
