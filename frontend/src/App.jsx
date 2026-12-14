import { useState, useEffect } from "react";

const API_BASE_URL = import.meta.env.PROD
  ? "https://ai-speech-intelligence-backend.onrender.com"
  : "";

const API = {
  login: `${API_BASE_URL}/api/auth/login`,
  register: `${API_BASE_URL}/api/auth/register`,
  me: `${API_BASE_URL}/api/auth/me`,
  profile: `${API_BASE_URL}/api/profile`,
  settings: `${API_BASE_URL}/api/settings`,
  account: `${API_BASE_URL}/api/account`,
  history: `${API_BASE_URL}/api/history`,
  stt: `${API_BASE_URL}/api/stt/transcribe`,
  tts: `${API_BASE_URL}/api/tts/generate`,
};

async function apiRequest(url, token, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.body instanceof FormData
        ? {}
        : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });

  const data =
    options.responseType === "blob"
      ? await response.blob()
      : await response.json().catch(() => ({}));

  if (!response.ok) {
    let message = data.detail || data.message || "Request failed.";
    if (Array.isArray(message)) {
      message = message.map((item) => item.msg).join(", ");
    }
    throw new Error(
      typeof message === "string" ? message : "Request failed."
    );
  }

  return data;
}

function App() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [session, setSession] = useState(null);
  const [activeModule, setActiveModule] = useState("home");

  // Profile
  const [userProfile, setUserProfile] = useState(null);
  const [profileForm, setProfileForm] = useState({
    username: "",
    full_name: "",
    email: "",
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileMessage, setProfileMessage] = useState("");

  // Account
  const [accountData, setAccountData] = useState(null);
  const [accountLoading, setAccountLoading] = useState(false);
  const [accountError, setAccountError] = useState("");

  // Settings
  const [targetLanguage, setTargetLanguage] = useState("en");
  const [ttsLanguage, setTtsLanguage] = useState("te");
  const [theme, setTheme] = useState("light");
  const [settingsLoading, setSettingsLoading] = useState(false);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const [settingsMessage, setSettingsMessage] = useState("");

  // STT
  const [selectedAudio, setSelectedAudio] = useState(null);
  const [sttLoading, setSttLoading] = useState(false);
  const [sttResult, setSttResult] = useState(null);
  const [sttError, setSttError] = useState("");
  const [sttMessage, setSttMessage] = useState("");

  // TTS
  const [ttsText, setTtsText] = useState("");
  const [ttsGender, setTtsGender] = useState("female");
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState("");
  const [ttsAudioUrl, setTtsAudioUrl] = useState(null);

  // History
  const [history, setHistory] = useState([]);
  const [historyFilter, setHistoryFilter] = useState("ALL");
  const [historySearch, setHistorySearch] = useState("");
  const [historySearchApplied, setHistorySearchApplied] = useState("");
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);
  const [downloadingHistoryId, setDownloadingHistoryId] = useState(null);
  // DOWNLOAD GENERATED TTS AUDIO FROM HISTORY
  const downloadHistoryAudio = async (item) => {
    if (!session?.accessToken) {
      alert("Your session has expired. Please log in again.");
      return;
    }

    try {
      setDownloadingHistoryId(item.id);

      const response = await fetch(
        `/api/tts/history/${item.id}/download`,
        {
          method: "GET",
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        }
      );

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(
          errorData.detail || `Audio download failed (${response.status}).`
        );
      }

      const audioBlob = await response.blob();
      if (!audioBlob.size) {
        throw new Error("The audio file is empty or unavailable.");
      }

      const downloadUrl = URL.createObjectURL(audioBlob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = item.audio_filename || `speech_${item.id}.mp3`;
      document.body.appendChild(link);
      link.click();
      link.remove();

      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    } catch (error) {
      console.error("History audio download error:", error);
      alert(error.message || "Unable to download audio.");
    } finally {
      setDownloadingHistoryId(null);
    }
  };
  // Login and registration
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [authMode, setAuthMode] = useState("login");
  const [registerForm, setRegisterForm] = useState({
    full_name: "",
    username: "",
    email: "",
    password: "",
    confirm_password: "",
  });
  const [registerLoading, setRegisterLoading] = useState(false);
  const [registerError, setRegisterError] = useState("");
  const [registerMessage, setRegisterMessage] = useState("");

  useEffect(() => {
    return () => {
      if (ttsAudioUrl) URL.revokeObjectURL(ttsAudioUrl);
    };
  }, [ttsAudioUrl]);

  // LOAD PROFILE, SETTINGS AND ACCOUNT
  const loadUserData = async (token) => {
    setProfileLoading(true);
    setSettingsLoading(true);
    setAccountLoading(true);
    setProfileError("");
    setSettingsError("");
    setAccountError("");

    const results = await Promise.allSettled([
      apiRequest(API.profile, token),
      apiRequest(API.settings, token),
      apiRequest(API.account, token),
    ]);

    if (results[0].status === "fulfilled") {
      const profile = results[0].value.profile;
      setUserProfile(profile);
      setProfileForm({
        username: profile?.username || "",
        full_name: profile?.full_name || "",
        email: profile?.email || "",
      });
    } else {
      setProfileError(results[0].reason.message);
    }

    if (results[1].status === "fulfilled") {
      const settings = results[1].value.settings;
      setTargetLanguage(
        settings?.default_translation_language || "en"
      );
      setTtsLanguage(settings?.preferred_tts_language || "en");
      setTheme(settings?.theme || "light");
    } else {
      setSettingsError(results[1].reason.message);
    }

    if (results[2].status === "fulfilled") {
      setAccountData(results[2].value.account);
    } else {
      setAccountError(results[2].reason.message);
    }

    setProfileLoading(false);
    setSettingsLoading(false);
    setAccountLoading(false);
  };

  // LOGIN
  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setErrorMessage("");

    try {
      const loginData = await apiRequest(API.login, null, {
        method: "POST",
        body: JSON.stringify({ username, password }),
      });

      const token = loginData.access_token;
      if (!token) {
        throw new Error("Authentication token was not received.");
      }

      const userData = await apiRequest(API.me, token);

      setSession({
        accessToken: token,
        username: userData.username,
        id: userData.id,
      });

      setUserProfile(userData);
      setProfileForm({
        username: userData.username || "",
        full_name: userData.full_name || "",
        email: userData.email || "",
      });

      setPassword("");
      await loadUserData(token);
    } catch (error) {
      console.error("Login error:", error);
      setErrorMessage(
        error instanceof TypeError
          ? "Cannot connect to the backend. Please check the server."
          : error.message
      );
    } finally {
      setLoading(false);
    }
  };

  // REGISTER NEW USER
  const handleRegister = async (event) => {
    event.preventDefault();
    setRegisterError("");
    setRegisterMessage("");

    const payload = {
      full_name: registerForm.full_name.trim(),
      username: registerForm.username.trim(),
      email: registerForm.email.trim().toLowerCase(),
      password: registerForm.password,
      confirm_password: registerForm.confirm_password,
    };

    if (!payload.full_name || !payload.username || !payload.email) {
      setRegisterError("Please complete all required fields.");
      return;
    }

    if (payload.password !== payload.confirm_password) {
      setRegisterError("Passwords do not match.");
      return;
    }

    setRegisterLoading(true);

    try {
      const data = await apiRequest(API.register, null, {
        method: "POST",
        body: JSON.stringify(payload),
      });

      setUsername(data.user?.username || payload.username);
      setPassword("");
      setRegisterForm({
        full_name: "",
        username: "",
        email: "",
        password: "",
        confirm_password: "",
      });
      setAuthMode("login");
      setRegisterMessage(
        data.message || "Account created successfully. Please sign in."
      );
      setErrorMessage("");
    } catch (error) {
      setRegisterError(
        error instanceof TypeError
          ? "Cannot connect to the backend. Please check the server."
          : error.message
      );
    } finally {
      setRegisterLoading(false);
    }
  };

  // LOGOUT
  const handleLogout = () => {
    setSession(null);
    setUserProfile(null);
    setAccountData(null);
    setUsername("");
    setPassword("");
    setErrorMessage("");
    setActiveModule("home");

    setProfileForm({
      username: "",
      full_name: "",
      email: "",
    });
    setProfileError("");
    setProfileMessage("");
    setSettingsError("");
    setSettingsMessage("");

    setTtsAudioUrl(null);
    setTtsError("");
    setTtsText("");
    setTtsGender("female");
    setSelectedAudio(null);
    setSttResult(null);
    setSttError("");
    setSttMessage("");

    setHistory([]);
    setHistorySearch("");
    setHistorySearchApplied("");
    setHistoryFilter("ALL");
    setSelectedHistoryItem(null);
  };

  // UPDATE PROFILE
  const handleSaveProfile = async (event) => {
    event.preventDefault();
    if (!session?.accessToken) return;

    setProfileSaving(true);
    setProfileError("");
    setProfileMessage("");

    try {
      const data = await apiRequest(API.profile, session.accessToken, {
        method: "PUT",
        body: JSON.stringify({
          username: profileForm.username.trim(),
          full_name: profileForm.full_name.trim(),
          email: profileForm.email.trim(),
        }),
      });

      const updatedProfile = data.profile;
      setUserProfile(updatedProfile);
      setProfileForm({
        username: updatedProfile.username || "",
        full_name: updatedProfile.full_name || "",
        email: updatedProfile.email || "",
      });

      setSession((previous) => ({
        ...previous,
        username: updatedProfile.username || previous.username,
        id: updatedProfile.id ?? previous.id,
      }));

      setProfileMessage(
        data.message || "Profile updated successfully."
      );

      const accountResponse = await apiRequest(
        API.account,
        session.accessToken
      );
      setAccountData(accountResponse.account);
    } catch (error) {
      setProfileError(error.message);
    } finally {
      setProfileSaving(false);
    }
  };

  // SAVE SETTINGS
  const handleSaveSettings = async () => {
    if (!session?.accessToken) return;

    setSettingsSaving(true);
    setSettingsError("");
    setSettingsMessage("");

    try {
      const data = await apiRequest(API.settings, session.accessToken, {
        method: "PUT",
        body: JSON.stringify({
          default_translation_language: targetLanguage,
          preferred_tts_language: ttsLanguage,
          theme,
        }),
      });

      const savedSettings = data.settings;
      setTargetLanguage(savedSettings.default_translation_language);
      setTtsLanguage(savedSettings.preferred_tts_language);
      setTheme(savedSettings.theme);
      setSettingsMessage(
        data.message || "Settings saved successfully."
      );
    } catch (error) {
      setSettingsError(error.message);
    } finally {
      setSettingsSaving(false);
    }
  };

  // SPEECH-TO-TEXT
  const handleTranscribe = async (event) => {
    event.preventDefault();

    if (!selectedAudio) {
      setSttError("Please select an audio file.");
      return;
    }

    setSttLoading(true);
    setSttError("");
    setSttMessage("");
    setSttResult(null);

    try {
      const allowedExtensions = ["mp3", "wav", "m4a", "aac", "ogg"];
      const extension = selectedAudio.name
        .split(".")
        .pop()
        .toLowerCase();

      if (!allowedExtensions.includes(extension)) {
        throw new Error("Unsupported audio format.");
      }

      if (selectedAudio.size > 25 * 1024 * 1024) {
        throw new Error("Audio file must be smaller than 25 MB.");
      }

      const formData = new FormData();
      formData.append("audio_file", selectedAudio);
      formData.append("target_language", targetLanguage);

      const data = await apiRequest(API.stt, session.accessToken, {
        method: "POST",
        body: formData,
      });

      setSttResult(data);
      setSttMessage("Transcription completed successfully.");
    } catch (error) {
      setSttError(error.message);
    } finally {
      setSttLoading(false);
    }
  };

  // TEXT-TO-SPEECH - EDGE TTS
  const handleGenerateSpeech = async () => {
    const cleanText = ttsText.trim();

    if (!cleanText) {
      setTtsError("Please enter some text to generate speech.");
      return;
    }

    if (!session?.accessToken) {
      setTtsError("Your session has expired. Please log in again.");
      return;
    }

    setTtsLoading(true);
    setTtsError("");
    setTtsAudioUrl(null);

    try {
      const response = await fetch(API.tts, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.accessToken}`,
        },
        body: JSON.stringify({
          text: cleanText,
          language: ttsLanguage,
          gender: ttsGender,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        let message =
          errorData.detail || "Speech generation failed.";

        if (Array.isArray(message)) {
          message = message.map((item) => item.msg).join(", ");
        }

        throw new Error(message);
      }

      const audioBlob = await response.blob();

      if (!audioBlob.size) {
        throw new Error("Generated audio file is empty.");
      }

      const mp3Blob = new Blob([audioBlob], {
        type: "audio/mpeg",
      });

      const audioUrl = URL.createObjectURL(mp3Blob);
      setTtsAudioUrl(audioUrl);
    } catch (error) {
      console.error("TTS generation error:", error);
      setTtsError(error.message);
    } finally {
      setTtsLoading(false);
    }
  };

  // HISTORY
  const fetchHistory = async () => {
    if (!session?.accessToken) return;

    setHistoryLoading(true);
    setHistoryError("");

    try {
      const data = await apiRequest(
        API.history,
        session.accessToken
      );
      setHistory(
        Array.isArray(data.history) ? data.history : []
      );
    } catch (error) {
      setHistoryError(error.message);
      setHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (activeModule === "history" && session?.accessToken) {
      fetchHistory();
    }
  }, [activeModule, session?.accessToken]);

  const handleHistorySearch = (event) => {
    event.preventDefault();
    setHistorySearchApplied(historySearch.trim());
  };

  const totalHistoryCount = history.length;
  const sttHistoryCount = history.filter(
    (item) => item.activity_type === "STT"
  ).length;
  const translationHistoryCount = history.filter(
    (item) => item.activity_type === "TRANSLATION"
  ).length;
  const ttsHistoryCount = history.filter(
    (item) => item.activity_type === "TTS"
  ).length;

  const filteredHistory = history.filter((item) => {
    const matchesFilter =
      historyFilter === "ALL" ||
      item.activity_type === historyFilter;

    const searchText = historySearchApplied.toLowerCase();

    const values = [
      item.id,
      item.activity_type,
      item.input_text,
      item.output_text,
      item.audio_filename,
      item.source_language,
      item.target_language,
    ];

    const matchesSearch =
      !searchText ||
      values.some(
        (value) =>
          value != null &&
          String(value).toLowerCase().includes(searchText)
      );

    return matchesFilter && matchesSearch;
  });

  // COPY AND DOWNLOAD
  const handleCopyTranscription = async () => {
    if (!sttResult?.transcription) return;

    try {
      await navigator.clipboard.writeText(
        sttResult.transcription
      );
      setSttMessage("Transcription copied successfully.");
      setSttError("");
    } catch {
      setSttError(
        "Unable to copy transcription. Check browser permissions."
      );
    }
  };

  const downloadTextFile = (content, filename) => {
    const blob = new Blob([content], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleDownloadOriginal = () => {
    if (!sttResult?.transcription) return;

    downloadTextFile(
      sttResult.transcription,
      `transcription-${sttResult.detected_language}.txt`
    );

    setSttMessage("Original transcription downloaded.");
    setSttError("");
  };

  const handleDownloadTranslation = () => {
    if (!sttResult?.translated_text) return;

    downloadTextFile(
      sttResult.translated_text,
      `translation-${sttResult.target_language}.txt`
    );

    setSttMessage("Translated text downloaded.");
    setSttError("");
  };

  const formatHistoryDate = (dateValue) => {
    if (!dateValue) return "Date unavailable";

    const date = new Date(dateValue.replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return dateValue;

    return date.toLocaleString("en-IN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  const navClass = (module) =>
    `group flex w-full items-center gap-4 rounded-xl border px-4 py-3.5 text-left text-sm font-bold transition-all duration-200 ${
      activeModule === module
        ? "border-cyan-500/70 bg-cyan-500/15 text-cyan-300 shadow-sm shadow-cyan-500/10"
        : "border-slate-700/80 bg-slate-800/60 text-slate-300 hover:border-slate-600 hover:bg-slate-800 hover:text-white"
    }`;

  // ICON COMPONENT
  const Icon = ({ type, size = 21 }) => {
    const common = {
      width: size,
      height: size,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      className: "shrink-0",
    };

    const paths = {
      home: (
        <>
          <rect x="3" y="3" width="7" height="7" rx="1" />
          <rect x="14" y="3" width="7" height="7" rx="1" />
          <rect x="3" y="14" width="7" height="7" rx="1" />
          <rect x="14" y="14" width="7" height="7" rx="1" />
        </>
      ),
      upload: (
        <>
          <path d="M12 16V4m-5 5 5-5 5 5" />
          <path d="M4 16v4h16v-4" />
        </>
      ),
      fileText: (
        <>
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <path d="M14 2v6h6M8 13h8M8 17h8" />
        </>
      ),
      mic: (
        <>
          <rect x="9" y="2" width="6" height="13" rx="3" />
          <path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3M8 22h8" />
        </>
      ),
      volume: (
        <>
          <path d="M11 5 6 9H3v6h3l5 4z" />
          <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />
        </>
      ),
      history: (
        <>
          <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" />
          <path d="M3 3v5h5M12 7v5l3 2" />
        </>
      ),
      user: (
        <>
          <circle cx="12" cy="8" r="4" />
          <path d="M5 21a7 7 0 0 1 14 0" />
        </>
      ),
      settings: (
        <>
          <circle cx="12" cy="12" r="3" />
          <path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.5.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.5-.9l-1.7.6-1.4-2.4 1.4-1.1a8 8 0 0 1 0-1.8l-1.4-1.1 1.4-2.4 1.7.6a8 8 0 0 1 1.5-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.5.9l1.7-.6 1.4 2.4-1.4 1.1a8 8 0 0 1 0 1.8Z" />
        </>
      ),
      account: (
        <>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="10" r="3" />
          <path d="M6.5 18a6 6 0 0 1 11 0" />
        </>
      ),
      logout: (
        <>
          <path d="M10 17l5-5-5-5M15 12H3" />
          <path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" />
        </>
      ),
    };

    return <svg {...common}>{paths[type]}</svg>;
  };

  const languageOptions = (
    <>
      <option value="en">English</option>
      <option value="te">Telugu</option>
      <option value="hi">Hindi</option>
      <option value="kn">Kannada</option>
      <option value="ta">Tamil</option>
    </>
  );

  // AUTHENTICATED APPLICATION
  if (session) {
    return (
      <div className="flex h-screen w-full max-w-full overflow-hidden bg-slate-950 text-white">

        {/* SIDEBAR */}
        <aside className="z-20 flex h-full w-[255px] shrink-0 flex-col border-r border-slate-800 bg-[#0b1424] px-5 pt-2 pb-5 max-md:w-[76px] max-md:px-2.5">
          <div className="mb-5 border-b border-slate-800 px-2 pb-3 pt-0 max-md:px-0 max-md:text-center">
            <p className="text-xl font-extrabold tracking-wider text-white max-md:text-[10px] max-md:tracking-normal">
              WORKSPACE
            </p>
            <p className="mt-1 text-xs font-bold uppercase tracking-[2px] text-cyan-400 max-md:text-[8px] max-md:tracking-normal">
              Navigation Menu
            </p>
          </div>

          <nav className="flex-1 space-y-3 overflow-y-auto">
            {[
              ["home", "Home", "home"],
              ["stt", "Speech to Text", "mic"],
              ["tts", "Text to Speech", "volume"],
              ["history", "My History", "history"],
              ["profile", "My Profile", "user"],
              ["settings", "Settings", "settings"],
            ].map(([module, label, icon]) => (
              <button
                key={module}
                type="button"
                onClick={() => setActiveModule(module)}
                className={navClass(module)}
                title={label}
              >
                <Icon type={icon} />
                <span className="max-md:hidden">{label}</span>
              </button>
            ))}
          </nav>

          <div className="mt-6 shrink-0 space-y-2 border-t border-slate-800 pt-5">
            <button
              type="button"
              onClick={() => setActiveModule("account")}
              className={`flex w-full items-center gap-4 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-3.5 text-sm font-bold text-cyan-300 transition hover:bg-cyan-500/20 max-md:justify-center max-md:px-2 ${
                activeModule === "account"
                  ? "ring-1 ring-cyan-400"
                  : ""
              }`}
              title="My Account"
            >
              <Icon type="account" />
              <span className="max-md:hidden">My Account</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center gap-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3.5 text-sm font-bold text-rose-400 transition hover:border-rose-500/60 hover:bg-rose-500/20 max-md:justify-center max-md:px-2"
              title="Logout"
            >
              <Icon type="logout" />
              <span className="max-md:hidden">Logout</span>
            </button>
          </div>
        </aside>

        {/* MAIN AREA */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">

          {/* HEADER */}
          <header className="z-10 flex shrink-0 items-center justify-between gap-3 border-b border-slate-800 bg-slate-900/70 px-5 py-4 md:px-8">
            <div className="flex min-w-0 items-center gap-3">
              <div className="min-w-0">
                <h1 className="text-xl font-extrabold tracking-tight text-white md:text-2xl">
                  AI Speech System
                </h1>
                <p className="mt-1 text-[10px] font-bold tracking-[2.5px] text-cyan-400">
                  INTELLIGENT WORKSPACE
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setActiveModule("account")}
              className="flex shrink-0 items-center gap-3 rounded-full border border-slate-700 bg-slate-800/70 py-1.5 pl-2 pr-4 transition hover:border-cyan-500/50"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-cyan-600 font-bold">
                {session.username.charAt(0).toUpperCase()}
              </span>
              <span className="hidden text-sm font-medium text-slate-300 sm:inline">
                {session.username}
              </span>
            </button>
          </header>

          {/* MAIN CONTENT */}
          <main className="min-h-0 min-w-0 flex-1 overflow-y-auto overflow-x-hidden p-5 md:p-8">

            {/* HOME */}
            {activeModule === "home" && (
              <div className="mx-auto w-full max-w-[1500px]">


                  {/* WELCOME BANNER */}
                  <section className="relative mb-4 w-full overflow-hidden rounded-2xl border border-cyan-500/25 bg-gradient-to-r from-[#101f3b] via-[#102944] to-[#091a2b] px-5 py-4 shadow-lg shadow-blue-950/20 md:px-7 md:py-5">

                    {/* Subtle Background Effects */}
                    <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-cyan-400/[0.07] blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-blue-500/[0.08] blur-3xl" />

                    <div className="relative z-10">

                      {/* TOP BADGES */}
                      <div className="mb-4 flex items-center justify-between gap-3">
                        <span className="rounded-full border border-emerald-400/25 bg-emerald-400/[0.07] px-3 py-1 text-[10px] font-bold tracking-[1.5px] text-emerald-300">
                          AI SYSTEM ACTIVE
                        </span>

                        <span className="rounded-full border border-cyan-400/15 bg-cyan-400/[0.04] px-3 py-1 text-[10px] font-semibold tracking-[1.5px] text-cyan-300/80">
                          SMART SPEECH TECHNOLOGY
                        </span>
                      </div>

                      {/* MAIN CONTENT */}
                      <div className="grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr] lg:gap-7">

                        {/* LEFT CONTENT */}
                        <div>
                          <h2 className="text-2xl font-extrabold leading-tight tracking-tight text-white md:text-3xl lg:text-[36px]">
                            Welcome to AI Speech
                            <span className="block text-cyan-400">
                              Intelligence System
                            </span>
                          </h2>

                          <p className="mt-2 text-sm font-medium leading-6 text-blue-100 md:text-base">
                            Your intelligent workspace for multilingual speech conversion.
                          </p>

                          <div className="mt-3 h-1 w-14 rounded-full bg-cyan-400"/>
                        </div>

                        {/* RIGHT CONTENT */}
                          <div className="lg:border-l lg:border-cyan-400/15 lg:pl-6">
                            <h3 className="text-xl font-extrabold text-white md:text-2xl">
                              Break Language Barriers with AI
                            </h3>

                            <p className="mt-2 text-sm font-medium leading-6 text-slate-300">
                              Convert speech into text, translate conversations, and generate natural-sounding audio with the power of AI. Everything you need in one intelligent platform.
                            </p>

                            <div className="mt-3 flex flex-wrap gap-2">

                              <button
                                onClick={() => setActiveModule("stt")}
                                className="cursor-pointer rounded-lg border border-blue-400/25 bg-blue-400/[0.07] px-2.5 py-1.5 text-xs font-semibold text-blue-200 transition hover:border-blue-400/60 hover:bg-blue-400/20 hover:text-white"
                              >
                                Speech Recognition
                              </button>

                              <button
                                className="cursor-pointer rounded-lg border border-purple-400/25 bg-purple-400/[0.07] px-2.5 py-1.5 text-xs font-semibold text-purple-200 transition hover:border-purple-400/60 hover:bg-purple-400/20 hover:text-white"
                              >
                                Language Translation
                              </button>

                              <button
                                onClick={() => setActiveModule("tts")}
                                className="cursor-pointer rounded-lg border border-emerald-400/25 bg-emerald-400/[0.07] px-2.5 py-1.5 text-xs font-semibold text-emerald-200 transition hover:border-emerald-400/60 hover:bg-emerald-400/20 hover:text-white"
                              >
                                Speech Generation
                              </button>

                            </div>
                          </div>

                      </div>
                    </div>
                  </section>


                {/* WORKSPACE MODULES */}
                <div className="mb-3">
                  <h3 className="text-xl font-extrabold text-white">
                    Explore Your Workspace
                  </h3>
                  <p className="mt-1 text-sm font-medium text-slate-400">
                    Choose an AI speech tool to get started.
                  </p>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                  {/* STT CARD */}
                  <div className="rounded-2xl border-2 border-blue-500/70 bg-slate-900 p-5 shadow-lg shadow-blue-950/30 transition hover:border-blue-400">
                    <h3 className="mt-3 text-2xl font-extrabold">
                      Speech to Text
                    </h3>
                    <p className="mt-2 text-lg font-medium leading-6 text-slate-300">
                      Upload an audio recording, detect its spoken language,
                      generate a transcription and translate it.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveModule("stt")}
                      className="mt-4 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-bold transition hover:bg-blue-500"
                    >
                      Open Speech to Text
                    </button>
                  </div>

                  {/* TTS CARD */}
                  <div className="rounded-2xl border-2 border-emerald-500/70 bg-slate-900 p-5 shadow-lg shadow-emerald-950/30 transition hover:border-emerald-400">
                    <h3 className="mt-3 text-2xl font-extrabold">
                      Text to Speech
                    </h3>
                    <p className="mt-2 text-lg font-medium leading-6 text-slate-300">
                      Convert written text into natural-sounding speech
                      that you can listen to and download.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveModule("tts")}
                      className="mt-4 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-bold transition hover:bg-emerald-500"
                    >
                      Open Text to Speech
                    </button>
                  </div>
                </div>

                {/* ABOUT APPLICATION */}
                <div className="mt-4 rounded-2xl border border-slate-700 bg-slate-900/80 p-4 md:p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h4 className="text-2xl font-extrabold text-white">
                      Supported Languages
                    </h4>

                    <span className="rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[10px] font-bold tracking-wider text-cyan-300">
                      LOCAL AI PLATFORM
                    </span>
                  </div>

                  <div className="mt-2">
                    <div className="mt-3 flex flex-wrap gap-3">
                      {["English", "Telugu", "Hindi", "Kannada", "Tamil"].map((language) => (
                        <span
                          key={language}
                          className="cursor-pointer rounded-xl border-2 border-cyan-500/50 bg-cyan-500/10 px-5 py-3 text-sm font-extrabold tracking-wide text-cyan-300 shadow-md transition-all duration-200 hover:-translate-y-1 hover:border-cyan-300 hover:bg-cyan-500/20 hover:text-white hover:shadow-cyan-500/20"
                        >
                          {language}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STT */}
            {activeModule === "stt" && (
              <div className="mx-auto w-full max-w-[1500px]">
                <div className="mb-8">
                  <h2 className="text-2xl font-bold">
                    Speech-to-Text Converter
                  </h2>
                  <p className="mt-2 text-slate-400">
                    Convert audio recordings into multilingual text.
                  </p>
                </div>

                <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
                <div className="min-w-0 rounded-2xl border-2 border-blue-500/70 bg-slate-900 p-6 shadow-lg md:p-8">
                  <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-blue-500/40 bg-blue-600/15 text-blue-400">
                    <Icon type="mic" size={30} />
                  </div>

                  <h3 className="mt-5 text-2xl font-bold">
                    Upload Audio
                  </h3>
                  <p className="mt-2 text-sm text-slate-400">
                    Select an audio recording to generate its transcription.
                  </p>

                  <form onSubmit={handleTranscribe}>
                    <label
                      htmlFor="audio-upload"
                      className="mt-6 flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-blue-500/50 bg-slate-800/50 p-8 text-center hover:border-blue-400"
                    >
                      <span className="flex h-14 w-14 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                        <Icon type="upload" size={30} />
                      </span>
                      <span className="mt-4 text-sm font-bold text-blue-400">
                        Choose audio file
                      </span>
                      <span className="mt-2 text-xs text-slate-400">
                        MP3, WAV, M4A, AAC or OGG | Maximum 25 MB
                      </span>
                      <input
                        id="audio-upload"
                        type="file"
                        accept=".mp3,.wav,.m4a,.aac,.ogg"
                        className="hidden"
                        onChange={(event) => {
                          setSelectedAudio(
                            event.target.files?.[0] || null
                          );
                          setSttResult(null);
                          setSttError("");
                          setSttMessage("");
                        }}
                      />
                    </label>

                    {selectedAudio && (
                      <div className="mt-5 rounded-lg border border-slate-700 bg-slate-800 p-4">
                        <div className="flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium">
                              {selectedAudio.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {(
                                selectedAudio.size /
                                (1024 * 1024)
                              ).toFixed(2)}{" "}
                              MB
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedAudio(null);
                              setSttResult(null);
                              setSttError("");
                              setSttMessage("");
                            }}
                            className="shrink-0 text-sm text-red-400"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    )}

                    <div className="mt-6">
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Translate Output To
                      </label>
                      <select
                        value={targetLanguage}
                        onChange={(event) => {
                          setTargetLanguage(event.target.value);
                          setSttResult(null);
                          setSttError("");
                          setSttMessage("");
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
                      >
                        {languageOptions}
                      </select>
                      <p className="mt-2 text-xs text-slate-500">
                        The spoken language will be detected automatically.
                      </p>
                    </div>

                    <button
                      type="submit"
                      disabled={!selectedAudio || sttLoading}
                      className="mt-6 w-full rounded-lg bg-blue-600 px-5 py-3 font-bold hover:bg-blue-500 disabled:opacity-50"
                    >
                      {sttLoading
                        ? "Processing Audio..."
                        : "Transcribe Audio"}
                    </button>
                  </form>

                  {sttLoading && (
                    <div className="mt-5 rounded-lg bg-blue-500/10 p-4 text-center text-sm text-blue-300">
                      AI is processing your audio. Please keep this page open.
                    </div>
                  )}

                  {sttError && (
                    <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                      {sttError}
                    </div>
                  )}

                  {sttMessage && (
                    <div className="mt-5 rounded-lg bg-emerald-500/10 p-4 text-sm text-emerald-400">
                      {sttMessage}
                    </div>
                  )}
                </div>

                <div className="min-w-0 rounded-2xl border-2 border-blue-500/50 bg-slate-900 p-6 md:p-8">
                {sttResult ? (
                  <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                      <h3 className="text-xl font-bold">Transcription Result</h3>
                      <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">Completed</span>
                    </div>
                    <div className="mt-6 grid gap-4 sm:grid-cols-2">
                      <div className="rounded-lg bg-slate-800 p-4">
                        <p className="text-xs text-slate-400">
                          Detected Language
                        </p>
                        <p className="mt-2 text-lg font-semibold text-blue-400">
                          {sttResult.detected_language?.toUpperCase() || "—"}
                        </p>
                      </div>

                      <div className="rounded-lg bg-slate-800 p-4">
                        <p className="text-xs text-slate-400">
                          Language Detection Confidence
                        </p>
                        <p className="mt-2 text-lg font-semibold text-emerald-400">
                          {typeof sttResult.language_probability === "number"
                            ? `${(
                                sttResult.language_probability * 100
                              ).toFixed(2)}%`
                            : "—"}
                        </p>
                      </div>
                    </div>

                    <div className="mt-6 grid gap-6 lg:grid-cols-2">
                      <div>
                        <p className="mb-3 text-sm font-semibold text-blue-400">
                          Original Transcription
                        </p>
                        <div className="min-h-48 whitespace-pre-wrap break-words rounded-lg border border-slate-700 bg-slate-950 p-5 text-sm leading-7 text-slate-200">
                          {sttResult.transcription ||
                            "No speech was recognized."}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleCopyTranscription}
                            disabled={!sttResult.transcription}
                            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                          >
                            Copy Original
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadOriginal}
                            disabled={!sttResult.transcription}
                            className="rounded-lg border border-slate-700 px-4 py-2 text-sm disabled:opacity-50"
                          >
                            Download Original
                          </button>
                        </div>
                      </div>

                      <div>
                        <p className="mb-3 text-sm font-semibold text-emerald-400">
                          Translated Text
                        </p>
                        <div className="min-h-48 whitespace-pre-wrap break-words rounded-lg border border-slate-700 bg-slate-950 p-5 text-sm leading-7 text-slate-200">
                          {sttResult.translated_text ||
                            "No translated text available."}
                        </div>

                        <div className="mt-3 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await navigator.clipboard.writeText(
                                  sttResult.translated_text
                                );
                                setSttMessage(
                                  "Translation copied successfully."
                                );
                                setSttError("");
                              } catch {
                                setSttError(
                                  "Unable to copy translation."
                                );
                              }
                            }}
                            disabled={!sttResult.translated_text}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold disabled:opacity-50"
                          >
                            Copy Translation
                          </button>
                          <button
                            type="button"
                            onClick={handleDownloadTranslation}
                            disabled={!sttResult.translated_text}
                            className="rounded-lg border border-slate-700 px-4 py-2 text-sm disabled:opacity-50"
                          >
                            Download Translation
                          </button>
                        </div>
                      </div>
                    </div>

                    {Array.isArray(sttResult.translation_route) && (
                      <div className="mt-5 rounded-lg bg-slate-800 p-4">
                        <p className="text-xs text-slate-400">
                          Translation route
                        </p>
                        <p className="mt-2 text-sm font-medium text-blue-300">
                          {sttResult.translation_route
                            .join(" > ")
                            .toUpperCase()}
                        </p>
                      </div>
                    )}

                    <p className="mt-4 text-xs text-slate-500">
                      Detection confidence is not a measure of transcription accuracy.
                    </p>
                  </>
                ) : (
                  <div className="flex min-h-[520px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/50 px-6 py-12 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400">
                      <Icon type="fileText" size={32} />
                    </div>
                    <h3 className="mt-5 text-xl font-bold text-slate-200">Transcription Workspace</h3>
                    <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Your detected language, original transcription, and translated text will appear here after you upload and process an audio file.</p>
                  </div>
                )}
                </div>
                </div>
              </div>
            )}

            {/* TTS - EDGE NEURAL VOICES */}
            {activeModule === "tts" && (
              <div className="mx-auto w-full max-w-[1500px] min-w-0">
                <div className="mb-7">
                  <h2 className="text-2xl font-bold md:text-3xl">
                    Text-to-Speech Generator
                  </h2>
                  <p className="mt-2 text-sm text-slate-400">
                    Convert written content into natural-sounding multilingual speech.
                  </p>
                </div>

                <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-2">
                  {/* LEFT: SPEECH INPUT AND SETTINGS */}
                  <div className="min-w-0 rounded-2xl border-2 border-emerald-500/50 bg-slate-900 p-6 md:p-8">
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-emerald-500/40 bg-emerald-500/15 text-emerald-400">
                      <Icon type="volume" size={30} />
                    </div>

                    <h3 className="mt-5 text-xl font-bold">Speech Generation</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-400">
                      Generate natural-sounding speech using Microsoft Edge Neural Voices.
                    </p>

                    <div className="mt-6">
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Enter Your Text
                      </label>
                      <textarea
                        value={ttsText}
                        onChange={(event) => {
                          setTtsText(event.target.value);
                          setTtsError("");
                          setTtsAudioUrl(null);
                        }}
                        placeholder="Type something you want to convert into speech..."
                        rows={7}
                        maxLength={5000}
                        className="w-full resize-none rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-sm leading-7 text-white outline-none focus:border-emerald-500"
                      />
                      <p className="mt-2 text-right text-xs text-slate-500">
                        {ttsText.length}/5000 characters
                      </p>
                    </div>

                    <div className="mt-5">
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Select Speech Language
                      </label>
                      <select
                        value={ttsLanguage}
                        onChange={(event) => {
                          setTtsLanguage(event.target.value);
                          setTtsError("");
                          setTtsAudioUrl(null);
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
                      >
                        <option value="en">English</option>
                        <option value="te">Telugu</option>
                        <option value="hi">Hindi</option>
                        <option value="kn">Kannada</option>
                        <option value="ta">Tamil</option>
                      </select>
                    </div>

                    <div className="mt-5">
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Select Voice
                      </label>
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          type="button"
                          onClick={() => {
                            setTtsGender("female");
                            setTtsError("");
                            setTtsAudioUrl(null);
                          }}
                          className={`rounded-xl border-2 px-4 py-4 text-sm font-bold transition ${
                            ttsGender === "female"
                              ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                              : "border-slate-700 bg-slate-800 text-slate-300 hover:border-emerald-500/50"
                          }`}
                        >
                          <span className="mb-2 flex justify-center text-pink-300"><Icon type="user" size={28} /></span>
                          <span className="block">Female Voice</span>
                          {ttsGender === "female" && (
                            <span className="mt-1 block text-xs text-emerald-400">Selected</span>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setTtsGender("male");
                            setTtsError("");
                            setTtsAudioUrl(null);
                          }}
                          className={`rounded-xl border-2 px-4 py-4 text-sm font-bold transition ${
                            ttsGender === "male"
                              ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                              : "border-slate-700 bg-slate-800 text-slate-300 hover:border-emerald-500/50"
                          }`}
                        >
                          <span className="mb-2 flex justify-center text-blue-300"><Icon type="user" size={28} /></span>
                          <span className="block">Male Voice</span>
                          {ttsGender === "male" && (
                            <span className="mt-1 block text-xs text-emerald-400">Selected</span>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="mt-4 rounded-lg border border-slate-700 bg-slate-800/70 p-3">
                      <p className="text-xs leading-6 text-slate-400">
                        Five supported languages with male and female neural voices. Default voice: Female.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleGenerateSpeech}
                      disabled={!ttsText.trim() || ttsLoading}
                      className="mt-6 w-full rounded-lg bg-emerald-600 px-5 py-3 font-bold hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {ttsLoading ? "Generating Speech..." : "Generate Speech"}
                    </button>
                  </div>

                  {/* RIGHT: GENERATED SPEECH RESULT */}
                  <div className="min-w-0 rounded-2xl border-2 border-emerald-500/50 bg-slate-900 p-6 md:p-8">
                    {ttsAudioUrl ? (
                      <div className="flex min-h-[520px] flex-col justify-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
                          <Icon type="volume" size={32} />
                        </div>
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                          <h3 className="text-xl font-bold text-emerald-400">
                            Speech Generated Successfully!
                          </h3>
                          <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs text-emerald-400">Completed</span>
                        </div>
                        <p className="mt-2 text-sm leading-6 text-slate-400">
                          Your MP3 audio is ready. Listen to it or download it below.
                        </p>

                        <div className="mt-6 grid gap-4 sm:grid-cols-2">
                          <div className="rounded-lg bg-slate-800 p-4">
                            <p className="text-xs text-slate-400">Speech Language</p>
                            <p className="mt-2 text-lg font-semibold text-emerald-400">
                              {{ en: "English", te: "Telugu", hi: "Hindi", kn: "Kannada", ta: "Tamil" }[ttsLanguage]}
                            </p>
                          </div>
                          <div className="rounded-lg bg-slate-800 p-4">
                            <p className="text-xs text-slate-400">Selected Voice</p>
                            <p className="mt-2 text-lg font-semibold capitalize text-emerald-400">{ttsGender}</p>
                          </div>
                        </div>

                        <div className="mt-7 rounded-xl border border-slate-700 bg-slate-950 p-5">
                          <p className="mb-3 text-sm font-semibold text-slate-300">Audio Preview</p>
                          <audio controls preload="metadata" src={ttsAudioUrl} className="w-full">
                            Your browser does not support audio playback.
                          </audio>
                        </div>

                        <a
                          href={ttsAudioUrl}
                          download={`generated-speech-${ttsLanguage}-${ttsGender}.mp3`}
                          className="mt-5 inline-flex items-center justify-center rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500"
                        >
                          Download MP3 Audio
                        </a>
                      </div>
                    ) : ttsLoading ? (
                      <div className="flex min-h-[520px] flex-col items-center justify-center rounded-xl border border-dashed border-emerald-500/30 bg-slate-950/50 px-6 py-12 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
                          <Icon type="volume" size={32} />
                        </div>
                        <h3 className="mt-5 text-xl font-bold text-emerald-300">Generating Your Speech</h3>
                        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Please wait while Microsoft Edge Neural Voices converts your text into audio.</p>
                        <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-full bg-slate-700">
                          <div className="h-full w-1/2 animate-pulse rounded-full bg-emerald-500" />
                        </div>
                      </div>
                    ) : ttsError ? (
                      <div className="flex min-h-[520px] flex-col items-center justify-center rounded-xl border border-red-500/30 bg-red-500/5 px-6 py-12 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 text-red-400">
                          <Icon type="fileText" size={32} />
                        </div>
                        <h3 className="mt-5 text-xl font-bold text-red-400">Speech Generation Failed</h3>
                        <p className="mt-3 max-w-md text-sm leading-7 text-red-300">{ttsError}</p>
                      </div>
                    ) : (
                      <div className="flex min-h-[520px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-slate-950/50 px-6 py-12 text-center">
                        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400">
                          <Icon type="volume" size={32} />
                        </div>
                        <h3 className="mt-5 text-xl font-bold text-slate-200">Audio Workspace</h3>
                        <p className="mt-2 max-w-sm text-sm leading-6 text-slate-400">Your generated speech, audio player, selected language, and MP3 download will appear here after you generate speech.</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}


{/* HISTORY */}
{activeModule === "history" && (
  <div className="mx-auto w-full max-w-[1500px] min-w-0">
    <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
      <div>
        <h2 className="text-2xl font-bold md:text-3xl">
          My History
        </h2>
        <p className="mt-2 text-sm text-slate-400">
          View your previous speech conversions and translations.
        </p>
      </div>

      <button
        type="button"
        onClick={fetchHistory}
        disabled={historyLoading}
        className="rounded-lg border border-slate-700 px-5 py-2.5 text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
      >
        {historyLoading ? "Refreshing..." : "Refresh"}
      </button>
    </div>

    {/* HISTORY STATISTICS */}
    <div className="mb-7 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {[
        ["Total Activities", totalHistoryCount, "text-white"],
        ["Speech-to-Text", sttHistoryCount, "text-cyan-400"],
        ["Translations", translationHistoryCount, "text-purple-400"],
        ["Text-to-Speech", ttsHistoryCount, "text-emerald-400"],
      ].map(([label, count, color]) => (
        <div
          key={label}
          className="rounded-xl border border-slate-700 bg-slate-900 p-5"
        >
          <p className="text-sm text-slate-400">{label}</p>
          <p className={`mt-2 text-3xl font-bold ${color}`}>
            {count}
          </p>
        </div>
      ))}
    </div>

    {/* HISTORY TABLE */}
    <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-700 bg-slate-900">
      <div className="border-b border-slate-800 p-5 md:p-6">
        <div className="mb-5 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400">
            <Icon type="history" size={23} />
          </div>

          <div>
            <h3 className="text-lg font-bold">
              Conversion History
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Your previous activities are saved here.
            </p>
          </div>
        </div>

        {/* SEARCH AND FILTER */}
        <form
          onSubmit={handleHistorySearch}
          className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_220px_auto_auto]"
        >
          <input
            value={historySearch}
            onChange={(event) =>
              setHistorySearch(event.target.value)
            }
            placeholder="Search history..."
            className="min-w-0 rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-sm outline-none focus:border-cyan-500"
          />

          <select
            value={historyFilter}
            onChange={(event) =>
              setHistoryFilter(event.target.value)
            }
            className="min-w-0 rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-sm outline-none focus:border-cyan-500"
          >
            <option value="ALL">All Activities</option>
            <option value="STT">Speech-to-Text</option>
            <option value="TRANSLATION">Translation</option>
            <option value="TTS">Text-to-Speech</option>
          </select>

          <button
            type="submit"
            className="rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500"
          >
            Search
          </button>

          <button
            type="button"
            onClick={() => {
              setHistorySearch("");
              setHistorySearchApplied("");
              setHistoryFilter("ALL");
            }}
            className="rounded-lg border border-slate-700 px-5 py-3 text-sm font-semibold text-slate-300 hover:bg-slate-800"
          >
            Clear
          </button>
        </form>
      </div>

      {historyLoading && (
        <div className="p-8 text-center text-sm text-blue-300">
          Loading your history...
        </div>
      )}

      {historyError && (
        <div className="m-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
          {historyError}
        </div>
      )}

      {!historyLoading && !historyError && (
        <div className="w-full max-w-full overflow-x-auto overscroll-x-contain">
          <table className="w-full min-w-[1100px] table-fixed text-left">
            <thead className="border-b border-slate-700 bg-slate-800/70">
              <tr className="text-sm font-semibold text-slate-300">
                <th className="w-[8%] px-4 py-4">ID</th>
                <th className="w-[13%] px-4 py-4">Module</th>
                <th className="w-[23%] px-4 py-4">Input</th>
                <th className="w-[23%] px-4 py-4">Output</th>
                <th className="w-[19%] px-4 py-4">Date</th>
                <th className="w-[14%] px-4 py-4 text-center">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-5 py-14 text-center">
                    <div className="text-4xl">No history records</div>
                    <p className="mt-3 font-semibold">
                      No History Found
                    </p>
                    <p className="mt-2 text-sm text-slate-400">
                      No records match your search or selected filter.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredHistory.map((item) => {
                  const activity = item.activity_type;

                  const inputValue =
                    activity === "STT"
                      ? item.audio_filename || item.input_text
                      : item.input_text;

                  const outputValue =
                    activity === "TTS"
                      ? "Generated Audio"
                      : item.output_text || "No output available";

                  const moduleStyle =
                    activity === "STT"
                      ? "border-cyan-500/30 bg-cyan-500/10 text-cyan-400"
                      : activity === "TRANSLATION"
                        ? "border-purple-500/30 bg-purple-500/10 text-purple-400"
                        : "border-emerald-500/30 bg-emerald-500/10 text-emerald-400";

                  return (
                    <tr
                      key={item.id}
                      className="transition hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-5 text-sm font-semibold">
                        {item.id}
                      </td>

                      <td className="px-4 py-5">
                        <span
                          className={`inline-block rounded-md border px-3 py-1.5 text-xs font-bold ${moduleStyle}`}
                        >
                          {activity}
                        </span>
                      </td>

                      <td className="px-4 py-5">
                        <p
                          title={inputValue || ""}
                          className="max-w-full truncate text-sm text-slate-300"
                        >
                          {inputValue || "No input available"}
                        </p>
                      </td>

                      <td className="px-4 py-5">
                        <p
                          title={outputValue || ""}
                          className="max-w-full truncate text-sm text-slate-300"
                        >
                          {outputValue}
                        </p>
                      </td>

                      <td className="px-4 py-5 text-sm text-slate-400">
                        {formatHistoryDate(item.created_at)}
                      </td>

                      {/* ACTIONS */}
                      <td className="px-4 py-5">
                        <div className="flex items-center justify-center gap-2">

                          {/* DOWNLOAD - TTS ONLY */}
                          {activity === "TTS" && (
                            <button
                              type="button"
                              title="Download Audio"
                              onClick={() =>
                                downloadHistoryAudio(item)
                              }
                              disabled={
                                downloadingHistoryId === item.id
                              }
                              className="rounded-lg p-2 text-emerald-400 transition hover:bg-emerald-500/10 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {downloadingHistoryId === item.id ? (
                                <span className="text-xs">...</span>
                              ) : (
                                <svg
                                  width="19"
                                  height="19"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                  <path d="m7 10 5 5 5-5" />
                                  <path d="M12 15V3" />
                                </svg>
                              )}
                            </button>
                          )}

                          {/* VIEW DETAILS */}
                          <button
                            type="button"
                            title="View details"
                            onClick={() =>
                              setSelectedHistoryItem(item)
                            }
                            className="rounded-lg p-2 text-cyan-400 hover:bg-cyan-500/10"
                          >
                            <svg
                              width="19"
                              height="19"
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                            >
                              <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                              <circle cx="12" cy="12" r="3" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {!historyLoading && !historyError && (
        <div className="border-t border-slate-800 px-5 py-4 text-xs text-slate-400">
          Showing {filteredHistory.length} of{" "}
          {totalHistoryCount} activities
        </div>
      )}
    </div>

    <p className="mt-5 text-xs text-slate-500">
      Your history is retrieved securely from your authenticated account.
    </p>

    {/* HISTORY DETAILS MODAL */}
    {selectedHistoryItem && (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
        onClick={() => setSelectedHistoryItem(null)}
      >
        <div
          className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl"
          onClick={(event) => event.stopPropagation()}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="text-xl font-bold">
                History Details
              </h3>
              <p className="mt-1 text-xs text-slate-400">
                Record #{selectedHistoryItem.id}
              </p>
            </div>

            <button
              type="button"
              onClick={() => setSelectedHistoryItem(null)}
              className="rounded-lg px-3 py-2 text-xl text-slate-400 hover:bg-slate-800"
            >
              Success
            </button>
          </div>

          <div className="mt-6 space-y-5">
            {[
              [
                "Module",
                selectedHistoryItem.activity_type,
              ],
              [
                "Input Text",
                selectedHistoryItem.input_text ||
                  "No input text available.",
              ],
              [
                "Output Text",
                selectedHistoryItem.output_text ||
                  "No output text available.",
              ],
              [
                "Source Language",
                selectedHistoryItem.source_language?.toUpperCase() ||
                  "—",
              ],
              [
                "Target Language",
                selectedHistoryItem.target_language?.toUpperCase() ||
                  "—",
              ],
              [
                "Audio Filename",
                selectedHistoryItem.audio_filename || "—",
              ],
              [
                "Created At",
                formatHistoryDate(selectedHistoryItem.created_at),
              ],
            ].map(([label, value]) => (
              <div key={label}>
                <p className="mb-2 text-xs font-semibold uppercase text-slate-400">
                  {label}
                </p>

                <div className="whitespace-pre-wrap break-words rounded-lg border border-slate-700 bg-slate-950 p-4 text-sm leading-7 text-slate-300">
                  {value}
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setSelectedHistoryItem(null)}
            className="mt-7 w-full rounded-lg bg-blue-600 px-5 py-3 text-sm font-semibold hover:bg-blue-500"
          >
            Close
          </button>
        </div>
      </div>
    )}
  </div>
)}


            {/* PROFILE */}
            {activeModule === "profile" && (
              <div className="mx-auto w-full max-w-4xl">
                <div className="mb-8">
                  <h2 className="text-2xl font-bold md:text-3xl">
                    My Profile
                  </h2>
                  <p className="mt-2 text-slate-400">
                    View and update your registered account information.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-700 bg-slate-900 p-6 md:p-8">
                  <div className="flex flex-wrap items-center gap-5 border-b border-slate-800 pb-7">
                    <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-cyan-500/15 text-3xl font-bold text-cyan-300">
                      {(
                        profileForm.full_name || session.username
                      )
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-xl font-bold">
                        {profileForm.full_name || session.username}
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">
                        Application User
                      </p>
                      <span className="mt-3 inline-flex rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-400">
                        Active Account
                      </span>
                    </div>
                  </div>

                  {profileLoading && (
                    <p className="mt-5 text-sm text-blue-300">
                      Loading profile...
                    </p>
                  )}

                  {profileError && (
                    <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                      {profileError}
                    </div>
                  )}

                  {profileMessage && (
                    <div className="mt-5 rounded-lg bg-emerald-500/10 p-4 text-sm text-emerald-400">
                      {profileMessage}
                    </div>
                  )}

                  <form onSubmit={handleSaveProfile}>
                    <div className="mt-7 grid gap-5 sm:grid-cols-2">
                      <div>
                        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Username
                        </label>
                        <input
                          required
                          value={profileForm.username}
                          onChange={(event) =>
                            setProfileForm({
                              ...profileForm,
                              username: event.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                          User ID
                        </label>
                        <input
                          readOnly
                          value={userProfile?.id ?? session.id ?? ""}
                          className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-slate-400 outline-none"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Full Name
                        </label>
                        <input
                          value={profileForm.full_name}
                          onChange={(event) =>
                            setProfileForm({
                              ...profileForm,
                              full_name: event.target.value,
                            })
                          }
                          placeholder="Enter your full name"
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-500"
                        />
                      </div>

                      <div>
                        <label className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Email Address
                        </label>
                        <input
                          type="email"
                          value={profileForm.email}
                          onChange={(event) =>
                            setProfileForm({
                              ...profileForm,
                              email: event.target.value,
                            })
                          }
                          placeholder="Enter your email"
                          className="w-full rounded-lg border border-slate-700 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-500"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={profileSaving || profileLoading}
                      className="mt-7 w-full rounded-lg bg-cyan-600 px-5 py-3 font-bold text-white transition hover:bg-cyan-500 disabled:opacity-50"
                    >
                      {profileSaving
                        ? "Saving Profile..."
                        : "Save Profile Changes"}
                    </button>
                  </form>
                </div>
              </div>
            )}

            {/* SETTINGS */}
            {activeModule === "settings" && (
              <div className="mx-auto w-full max-w-6xl">
                <div className="mb-5">
                  <h2 className="text-2xl font-bold md:text-3xl">
                    Settings
                  </h2>
                  <p className="mt-2 text-slate-400">
                    Configure and save your speech application preferences.
                  </p>
                </div>

                {settingsLoading && (
                  <div className="mb-5 rounded-lg bg-blue-500/10 p-4 text-sm text-blue-300">
                    Loading your saved preferences...
                  </div>
                )}

                {settingsError && (
                  <div className="mb-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                    {settingsError}
                  </div>
                )}

                {settingsMessage && (
                  <div className="mb-5 rounded-lg bg-emerald-500/10 p-4 text-sm text-emerald-400">
                    {settingsMessage}
                  </div>
                )}

                <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-3">
                  <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-500/10 text-blue-400">
                        <Icon type="mic" size={23} />
                      </div>
                      <div>
                        <h3 className="font-bold">
                          Speech-to-Text Preferences
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                          Set your preferred translation output language.
                        </p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Default Translation Language
                      </label>
                      <select
                        value={targetLanguage}
                        onChange={(event) => {
                          setTargetLanguage(event.target.value);
                          setSettingsMessage("");
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-blue-500"
                      >
                        {languageOptions}
                      </select>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-500/10 text-emerald-400">
                        <Icon type="volume" size={23} />
                      </div>
                      <div>
                        <h3 className="font-bold">
                          Text-to-Speech Preferences
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                          Choose your preferred speech generation language.
                        </p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Default Speech Language
                      </label>
                      <select
                        value={ttsLanguage}
                        onChange={(event) => {
                          setTtsLanguage(event.target.value);
                          setSettingsMessage("");
                          setTtsAudioUrl(null);
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-emerald-500"
                      >
                        <option value="en">English</option>
                        <option value="te">Telugu</option>
                        <option value="hi">Hindi</option>
                        <option value="kn">Kannada</option>
                        <option value="ta">Tamil</option>
                      </select>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-700 bg-slate-900 p-5">
                    <div className="flex items-center gap-3">
                      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-purple-500/10 text-purple-400">
                        <Icon type="settings" size={23} />
                      </div>
                      <div>
                        <h3 className="font-bold">
                          Appearance Preference
                        </h3>
                        <p className="mt-1 text-sm text-slate-400">
                          Save your preferred theme setting.
                        </p>
                      </div>
                    </div>

                    <div className="mt-4">
                      <label className="mb-2 block text-sm font-medium text-slate-300">
                        Theme Preference
                      </label>
                      <select
                        value={theme}
                        onChange={(event) => {
                          setTheme(event.target.value);
                          setSettingsMessage("");
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none focus:border-purple-500"
                      >
                        <option value="light">Light</option>
                        <option value="dark">Dark</option>
                      </select>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    disabled={settingsSaving || settingsLoading}
                    className="w-full rounded-lg bg-cyan-600 px-5 py-3 font-bold text-white transition hover:bg-cyan-500 disabled:opacity-50 lg:col-span-3"
                  >
                    {settingsSaving
                      ? "Saving Preferences..."
                      : "Save Settings"}
                  </button>
                </div>
              </div>
            )}

            {/* ACCOUNT */}
            {activeModule === "account" && (
              <div className="mx-auto w-full max-w-4xl">
                <div className="mb-8">
                  <h2 className="text-2xl font-bold md:text-3xl">
                    My Account
                  </h2>
                  <p className="mt-2 text-slate-400">
                    Account overview and registration information.
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-700 bg-slate-900 p-6 md:p-8">
                  <div className="flex items-center gap-4 border-b border-slate-800 pb-6">
                    <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/15 text-2xl font-bold text-cyan-300">
                      {(
                        accountData?.username || session.username
                      )
                        .charAt(0)
                        .toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-lg font-bold">
                        {accountData?.full_name ||
                          accountData?.username ||
                          session.username}
                      </h3>
                      <p className="mt-1 text-sm text-slate-400">
                        AI Speech System Account
                      </p>
                    </div>
                  </div>

                  {accountLoading && (
                    <p className="mt-5 text-sm text-blue-300">
                      Loading account details...
                    </p>
                  )}

                  {accountError && (
                    <div className="mt-5 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-400">
                      {accountError}
                    </div>
                  )}

                  <div className="mt-6 space-y-4">
                    {[
                      ["Account Status", "Authenticated"],
                      [
                        "Username",
                        accountData?.username || session.username,
                      ],
                      [
                        "User ID",
                        accountData?.id ?? session.id ?? "—",
                      ],
                      [
                        "Full Name",
                        accountData?.full_name || "Not provided",
                      ],
                      [
                        "Email",
                        accountData?.email || "Not provided",
                      ],
                      [
                        "Account Created",
                        formatHistoryDate(accountData?.created_at),
                      ],
                      [
                        "Last Updated",
                        formatHistoryDate(accountData?.updated_at),
                      ],
                    ].map(([label, value]) => (
                      <div
                        key={label}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/70 p-4"
                      >
                        <span className="text-sm text-slate-400">
                          {label}
                        </span>
                        <span
                          className={`break-all text-sm font-semibold ${
                            label === "Account Status"
                              ? "text-emerald-400"
                              : "text-white"
                          }`}
                        >
                          {value}
                        </span>
                      </div>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="mt-7 flex w-full items-center justify-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-5 py-3 font-semibold text-rose-400 transition hover:bg-rose-500/20"
                  >
                    <Icon type="logout" size={19} />
                    Sign Out
                  </button>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>
    );
  }

  // LOGIN AND REGISTRATION SCREEN
  return (
    <div className="flex min-h-screen w-full items-center justify-center overflow-x-hidden bg-slate-950 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-8 shadow-2xl">
        {/* HEADER */}
        <div className="mb-7 text-center">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-cyan-500/40 bg-cyan-500/10 text-cyan-400">
            <Icon type="mic" size={36} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            AI Speech System
          </h1>
          <p className="mt-2 text-xs font-semibold uppercase tracking-widest text-cyan-400">
            Intelligent Workspace
          </p>
          <p className="mt-2 text-sm text-slate-400">
            AI-Based Multilingual Speech Application
          </p>
        </div>

        {/* LOGIN / REGISTER TABS */}
        <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-700 bg-slate-800 p-1">
          <button
            type="button"
            onClick={() => {
              setAuthMode("login");
              setErrorMessage("");
              setRegisterError("");
            }}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              authMode === "login"
                ? "bg-cyan-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setAuthMode("register");
              setErrorMessage("");
              setRegisterError("");
              setRegisterMessage("");
            }}
            className={`rounded-lg px-4 py-2.5 text-sm font-bold transition ${
              authMode === "register"
                ? "bg-cyan-600 text-white"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Create Account
          </button>
        </div>

        {/* LOGIN FORM */}
        {authMode === "login" && (
          <form onSubmit={handleSubmit} className="space-y-5">
            <h2 className="text-lg font-bold text-white">Welcome Back</h2>

            {registerMessage && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-400">
                {registerMessage}
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Username
              </label>
              <input
                type="text"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="Enter your username"
                autoComplete="username"
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Enter your password"
                  autoComplete="current-password"
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 pr-16 text-white outline-none transition placeholder:text-slate-500 focus:border-cyan-500 focus:ring-2 focus:ring-cyan-500/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-medium text-cyan-400 hover:text-cyan-300"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-lg bg-cyan-600 px-4 py-3 font-bold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Authenticating..." : "Sign In"}
            </button>
          </form>
        )}

        {/* REGISTRATION FORM */}
        {authMode === "register" && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <h2 className="text-lg font-bold text-white">
                Create Your Account
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Register to access your personal speech workspace.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Full Name
              </label>
              <input
                type="text"
                value={registerForm.full_name}
                onChange={(event) =>
                  setRegisterForm((previous) => ({
                    ...previous,
                    full_name: event.target.value,
                  }))
                }
                placeholder="Enter your full name"
                autoComplete="name"
                maxLength={150}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Username
              </label>
              <input
                type="text"
                value={registerForm.username}
                onChange={(event) =>
                  setRegisterForm((previous) => ({
                    ...previous,
                    username: event.target.value,
                  }))
                }
                placeholder="Choose a username"
                autoComplete="username"
                minLength={3}
                maxLength={100}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Email Address
              </label>
              <input
                type="email"
                value={registerForm.email}
                onChange={(event) =>
                  setRegisterForm((previous) => ({
                    ...previous,
                    email: event.target.value,
                  }))
                }
                placeholder="Enter your email"
                autoComplete="email"
                maxLength={255}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Password
              </label>
              <input
                type="password"
                value={registerForm.password}
                onChange={(event) =>
                  setRegisterForm((previous) => ({
                    ...previous,
                    password: event.target.value,
                  }))
                }
                placeholder="Create a password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
              />
              <p className="mt-1 text-xs text-slate-500">
                Minimum 8 characters.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-slate-300">
                Confirm Password
              </label>
              <input
                type="password"
                value={registerForm.confirm_password}
                onChange={(event) =>
                  setRegisterForm((previous) => ({
                    ...previous,
                    confirm_password: event.target.value,
                  }))
                }
                placeholder="Confirm your password"
                autoComplete="new-password"
                minLength={8}
                maxLength={128}
                required
                className="w-full rounded-lg border border-slate-700 bg-slate-800 px-4 py-3 text-white outline-none placeholder:text-slate-500 focus:border-cyan-500"
              />
            </div>

            {registerError && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-400">
                {registerError}
              </div>
            )}

            <button
              type="submit"
              disabled={registerLoading}
              className="w-full rounded-lg bg-cyan-600 px-4 py-3 font-bold text-white transition hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {registerLoading ? "Creating Account..." : "Create Account"}
            </button>
          </form>
        )}

        {/* FOOTER */}
        <div className="mt-8 border-t border-slate-800 pt-5 text-center">
          <p className="text-xs text-slate-500">
            AI Speech Intelligence System
          </p>
          <p className="mt-1 text-xs text-slate-600">
            Multilingual Speech-to-Text &amp; Text-to-Speech
          </p>
        </div>
      </div>
    </div>
  );
}

export default App;
