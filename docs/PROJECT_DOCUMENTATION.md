# AI Speech Intelligence System
## Project Documentation

### 1. Project Overview

The AI Speech Intelligence System is a multilingual web application that integrates Speech-to-Text (STT), Text-to-Speech (TTS), and language translation functionalities.

The application enables users to upload audio files, convert speech into text, translate recognized text into a selected language, and generate speech from written text.

It also provides user authentication, conversion history, profile management, and personalized settings.

### 2. Problem Statement

Language barriers make communication difficult in multilingual environments. Separate applications for speech recognition, translation, and speech synthesis can make the process inconvenient.

This project addresses the problem by integrating these functionalities into a single platform that supports multiple languages.

### 3. Project Objectives

- Develop a multilingual speech processing application.
- Convert audio recordings into text.
- Identify the spoken language.
- Translate text into a selected target language.
- Generate speech from written text.
- Provide secure user authentication.
- Maintain individual conversion history.
- Allow users to manage their profiles and settings.
- Deploy the application for online access.

### 4. Supported Languages

| Language | Code |
|---|---|
| Telugu | te |
| Hindi | hi |
| Kannada | kn |
| Tamil | ta |
| English | en |

### 5. Functional Modules

#### 5.1 Speech-to-Text (STT)

Converts uploaded audio recordings into readable text.

**Process:**
1. User uploads an audio file.
2. Backend receives and processes the file.
3. Speech recognition identifies the language and generates transcription.
4. User selects a target translation language.
5. The application displays the transcription and translated result.
6. Activity details are stored in the database.

Supported formats: MP3, WAV, M4A, AAC and OGG.

Maximum upload size: 25 MB.

#### 5.2 Text-to-Speech (TTS)

Converts user-provided text into generated speech audio.

**Process:**
1. User enters text.
2. User selects a language.
3. Backend processes the text using the configured speech synthesis service.
4. Generated audio is returned.
5. User can play the generated audio.
6. Activity is stored in history.

#### 5.3 Language Translation

Converts text from a source language into a selected target language using the configured Gemini API translation service.

#### 5.4 User Authentication

Provides account registration, login, JWT-based authentication, protected API access, and logout.

#### 5.5 Conversion History

Maintains three types of activities:

- STT – Speech-to-Text
- TRANSLATION – Text Translation
- TTS – Text-to-Speech

Users can search and filter their previous activities.

#### 5.6 User Profile

Allows users to view and update their account information.

#### 5.7 Application Settings

Allows users to manage language preferences and application theme.

### 6. Technology Stack

| Component | Technology |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS |
| Backend | Python, FastAPI |
| Speech Recognition | Gemini API, Faster-Whisper, Koyal ONNX, AI4Bharat IndicConformer |
| Translation | Gemini API |
| Speech Synthesis | Edge TTS |
| Database | TiDB Cloud (MySQL-compatible) |
| Authentication | JWT |
| Frontend Hosting | Vercel |
| Backend Hosting | Render |
| Version Control | Git, GitHub |

### 7. Database

The application uses three primary database tables:

- `users` – Stores user account information.
- `user_settings` – Stores individual user preferences.
- `speech_history` – Stores STT, translation, and TTS activity records.

### 8. Deployment

**Live Application:**  
https://ai-speech-intelligence-system-eta.vercel.app

**Backend API:**  
https://ai-speech-intelligence-backend.onrender.com

**GitHub Repository:**  
https://github.com/prakash-kampasati/AI-Speech-Intelligence-System

### 9. Testing

The following functionalities have been tested:

- User registration and login.
- Speech recognition in all five supported languages.
- Language detection and transcription.
- Text translation.
- Speech generation.
- History storage and filtering.
- Profile management.
- Settings management.
- Frontend and backend deployment.

### 10. Future Enhancements

- Support for additional languages.
- Real-time speech recognition.
- More voice customization options.
- Downloadable transcription reports.
- Improved recognition in noisy environments.
- Additional accessibility features.

### 11. Conclusion

The AI Speech Intelligence System demonstrates the practical integration of artificial intelligence, speech processing, natural language processing, database management, and full-stack web development.

It provides a unified platform for multilingual speech recognition, translation, and speech synthesis while demonstrating the complete development and deployment of an AI-powered web application.

**Project Status:** Successfully deployed and core functionalities tested.