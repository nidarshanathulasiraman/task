# CareerAI — AI-Powered Smart Interview & Career Preparation Platform

CareerAI is a full-stack web application built with **React + Vite + Tailwind CSS** on the frontend and **Firebase (Auth, Cloud Firestore, Storage, Cloud Functions, Hosting)** + **Google Gemini API (`@google/genai`)** on the backend.

## Features

- **AI Career Mentor Chatbot (`/chat`)**: Multi-persona Gemini assistant (`Career Mentor`, `Interview Coach`, `Technical Assistant`, `Career Advisor`) with persistent chat history in Cloud Firestore.
- **Smart Mock Interview Simulator (`/interviews`)**: Generates Technical, HR, Behavioral, and System Design interviews with voice-to-text support and rubric-based Gemini answer evaluations.
- **Aptitude & Technical Assessments (`/assessments`)**: Timed multiple-choice tests across Quantitative, Logical, Verbal, and CS tracks with instant grading and AI explanations.
- **Resume Studio & ATS Analyzer (`/resume`)**: Upload PDF/TXT resumes to Firebase Storage, extract text via Cloud Functions (`pdf-parse`), score ATS alignment, inspect missing keywords, and rewrite bullet points.
- **Personalized Career Roadmap Generator (`/roadmap`)**: Phased, week-by-week preparation roadmaps with interactive milestone checkboxes synced to Firestore.
- **Technical Concept Explainer (`/explainer`)**: Deep-dive explanations, code snippets, complexity analysis, and interview follow-up flashcards.
- **Analytics Dashboard (`/dashboard`)**: Interactive Recharts visualizations and Gemini-synthesized personalized career recommendations.

---

## Configuration

### 1. Gemini API Key (Backend Only)

Open `functions/.env` and paste your Google Gemini API key:

```env
GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
```

> Never place `GEMINI_API_KEY` or `VITE_GEMINI_API_KEY` in any frontend `.env` or Vite file. All Gemini requests are executed securely through Firebase Cloud Functions (`functions/index.js`).

### 2. Firebase Web Config (Frontend)

Copy `.env.example` to `.env` in the project root and add your Firebase Web App credentials (or enable the local Firebase Emulator Suite):

```bash
cp .env.example .env
```

For local emulator testing without a live Firebase project, set:

```env
VITE_USE_FIREBASE_EMULATORS=true
```

---

## Running Locally

Install dependencies:

```bash
npm install
npm --prefix functions install
```

Start Firebase Emulators (Auth, Firestore, Storage, Functions):

```bash
npx -y firebase-tools@latest emulators:start
```

In a second terminal, start the Vite dev server:

```bash
npm run dev
```

Vite proxies `/api/*` requests to `http://127.0.0.1:5001/careerai-platform/us-central1/api`.

---

## Build & Deploy to Firebase Hosting

```bash
npm run build
npx -y firebase-tools@latest deploy
```
