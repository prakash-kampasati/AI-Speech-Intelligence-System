# AI Speech Intelligence System
## System Architecture Documentation

### 1. Introduction

The AI Speech Intelligence System follows a client-server architecture that integrates a web-based frontend, backend APIs, artificial intelligence services, and a cloud-hosted database.

The architecture is designed to process multilingual audio and text inputs and provide speech recognition, translation, and speech synthesis functionalities.

### 2. High-Level Architecture

The system consists of the following major components:

1. Frontend – React.js application.
2. Backend – FastAPI application.
3. Speech Recognition – Gemini API and local speech recognition models.
4. Translation Service – Gemini API.
5. Speech Synthesis – Edge TTS.
6. Database – TiDB Cloud (MySQL-compatible).
7. Deployment – Vercel and Render.

### 3. Architecture Diagram

```mermaid
flowchart TD
    A[User] --> B[React Frontend - Vercel]
    B --> C[FastAPI Backend - Render]

    C --> D[Authentication and API Logic]

    D --> E[Speech-to-Text]
    D --> F[Text Translation]
    D --> G[Text-to-Speech]

    E --> H[Gemini API / Local STT Models]
    F --> I[Gemini Translation API]
    G --> J[Edge TTS]

    D --> K[TiDB Cloud Database]

    K --> L[Users]
    K --> M[User Settings]
    K --> N[Speech History]

    H --> C
    I --> C
    J --> C

    C --> B
    B --> O[Results Displayed to User]
```

### 4. Frontend Architecture

**Technology:** React.js, Vite and Tailwind CSS.

The frontend provides the application's user interface and communicates with the backend through HTTP API requests.

Main interface modules:

- Home Dashboard
- Speech-to-Text
- Text-to-Speech
- My History
- My Profile
- Settings
- My Account
- Logout

Responsibilities:

- Accept audio and text input.
- Allow language selection.
- Send requests to backend APIs.
- Display transcription and translation results.
- Play generated speech.
- Display user history and account information.

**Deployment:** Vercel.

### 5. Backend Architecture

**Technology:** Python and FastAPI.

The backend manages application processing, authentication, database communication, and AI service integration.

Main responsibilities:

- Handle frontend API requests.
- Validate user authentication.
- Process audio uploads.
- Perform speech recognition.
- Coordinate translation.
- Generate speech audio.
- Save and retrieve user activity records.
- Manage user profiles and settings.

**Deployment:** Render.

### 6. Speech-to-Text Architecture

The STT module accepts audio uploads and processes them using the configured speech recognition provider.

**Online processing:**

The Gemini API is used for cloud-based speech recognition.

**Local processing:**

The local speech recognition implementation includes:

- Faster-Whisper Small.
- Koyal Telugu ONNX model.
- Koyal Hindi ONNX model.
- Koyal Kannada ONNX model.
- AI4Bharat IndicConformer Tamil ONNX model.

The configured provider determines which processing route is used.

**STT processing flow:**

```mermaid
flowchart TD
    A[Audio Upload] --> B[FastAPI Backend]
    B --> C{Configured STT Provider}
    C -->|Gemini| D[Gemini Speech Recognition]
    C -->|Local| E[Local Speech Recognition Models]
    D --> F[Transcribed Text]
    E --> F
    F --> G[Language Detection]
    G --> H[Translation Selection]
    H --> I[Display Results]
    I --> J[Save History]
```

### 7. Translation Architecture

The translation module uses the Gemini API to translate recognized text into the selected target language.

Processing flow:

1. Receive original text.
2. Obtain source and target language information.
3. Send the translation request to the Gemini service.
4. Receive translated text.
5. Return the result to the frontend.
6. Save a separate translation activity in the database.

### 8. Text-to-Speech Architecture

The TTS module uses Edge TTS to generate speech from user-provided text.

Processing flow:

1. Receive text input.
2. Obtain selected language.
3. Process text through Edge TTS.
4. Generate speech audio.
5. Return the generated audio to the frontend.
6. Save the activity in conversion history.

### 9. Database Architecture

**Database:** TiDB Cloud (MySQL-compatible).

The application uses three primary tables.

#### 9.1 Users

Stores user account information, including:

- User ID
- Username
- Email
- Full name
- Password hash

#### 9.2 User Settings

Stores individual application preferences, including:

- Default translation language
- Preferred speech language
- Application theme

#### 9.3 Speech History

Stores user conversion activities, including:

- Activity ID
- User ID
- Activity type
- Input text
- Output text
- Source language
- Target language
- Audio filename
- Creation timestamp

### 10. Authentication Architecture

The application uses JWT-based authentication.

General authentication flow:

1. User submits login credentials.
2. Backend verifies the credentials.
3. Backend issues an authentication token.
4. Frontend uses the token for protected API requests.
5. Backend validates the token before granting access.

### 11. Deployment Architecture

The application uses separate hosting platforms for its frontend and backend.

| Component | Hosting Platform |
|---|---|
| React Frontend | Vercel |
| FastAPI Backend | Render |
| Database | TiDB Cloud |
| Source Code | GitHub |

**Application URL:**

https://ai-speech-intelligence-system-eta.vercel.app

**Backend URL:**

https://ai-speech-intelligence-backend.onrender.com

### 12. Data Flow Summary

The overall application follows this communication sequence:

1. User interacts with the React frontend.
2. Frontend sends an API request to FastAPI.
3. Backend validates the request and authentication.
4. Backend invokes the required AI service or speech model.
5. Processing results are returned to the backend.
6. Relevant activity records are stored in TiDB Cloud.
7. Backend returns the response to the frontend.
8. Frontend displays the results to the user.

### 13. Security Considerations

- Passwords are stored as password hashes.
- Protected endpoints require authentication.
- API credentials are maintained as environment variables.
- Database credentials are not included in source code.
- Frontend and backend communicate through API requests.
- User activity is associated with the authenticated account.

### 14. Conclusion

The system architecture integrates modern frontend and backend technologies with AI-powered speech processing services and cloud database infrastructure.

Its modular design separates user interface responsibilities, application logic, AI processing, and data storage, making the application easier to maintain and extend.

**Architecture Status:** Implemented and deployed.