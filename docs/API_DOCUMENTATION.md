# API Documentation

## AI Speech Intelligence System

This document describes the REST API endpoints provided by the AI Speech Intelligence System backend, developed using FastAPI.

## 1. API Overview

| Property | Details |
|---|---|
| Backend Framework | FastAPI |
| API Architecture | REST API |
| Data Format | JSON |
| Authentication | JWT-based authentication |
| Audio Upload Format | Multipart Form Data |
| API Documentation | Swagger UI |

### Base URLs

**Local Development**

```text
http://127.0.0.1:8000
```

**Production Backend**

```text
https://ai-speech-intelligence-backend.onrender.com
```

## 2. API Endpoint Summary

The backend currently exposes 11 application endpoints.

| No. | Method | Endpoint | Description |
|---:|---|---|---|
| 1 | GET | `/api/health` | Check backend health |
| 2 | POST | `/api/auth/register` | Register a new user |
| 3 | POST | `/api/auth/login` | Authenticate a user |
| 4 | GET | `/api/auth/me` | Get authenticated user information |
| 5 | GET | `/api/account` | Retrieve account information |
| 6 | GET | `/api/profile` | Retrieve user profile |
| 7 | PUT | `/api/profile` | Update user profile |
| 8 | GET | `/api/settings` | Retrieve user settings |
| 9 | PUT | `/api/settings` | Update user settings |
| 10 | POST | `/api/stt/transcribe` | Upload audio and transcribe speech |
| 11 | GET | `/api/history` | Retrieve speech activity history |

## 3. Health Check API

**Endpoint:** `/api/health`

**Method:** GET

**Description:** Checks whether the backend application is running.

**Request Parameters:** None

**Successful Response:** HTTP 200

**Response Format:** JSON

## 4. Authentication APIs

### 4.1 User Registration

**Endpoint:** `/api/auth/register`

**Method:** POST

**Description:** Registers a new user account.

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "full_name": "string",
  "username": "string",
  "email": "string",
  "password": "string",
  "confirm_password": "string"
}
```

**Successful Response:** HTTP 200

**Validation Error:** HTTP 422

### 4.2 User Login

**Endpoint:** `/api/auth/login`

**Method:** POST

**Description:** Authenticates an existing user using login credentials.

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "username": "string",
  "password": "string"
}
```

**Successful Response:** HTTP 200

**Validation Error:** HTTP 422

### 4.3 Get Current User

**Endpoint:** `/api/auth/me`

**Method:** GET

**Description:** Retrieves information about the currently authenticated user.

**Request Parameters:** None

**Successful Response:** HTTP 200

## 5. Account API

### 5.1 Get Account Information

**Endpoint:** `/api/account`

**Method:** GET

**Description:** Retrieves the account information of the authenticated user.

**Request Parameters:** None

**Successful Response:** HTTP 200

## 6. Profile APIs

### 6.1 Get User Profile

**Endpoint:** `/api/profile`

**Method:** GET

**Description:** Retrieves the user's profile information.

**Request Parameters:** None

**Successful Response:** HTTP 200

### 6.2 Update User Profile

**Endpoint:** `/api/profile`

**Method:** PUT

**Description:** Updates the user's profile information.

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "username": "string",
  "email": "string",
  "full_name": "string"
}
```

**Successful Response:** HTTP 200

**Validation Error:** HTTP 422

## 7. Settings APIs

### 7.1 Get User Settings

**Endpoint:** `/api/settings`

**Method:** GET

**Description:** Retrieves the user's application preferences.

**Request Parameters:** None

**Successful Response:** HTTP 200

### 7.2 Update User Settings

**Endpoint:** `/api/settings`

**Method:** PUT

**Description:** Updates the user's language and theme preferences.

**Content-Type:** `application/json`

**Request Body:**

```json
{
  "default_translation_language": "string",
  "preferred_tts_language": "string",
  "theme": "string"
}
```

**Successful Response:** HTTP 200

**Validation Error:** HTTP 422

## 8. Speech-to-Text API

### 8.1 Upload and Transcribe Audio

**Endpoint:** `/api/stt/transcribe`

**Method:** POST

**Description:** Accepts an audio file, processes speech recognition, and supports language selection for transcription and translation.

**Content-Type:** `multipart/form-data`

**Request Fields:**

| Field | Data Type | Required |
|---|---|---|
| `audio_file` | File | Yes |
| `source_language` | String | No |
| `target_language` | String | No |

**Successful Response:** HTTP 200

**Validation Error:** HTTP 422

## 9. Speech History API

### 9.1 Get Speech History

**Endpoint:** `/api/history`

**Method:** GET

**Description:** Retrieves previously recorded speech activities.

The endpoint supports filtering by activity type and searching history records.

**Query Parameters:**

| Parameter | Data Type | Default | Description |
|---|---|---|---|
| `activity_type` | String | `ALL` | Filters activities by type |
| `search` | String | Empty | Searches history records |

**Supported Activity Types:**

- STT — Speech-to-Text
- TRANSLATION — Text Translation
- TTS — Text-to-Speech
- ALL — All activities

**Example Requests:**

Retrieve all history:

```text
GET /api/history
```

Filter by speech-to-text:

```text
GET /api/history?activity_type=STT
```

Filter by translation:

```text
GET /api/history?activity_type=TRANSLATION
```

Search history:

```text
GET /api/history?search=hello
```

**Successful Response:** HTTP 200

**Validation Error:** HTTP 422

## 10. Authentication and Security

The application uses JWT-based authentication to protect user accounts and associated application data.

Authentication-related functionality includes:

- User registration.
- Login and credential verification.
- Token-based authentication.
- Current user verification.
- Protected account and profile operations.

For endpoints requiring authentication, the frontend sends the access token using the HTTP Authorization header.

```text
Authorization: Bearer <access_token>
```

Passwords and authentication credentials should be handled securely and should never be exposed in public repositories.

## 11. HTTP Response Codes

| Status Code | Meaning |
|---|---|
| 200 | Successful request |
| 401 | Unauthorized request |
| 403 | Forbidden request |
| 404 | Requested resource not found |
| 422 | Request validation error |
| 500 | Internal server error |

The Swagger specification explicitly documents HTTP 200 and 422 for the applicable endpoints. Other codes above describe common HTTP responses and are not a claim that every endpoint explicitly declares them.

## 12. API Documentation and Testing

FastAPI provides interactive API documentation through Swagger UI.

**Local Swagger Documentation:**

```text
http://127.0.0.1:8000/docs
```

**Local OpenAPI Specification:**

```text
http://127.0.0.1:8000/openapi.json
```

These interfaces allow developers to inspect endpoints, request fields, parameters, and response schemas.

## 13. Current API Scope

The current backend route listing contains dedicated endpoints for authentication, account management, profiles, settings, speech-to-text, and history.

Text-to-Speech and translation are application features, but separate dedicated TTS and translation routes are not present in the current route listing. They are therefore not documented as independent endpoints here.

## 14. Conclusion

The API layer connects the React frontend with the FastAPI backend and supports the core functionality of the AI Speech Intelligence System.

It provides structured endpoints for authentication, account management, user preferences, audio transcription, and speech activity history.

This documentation serves as a reference for developers maintaining, testing, and extending the application.