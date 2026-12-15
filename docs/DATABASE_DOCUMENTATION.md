# AI Speech Intelligence System
## Database Documentation

### 1. Introduction

The AI Speech Intelligence System uses TiDB Cloud, a MySQL-compatible database, to store and manage application data.

The database supports user account management, personalized application settings, and speech processing activity history.

The application uses three primary database tables:

1. `users`
2. `user_settings`
3. `speech_history`

### 2. Database Technology

| Property | Details |
|---|---|
| Database Platform | TiDB Cloud |
| Database Compatibility | MySQL |
| Database Name | ai_speech_intelligence_db |
| Backend Integration | Python |
| Database Connector | mysql-connector-python |

### 3. Database Tables

#### 3.1 Users Table

**Table Name:** `users`

**Purpose:**

Stores registered user account information and authentication-related details.

| Column | Description |
|---|---|
| id | Unique user identifier |
| username | User's login username |
| email | User's registered email address |
| full_name | User's full name |
| password_hash | Securely stored password hash |

**Important constraints:**

- `id` identifies each user.
- `username` has a unique constraint.
- `email` has a unique constraint.
- Passwords are stored as hashes rather than plain text.

#### 3.2 User Settings Table

**Table Name:** `user_settings`

**Purpose:**

Stores individual user preferences and application configuration.

| Column | Description |
|---|---|
| user_id | Associated user identifier |
| default_translation_language | User's preferred translation language |
| preferred_tts_language | User's preferred speech generation language |
| theme | Selected application appearance |

**Default settings:**

| Setting | Default Value |
|---|---|
| Default Translation Language | English (`en`) |
| Preferred TTS Language | English (`en`) |
| Theme | Light |

Users can update their preferences through the Settings page.

#### 3.3 Speech History Table

**Table Name:** `speech_history`

**Purpose:**

Stores records of speech recognition, translation, and speech synthesis activities.

| Column | Description |
|---|---|
| id | Unique activity identifier |
| user_id | Associated user identifier |
| activity_type | Type of activity |
| input_text | Original input or audio filename |
| output_text | Processed output |
| source_language | Original language |
| target_language | Selected target language |
| audio_filename | Associated audio filename, when applicable |
| created_at | Activity creation timestamp |

**Supported activity types:**

| Activity Type | Description |
|---|---|
| STT | Speech-to-Text transcription |
| TRANSLATION | Text translation |
| TTS | Text-to-Speech generation |

### 4. Database Relationships

The database associates user accounts with their settings and activity history.

```mermaid
erDiagram
    USERS ||--o| USER_SETTINGS : has
    USERS ||--o{ SPEECH_HISTORY : creates

    USERS {
        int id PK
        string username UK
        string email UK
        string full_name
        string password_hash
    }

    USER_SETTINGS {
        int user_id FK
        string default_translation_language
        string preferred_tts_language
        string theme
    }

    SPEECH_HISTORY {
        int id PK
        int user_id FK
        string activity_type
        text input_text
        text output_text
        string source_language
        string target_language
        string audio_filename
        datetime created_at
    }
```

### 5. Database Operations

The backend performs the following database operations.

**User Management**
- Register new users.
- Retrieve user account information.
- Update user profile details.
- Verify user credentials.

**Settings Management**
- Retrieve user preferences.
- Update translation language.
- Update preferred speech language.
- Update application theme.

**History Management**
- Insert new speech activity records.
- Retrieve user activity history.
- Filter activities by type.
- Search previous activities.
- Retrieve activity counts.

### 6. Speech History Data Flow

The speech history module stores three categories of activities.

#### 6.1 Speech-to-Text

When a user uploads an audio file:

1. Backend processes the uploaded audio.
2. Recognized text is generated.
3. An STT activity record is inserted into `speech_history`.
4. Original input and processed output are stored.

#### 6.2 Translation

When translated text is generated:

1. Original text is received.
2. Translation service processes the request.
3. Translated text is returned.
4. A separate TRANSLATION activity record is inserted into `speech_history`.

This separate record allows translation activities to be counted and filtered independently.

#### 6.3 Text-to-Speech

When a user generates speech:

1. Text input is received.
2. The speech synthesis service generates audio.
3. The generated audio is returned to the frontend.
4. A TTS activity record is inserted into `speech_history`.

### 7. Data Security

The application follows these data security practices:

- Passwords are stored using password hashing.
- User-specific activities are associated with authenticated user accounts.
- JWT authentication protects authorized application operations.
- Database credentials are maintained through environment variables.
- Sensitive credentials are excluded from the GitHub repository.

### 8. Database Usage in the Application

| Application Module | Database Table |
|---|---|
| Registration and Login | users |
| My Profile | users |
| My Account | users |
| Settings | user_settings |
| Speech-to-Text History | speech_history |
| Translation History | speech_history |
| Text-to-Speech History | speech_history |

### 9. Conclusion

The database provides the persistent storage layer for the AI Speech Intelligence System.

The three primary tables organize user accounts, application preferences, and speech processing activities.

This structure supports authenticated access, personalized settings, and independent tracking of speech recognition, translation, and speech synthesis operations.

**Database Status:** Integrated with the deployed application.