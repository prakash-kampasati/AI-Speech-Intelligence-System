# AI Speech Intelligence System

<p align="center">
  <strong>An AI-Powered Multilingual Speech Processing Application</strong>
</p>

<p align="center">
  <a href="https://ai-speech-intelligence-system-eta.vercel.app">Live Application</a> •
  <a href="https://ai-speech-intelligence-backend.onrender.com/api/health">Backend Health</a> •
  <a href="https://github.com/prakash-kampasati/AI-Speech-Intelligence-System">GitHub Repository</a>
</p>

---

## Overview

The **AI Speech Intelligence System** is a full-stack, AI-powered application designed to simplify multilingual communication through speech recognition, language translation, and speech synthesis.

The application enables users to upload audio files, automatically identify the spoken language, convert speech into text, translate the transcription, and generate natural-sounding speech from written text.

It combines cloud-based AI services with locally executable speech recognition models to provide flexible speech-processing capabilities.

**Supported Languages:** English, Telugu, Hindi, Kannada, and Tamil.

## Key Features

### 1. Multilingual Speech-to-Text (STT)

- Upload audio files for automatic speech recognition.
- Supports five languages: English, Telugu, Hindi, Kannada, and Tamil.
- Automatic spoken-language detection.
- Displays original speech transcription.
- Supports translation of recognized speech into a selected language.
- Provides transcription and translation results in the application.

### 2. AI-Powered Language Translation

- Translates recognized text between supported languages.
- Uses Google Gemini for AI-powered translation.
- Displays translated output alongside the original transcription.
- Tracks the translation route and selected target language.

### 3. Multilingual Text-to-Speech (TTS)

- Converts written text into spoken audio.
- Supports English, Telugu, Hindi, Kannada, and Tamil.
- Provides male and female voice selection.
- Generates playable speech audio.
- Supports audio generation from user-provided text.

### 4. Dual Speech Recognition Architecture

The application supports two speech recognition approaches:

**Online Speech Recognition**
- Uses Google Gemini for speech transcription.
- Supports all five application languages.
- Provides automatic language detection.

**Local Speech Recognition**
- Faster-Whisper Small for English and language detection.
- Koyal ONNX models for Telugu, Hindi, and Kannada.
- AI4Bharat IndicConformer ONNX model for Tamil.

This architecture allows the application to support both cloud-based and local speech-processing workflows.

### 5. User Authentication and Account Management

- User registration and login.
- JWT-based authentication.
- Password hashing.
- Protected API endpoints.
- Profile information management.
- Account overview and sign-out functionality.

### 6. Personalized Dashboard

- Centralized application workspace.
- Speech-to-Text and Text-to-Speech modules.
- Speech activity history.
- User profile management.
- Language preference settings.
- Light and dark theme preferences.
- Account information management.

## Supported Languages

| Language | Language Code | STT | TTS | Translation |
|---|---|---|---|---|
| English | en | Yes | Yes | Yes |
| Telugu | te | Yes | Yes | Yes |
| Hindi | hi | Yes | Yes | Yes |
| Kannada | kn | Yes | Yes | Yes |
| Tamil | ta | Yes | Yes | Yes |

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite, JavaScript |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| AI Integration | Google Gemini API |
| Speech Recognition | Faster-Whisper, Koyal ONNX, AI4Bharat IndicConformer |
| Speech Synthesis | Edge TTS |
| Database | TiDB Cloud, MySQL |
| Authentication | JWT, Password Hashing |
| API Communication | REST API |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |
| Version Control | Git, GitHub |

## System Architecture

The application follows a frontend-backend architecture with separate speech-processing services and cloud database integration.

```text
                 USER
                   |
                   v
          React + Vite Frontend
                 Vercel
                   |
                   v
             FastAPI Backend
                 Render
                   |
          +--------+--------+
          |        |        |
          v        v        v
        Gemini   Local    Edge TTS
         API     STT       Service
          |     Models       |
          |        |         |
          +--------+---------+
                   |
                   v
              TiDB Cloud
              MySQL Database
```

## Application Screenshots

Add screenshots of your actual deployed application in the `screenshots` folder.

| Module | Screenshot |
|---|---|
| Login | `screenshots/login.png` |
| Dashboard | `screenshots/dashboard.png` |
| Speech-to-Text | `screenshots/stt.png` |
| Text-to-Speech | `screenshots/tts.png` |
| My History | `screenshots/history.png` |
| My Profile | `screenshots/profile.png` |

Example Markdown for displaying screenshots:

```markdown
![Dashboard](screenshots/dashboard.png)
```

## Project Structure

```text
AI-Speech-Intelligence-System/
│
├── backend/
│   ├── main.py
│   ├── auth.py
│   ├── database.py
│   ├── stt.py
│   ├── gemini_stt.py
│   ├── translation.py
│   ├── tts_service.py
│   └── ...
│
├── frontend/
│   └── src/
│       └── App.jsx
│
├── requirements-current.txt
├── .gitignore
└── README.md
```

*The structure highlights the main application modules. Other supporting files and model assets are maintained in their respective directories.*

## Installation and Setup

### Prerequisites

- Python 3.11
- Node.js and npm
- MySQL-compatible database
- Google Gemini API key (for online AI features)
- Git

### Step 1: Clone the Repository

```bash
git clone https://github.com/prakash-kampasati/AI-Speech-Intelligence-System.git

cd AI-Speech-Intelligence-System
```

### Step 2: Set Up the Backend

Create a Python virtual environment:

```bash
python -m venv .venv
```

Activate it on Windows:

```powershell
.\.venv\Scripts\Activate.ps1
```

Install the required dependencies:

```bash
pip install -r requirements-current.txt
```

Configure your database connection and required environment variables according to the backend configuration.

For Gemini-powered online speech recognition:

```env
GEMINI_API_KEY=your_gemini_api_key
STT_PROVIDER=gemini
```

For local speech recognition:

```env
STT_PROVIDER=local
```

**Important:** Never upload API keys, database passwords, or `.env` files to GitHub.

### Step 3: Start the Backend

From the backend directory, activate the virtual environment and run the FastAPI application using its configured entry point.

For the current `main.py` application:

```bash
uvicorn main:app --reload
```

### Step 4: Set Up the Frontend

Open another terminal:

```bash
cd frontend
```

Install frontend dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Configure the frontend API base URL to point to your backend server.

## API Endpoints

The backend exposes REST APIs for authentication, speech processing, account management, and user preferences.

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | GET | Backend health check |
| `/api/auth/register` | POST | Register a user |
| `/api/auth/login` | POST | Authenticate a user |
| `/api/auth/me` | GET | Retrieve authenticated user |
| `/api/account` | GET | Retrieve account details |
| `/api/profile` | GET | Retrieve profile |
| `/api/profile` | PUT | Update profile |
| `/api/settings` | GET | Retrieve settings |
| `/api/settings` | PUT | Update settings |
| `/api/stt/transcribe` | POST | Upload and transcribe audio |
| `/api/tts/generate` | POST | Generate speech |
| `/api/history` | GET | Retrieve speech activity history |

## Live Deployment

| Component | Deployment |
|---|---|
| Frontend | [Vercel Application](https://ai-speech-intelligence-system-eta.vercel.app) |
| Backend | [Render Backend](https://ai-speech-intelligence-backend.onrender.com) |
| Health Check | [Backend Status](https://ai-speech-intelligence-backend.onrender.com/api/health) |
| API Specification | [OpenAPI JSON](https://ai-speech-intelligence-backend.onrender.com/openapi.json) |

**Deployment Note:** The backend uses a free hosting instance, which may take additional time to respond after inactivity.

## Testing and Validation

The application has been manually tested for the following functionality:

- Speech recognition in all five supported languages.
- Automatic language detection.
- Translation of recognized speech.
- Text-to-speech generation in all five languages.
- Audio playback.
- User registration and authentication workflows.
- Profile updates.
- Settings updates and persistence.
- Speech activity history retrieval.
- Account information retrieval.
- Sign-out and login functionality.
- Backend health endpoint and deployed API availability.

## Future Enhancements

- Real-time speech recognition.
- Additional Indian and international languages.
- Improved offline speech processing.
- Advanced speech analytics and insights.
- More voice customization options.
- Enhanced accessibility features.

## Author

**Prakash Kampasati**

B.Tech – Computer Science and Engineering  
Specialization: Artificial Intelligence and Machine Learning

**GitHub:** [prakash-kampasati](https://github.com/prakash-kampasati)

**Project Repository:** [AI-Speech-Intelligence-System](https://github.com/prakash-kampasati/AI-Speech-Intelligence-System)

---

<p align="center">
  <strong>AI Speech Intelligence System</strong><br>
  Bridging language barriers through Artificial Intelligence.
</p>
