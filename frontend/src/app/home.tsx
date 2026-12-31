"use client";

import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Bot,
  Eye,
  FileText,
  LockKeyhole,
  LogOut,
  LayoutDashboard,
  Library,
  Search,
  Settings,
  Menu,
  MessageCircle,
  Paperclip,
  Send,
  Sparkles,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
};

type UploadedPdf = {
  id: string;
  backendId?: string;
  file: File;
  url: string;
  uploadedAt: string;
};

const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000";

const getLibraryDatabaseName = () => {
  try {
    const savedSession = window.localStorage.getItem(sessionStoreName);
    if (savedSession) {
      const parsed = JSON.parse(savedSession) as { user?: AuthUser };
      if (parsed.user?.id) return `pdf-intelligence-library-${parsed.user.id}`;
    }
  } catch {
    return "pdf-intelligence-library-guest";
  }
  return "pdf-intelligence-library-guest";
};
const getSessionToken = () => {
  try {
    const savedSession = window.localStorage.getItem(sessionStoreName);
    return savedSession
      ? (JSON.parse(savedSession) as { token?: string }).token ?? ""
      : "";
  } catch {
    return "";
  }
};
const authHeaders = (): Record<string, string> => {
  const token = getSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};
const pdfStoreName = "documents";
const chatStoreName = "chats";
const sessionStoreName = "pdf-intelligence-session";

type AuthUser = {
  id: string;
  name: string;
  email: string;
  role: "Administrator" | "User";
};

const openLibraryDatabase = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(getLibraryDatabaseName(), 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(pdfStoreName)) {
        database.createObjectStore(pdfStoreName, { keyPath: "id" });
      }
      if (!database.objectStoreNames.contains(chatStoreName)) {
        database.createObjectStore(chatStoreName, { keyPath: "pdfId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const loadLibrary = async () => {
  const database = await openLibraryDatabase();
  return new Promise<UploadedPdf[]>((resolve, reject) => {
    const transaction = database.transaction(pdfStoreName, "readonly");
    const request = transaction.objectStore(pdfStoreName).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
};

const loadChats = async () => {
  const database = await openLibraryDatabase();
  return new Promise<Record<string, ChatMessage[]>>((resolve, reject) => {
    const transaction = database.transaction(chatStoreName, "readonly");
    const request = transaction.objectStore(chatStoreName).getAll();
    request.onsuccess = () => {
      const chats: Record<string, ChatMessage[]> = {};
      for (const item of request.result) chats[item.pdfId] = item.messages;
      resolve(chats);
    };
    request.onerror = () => reject(request.error);
  });
};

const savePdf = async (pdf: UploadedPdf) => {
  const database = await openLibraryDatabase();
  const transaction = database.transaction(pdfStoreName, "readwrite");
  transaction.objectStore(pdfStoreName).put(pdf);
};

const deletePdf = async (id: string) => {
  const database = await openLibraryDatabase();
  const transaction = database.transaction(
    [pdfStoreName, chatStoreName],
    "readwrite"
  );
  transaction.objectStore(pdfStoreName).delete(id);
  transaction.objectStore(chatStoreName).delete(id);
};

const saveChat = async (pdfId: string, messages: ChatMessage[]) => {
  const database = await openLibraryDatabase();
  const transaction = database.transaction(chatStoreName, "readwrite");
  transaction.objectStore(chatStoreName).put({ pdfId, messages });
};

function InlineText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return <strong key={index}>{part.slice(2, -2)}</strong>;
        }
        return <span key={index}>{part}</span>;
      })}
    </>
  );
}

function RichText({ text }: { text: string }) {
  const lines = text.replace(/\r/g, "").split("\n");
  const elements: ReactNode[] = [];

  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (!trimmed) {
      return;
    }

    const heading = trimmed.match(/^#{1,3}\s+(.+)$/);
    if (heading) {
      elements.push(
        <h3 key={`heading-${index}`} className="mt-3 mb-1 font-bold text-slate-900 first:mt-0">
          <InlineText text={heading[1]} />
        </h3>
      );
      return;
    }

    const bullet = trimmed.match(/^[-*]\s+(.+)$/);
    if (bullet) {
      elements.push(
        <div key={`bullet-${index}`} className="flex gap-2">
          <span className="mt-[0.55em] size-1.5 shrink-0 rounded-full bg-indigo-500" />
          <span>
            <InlineText text={bullet[1]} />
          </span>
        </div>
      );
      return;
    }

    const numbered = trimmed.match(/^(\d+)[.)]\s+(.+)$/);
    if (numbered) {
      elements.push(
        <div key={`number-${index}`} className="flex gap-2">
          <span className="font-semibold text-indigo-700">{numbered[1]}.</span>
          <span>
            <InlineText text={numbered[2]} />
          </span>
        </div>
      );
      return;
    }

    elements.push(
      <p key={`paragraph-${index}`} className="mb-2 last:mb-0">
        <InlineText text={trimmed} />
      </p>
    );
  });

  return <div className="space-y-1">{elements}</div>;
}

export default function Home() {
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [registerName, setRegisterName] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [isAuthLoading, setIsAuthLoading] = useState(false);
  const [loginError, setLoginError] = useState("");
  const [currentUser, setCurrentUser] = useState<AuthUser | null>(null);
  const [isSessionLoaded, setIsSessionLoaded] = useState(false);
  const [uploadedPdfs, setUploadedPdfs] = useState<UploadedPdf[]>([]);
  const [selectedPdfId, setSelectedPdfId] = useState("");
  const [pdfMessages, setPdfMessages] = useState<Record<string, ChatMessage[]>>({});
  const [pdfQuestion, setPdfQuestion] = useState("");
  const [generalMessages, setGeneralMessages] = useState<ChatMessage[]>([]);
  const [generalQuestion, setGeneralQuestion] = useState("");
  const [isGeneralLoading, setIsGeneralLoading] = useState(false);
  const [generalError, setGeneralError] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isLibraryLoaded, setIsLibraryLoaded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const pdfsRef = useRef<UploadedPdf[]>([]);

  const selectedPdf =
    uploadedPdfs.find((pdf) => pdf.id === selectedPdfId) ?? uploadedPdfs[0] ?? null;

  useEffect(() => {
    pdfsRef.current = uploadedPdfs;
  }, [uploadedPdfs]);

  useEffect(() => {
    try {
      const savedSession = window.localStorage.getItem(sessionStoreName);
      if (savedSession) {
        const parsed = JSON.parse(savedSession) as { token: string; user: AuthUser };
        fetch(`${apiUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${parsed.token}` },
        }).then(async (response) => {
          if (!response.ok) {
            window.localStorage.removeItem(sessionStoreName);
            setCurrentUser(null);
            return;
          }
          setCurrentUser(await response.json());
        }).catch(() => {
          window.localStorage.removeItem(sessionStoreName);
          setCurrentUser(null);
        });
      }
    } catch {
      window.localStorage.removeItem(sessionStoreName);
    } finally {
      setIsSessionLoaded(true);
    }
  }, []);

  useEffect(() => {
    const restoreLibrary = async () => {
      try {
        const [storedPdfs, storedChats] = await Promise.all([
          loadLibrary(),
          loadChats(),
        ]);
        const restoredPdfs = storedPdfs
          .map((pdf) => ({
            ...pdf,
            url: URL.createObjectURL(pdf.file),
          }))
          .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
        setUploadedPdfs(restoredPdfs);
        setPdfMessages(storedChats);
        setSelectedPdfId(restoredPdfs[0]?.id ?? "");
      } catch {
        setGeneralError("Your saved library could not be loaded.");
      } finally {
        setIsLibraryLoaded(true);
      }
    };
    void restoreLibrary();
  }, []);

  useEffect(() => {
    return () => {
      pdfsRef.current.forEach((pdf) => URL.revokeObjectURL(pdf.url));
    };
  }, []);

  const selectFile = async (file?: File) => {
    if (!file) return;
    if (file.type !== "application/pdf") {
      alert("Please choose a PDF file.");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      alert("Please choose a PDF smaller than 25 MB.");
      return;
    }

    const pdf: UploadedPdf = {
      id: `${file.name}-${file.lastModified}-${crypto.randomUUID()}`,
      file,
      url: URL.createObjectURL(file),
      uploadedAt: new Intl.DateTimeFormat("en", {
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date()),
    };

    setUploadedPdfs((current) => [pdf, ...current]);
    setSelectedPdfId(pdf.id);
    void savePdf(pdf);

    try {
      const form = new FormData();
      form.append("file", file);
      const response = await fetch(`${apiUrl}/api/documents`, {
        method: "POST",
        headers: authHeaders(),
        body: form,
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail ?? "The PDF could not be uploaded.");
      }

      setUploadedPdfs((current) =>
        current.map((item) => {
          if (item.id !== pdf.id) return item;
          const updated = { ...item, backendId: data.id };
          void savePdf(updated);
          return updated;
        })
      );
    } catch (error) {
      setGeneralError(
        error instanceof Error ? error.message : "The PDF could not be uploaded."
      );
    }
  };

  const removePdf = (id: string) => {
    const pdf = uploadedPdfs.find((item) => item.id === id);
    if (pdf) URL.revokeObjectURL(pdf.url);

    const remaining = uploadedPdfs.filter((item) => item.id !== id);
    setUploadedPdfs(remaining);
    if (selectedPdfId === id) setSelectedPdfId(remaining[0]?.id ?? "");
    setPdfMessages((current) => {
      const updated = { ...current };
      delete updated[id];
      return updated;
    });
    void deletePdf(id);
    if (pdf?.backendId) {
      void fetch(`${apiUrl}/api/documents/${pdf.backendId}`, {
        method: "DELETE",
        headers: authHeaders(),
      }).catch(() => undefined);
    }
  };

  const submitPdfQuestion = async () => {
    const text = pdfQuestion.trim();
    if (!text || !selectedPdf) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text,
    };
    setPdfMessages((current) => {
      const messages = [...(current[selectedPdf.id] ?? []), userMessage];
      void saveChat(selectedPdf.id, messages);
      return { ...current, [selectedPdf.id]: messages };
    });
    setPdfQuestion("");

    if (!selectedPdf.backendId) {
      setPdfMessages((current) => ({
        ...current,
        [selectedPdf.id]: [
          ...(current[selectedPdf.id] ?? []),
          {
            id: crypto.randomUUID(),
            role: "assistant",
            text: "The PDF is still being processed. Please wait a moment and try again.",
          },
        ],
      }));
      return;
    }

    try {
      const response = await fetch(
        `${apiUrl}/api/documents/${selectedPdf.backendId}/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            ...authHeaders(),
          },
          body: JSON.stringify({ question: text }),
        }
      );
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.detail ?? "The document chat request failed.");
      }

      setPdfMessages((current) => {
        const messages = [
          ...(current[selectedPdf.id] ?? []),
          {
            id: crypto.randomUUID(),
            role: "assistant" as const,
            text: data.answer,
          },
        ];
        void saveChat(selectedPdf.id, messages);
        return { ...current, [selectedPdf.id]: messages };
      });
    } catch (error) {
      setPdfMessages((current) => {
        const messages = [
          ...(current[selectedPdf.id] ?? []),
          {
            id: crypto.randomUUID(),
            role: "assistant" as const,
            text:
              error instanceof Error
                ? error.message
                : "The document chat request failed.",
          },
        ];
        void saveChat(selectedPdf.id, messages);
        return { ...current, [selectedPdf.id]: messages };
      });
    }
  };

  const submitGeneralQuestion = async () => {
    const text = generalQuestion.trim();
    if (!text || isGeneralLoading) return;

    const userMessage: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      text,
    };
    const messages = [...generalMessages, userMessage];
    setGeneralMessages(messages);
    setGeneralQuestion("");
    setGeneralError("");
    setIsGeneralLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: messages.map(({ role, text: messageText }) => ({
            role,
            content: messageText,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error ?? "The chat request failed.");

      setGeneralMessages((current) => [
        ...current,
        { id: crypto.randomUUID(), role: "assistant", text: data.answer },
      ]);
    } catch (error) {
      setGeneralError(
        error instanceof Error ? error.message : "The chat request failed."
      );
    } finally {
      setIsGeneralLoading(false);
    }
  };

  const formatSize = (bytes: number) =>
    bytes < 1024 * 1024
      ? `${Math.max(1, Math.round(bytes / 1024))} KB`
      : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;

  const submitAuth = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoginError("");
    setIsAuthLoading(true);
    try {
      const endpoint = authMode === "register" ? "/api/auth/register" : "/api/auth/login";
      const body =
        authMode === "register"
          ? { name: registerName, email: loginEmail, password: loginPassword }
          : { email: loginEmail, password: loginPassword };
      const response = await fetch(`${apiUrl}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail ?? "Authentication failed.");
      window.localStorage.setItem(
        sessionStoreName,
        JSON.stringify({ token: data.token, expiresAt: data.expires_at, user: data.user })
      );
      setCurrentUser(data.user);
    } catch (error) {
      setLoginError(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setIsAuthLoading(false);
    }
  };

  const logout = async () => {
    try {
      const savedSession = window.localStorage.getItem(sessionStoreName);
      if (savedSession) {
        const parsed = JSON.parse(savedSession) as { token: string };
        await fetch(`${apiUrl}/api/auth/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${parsed.token}` },
        });
      }
    } finally {
      window.localStorage.removeItem(sessionStoreName);
      setCurrentUser(null);
      setLoginEmail("");
      setLoginPassword("");
      setRegisterName("");
      setLoginError("");
    }
  };

  const currentPdfMessages = selectedPdf
    ? pdfMessages[selectedPdf.id] ?? []
    : [];

  if (!isSessionLoaded) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#f4f7ff]">
        <span className="size-8 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
      </main>
    );
  }

  if (!currentUser) {
    return (
      <main className="relative grid min-h-screen place-items-center overflow-hidden bg-[#edf2ff] px-5 py-10 text-slate-950">
        <div className="absolute left-[-10%] top-[-20%] size-[420px] rounded-full bg-indigo-300/35 blur-3xl" />
        <div className="absolute bottom-[-20%] right-[-10%] size-[420px] rounded-full bg-violet-300/30 blur-3xl" />

        <div className="relative grid w-full max-w-5xl overflow-hidden rounded-[32px] border border-white/80 bg-white shadow-2xl shadow-indigo-950/15 lg:grid-cols-[1.05fr_0.95fr]">
          <section className="hidden min-h-[620px] flex-col justify-between bg-gradient-to-br from-indigo-700 via-indigo-600 to-violet-600 p-12 text-white lg:flex">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-2xl bg-white/15 ring-1 ring-white/20">
                <Sparkles className="size-5" />
              </span>
              <span className="font-bold">PDF Intelligence</span>
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.24em] text-indigo-200">Welcome back</p>
              <h1 className="mt-5 max-w-md text-5xl font-bold leading-[1.08] tracking-tight">
                Your documents, understood.
              </h1>
              <p className="mt-5 max-w-md text-sm leading-7 text-indigo-100">
                Upload PDFs, search your library, and ask clear questions with your local AI assistant.
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-indigo-100">
              <LockKeyhole className="size-4" />
              Accounts and sessions are saved in the SQLite database
            </div>
          </section>

          <section className="flex min-h-[620px] flex-col justify-center px-6 py-10 sm:px-12">
            <div className="mx-auto w-full max-w-sm">
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 lg:hidden">
                <Sparkles className="size-5" />
              </span>
              <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-indigo-500">
                {authMode === "login" ? "Secure sign in" : "Create account"}
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                {authMode === "login" ? "Welcome back" : "Join the workspace"}
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                {authMode === "login"
                  ? "Sign in to open your PDF workspace."
                  : "Register to create your secure PDF workspace."}
              </p>

              <form onSubmit={submitAuth} className="mt-8 space-y-5">
                {authMode === "register" && (
                  <label className="block">
                    <span className="mb-2 block text-sm font-semibold text-slate-700">Full name</span>
                    <input
                      type="text"
                      value={registerName}
                      onChange={(event) => setRegisterName(event.target.value)}
                      placeholder="Alex Morgan"
                      autoComplete="name"
                      required
                      minLength={2}
                      className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                    />
                  </label>
                )}
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Email address</span>
                  <input
                    type="email"
                    value={loginEmail}
                    onChange={(event) => setLoginEmail(event.target.value)}
                    placeholder="you@pdf.ai"
                    autoComplete="email"
                    required
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                  />
                </label>
                <label className="block">
                  <span className="mb-2 block text-sm font-semibold text-slate-700">Password</span>
                  <input
                    type="password"
                    value={loginPassword}
                    onChange={(event) => setLoginPassword(event.target.value)}
                    placeholder="Enter your password"
                    autoComplete="current-password"
                    required
                    minLength={authMode === "register" ? 8 : 1}
                    className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none transition placeholder:text-slate-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-100"
                  />
                </label>

                {loginError && (
                  <p role="alert" className="rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
                    {loginError}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={isAuthLoading}
                  className="h-12 w-full rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700"
                >
                  {isAuthLoading
                    ? "Please wait..."
                    : authMode === "login"
                      ? "Sign in"
                      : "Create account"}
                  <ArrowRight className="size-4" />
                </Button>
              </form>
              <p className="mt-6 text-center text-sm text-slate-500">
                {authMode === "login" ? "New to PDF Intelligence?" : "Already have an account?"}{" "}
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode(authMode === "login" ? "register" : "login");
                    setLoginError("");
                  }}
                  className="font-bold text-indigo-600 hover:text-indigo-700"
                >
                  {authMode === "login" ? "Create an account" : "Sign in"}
                </button>
              </p>
              {authMode === "login" && (
                <div className="mt-5 grid grid-cols-2 gap-2">
                  {[
                    ["Admin", "admin@pdf.ai", "admin123"],
                    ["Demo user", "user@pdf.ai", "user123"],
                  ].map(([label, email, password]) => (
                    <button
                      key={email}
                      type="button"
                      onClick={() => {
                        setLoginEmail(email);
                        setLoginPassword(password);
                        setLoginError("");
                      }}
                      className="rounded-xl border border-indigo-100 bg-indigo-50/60 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:border-indigo-200 hover:bg-indigo-50"
                    >
                      Use {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-[#f4f7ff] text-slate-950 lg:flex">
      <aside className="hidden h-screen w-64 shrink-0 flex-col border-r border-indigo-100 bg-white px-5 py-6 lg:flex lg:sticky lg:top-0">
        <a href="#" className="flex items-center gap-3 px-2">
          <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white shadow-lg shadow-indigo-200">
            <Sparkles className="size-5" />
          </span>
          <span>
            <span className="block text-sm font-bold">PDF Intelligence</span>
            <span className="block text-[9px] font-bold uppercase tracking-[0.18em] text-indigo-500">AI workspace</span>
          </span>
        </a>

        <nav className="mt-10 space-y-2">
          {[
            { label: "Overview", icon: LayoutDashboard, href: "#", active: true },
            { label: "Workspace", icon: FileText, href: "#workspace" },
            { label: "Library", icon: Library, href: "#library" },
            { label: "General chat", icon: MessageCircle, href: "#general-chat" },
          ].map((item) => (
            <a
              key={item.label}
              href={item.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-semibold transition ${
                item.active
                  ? "bg-indigo-600 text-white shadow-lg shadow-indigo-200"
                  : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
              }`}
            >
              <item.icon className="size-4" />
              {item.label}
            </a>
          ))}
        </nav>

        <div className="mt-auto rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4">
          <div className="flex items-center gap-3">
            <span className="grid size-9 place-items-center rounded-xl bg-white text-sm font-bold text-indigo-600 shadow-sm">
              {currentUser.name.charAt(0).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-bold">{currentUser.name}</p>
              <p className="text-[10px] text-slate-500">{currentUser.role}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-100 bg-white py-2 text-xs font-bold text-slate-600 transition hover:border-red-200 hover:text-red-600"
          >
            <LogOut className="size-3.5" />
            Log out
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1">
      <header className="sticky top-0 z-40 border-b border-indigo-100/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between px-5 sm:px-8">
          <a href="#" className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-500 text-white shadow-lg shadow-indigo-200">
              <Sparkles className="size-5" />
            </span>
            <span>
              <span className="block text-[15px] font-bold tracking-tight">PDF Intelligence</span>
              <span className="block text-[10px] font-medium uppercase tracking-[0.22em] text-indigo-500">
                AI workspace
              </span>
            </span>
          </a>

          <nav className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex">
            <a href="#workspace" className="transition hover:text-indigo-600">Workspace</a>
            <a href="#library" className="transition hover:text-indigo-600">Library</a>
            <a href="#general-chat" className="transition hover:text-indigo-600">General chat</a>
            <a href="#features" className="transition hover:text-indigo-600">Features</a>
          </nav>

          <div className="hidden md:block">
            <div className="flex items-center gap-3">
              <div className="hidden text-right xl:block">
                <p className="text-xs font-bold text-slate-700">{currentUser.name}</p>
                <p className="text-[10px] text-slate-400">{currentUser.role}</p>
              </div>
              <Button
                onClick={() => inputRef.current?.click()}
                className="rounded-xl bg-indigo-600 px-5 text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700"
              >
                <UploadCloud className="size-4" />
                Upload PDF
              </Button>
              <button
                type="button"
                onClick={logout}
                className="grid size-9 place-items-center rounded-xl border border-indigo-100 bg-white text-slate-500 transition hover:border-red-200 hover:text-red-600"
                aria-label="Log out"
                title="Log out"
              >
                <LogOut className="size-4" />
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMenuOpen((open) => !open)}
            className="grid size-10 place-items-center rounded-xl border border-indigo-100 bg-white text-slate-700 md:hidden"
            aria-label="Toggle navigation"
          >
            {isMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        {isMenuOpen && (
          <nav className="border-t border-indigo-100 bg-white px-5 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              <a href="#workspace" onClick={() => setIsMenuOpen(false)}>Workspace</a>
              <a href="#library" onClick={() => setIsMenuOpen(false)}>Library</a>
              <a href="#general-chat" onClick={() => setIsMenuOpen(false)}>General chat</a>
              <a href="#features" onClick={() => setIsMenuOpen(false)}>Features</a>
              <button
                type="button"
                onClick={logout}
                className="mt-1 flex items-center gap-2 border-t border-indigo-100 pt-4 text-left text-red-600"
              >
                <LogOut className="size-4" />
                Log out
              </button>
            </div>
          </nav>
        )}
      </header>

      <section className="mx-auto max-w-[1440px] px-5 py-8 sm:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-indigo-500">Dashboard overview</p>
            <h1 className="mt-2 text-3xl font-bold tracking-tight">Welcome back, {currentUser.name}</h1>
            <p className="mt-2 text-sm text-slate-500">Manage documents and continue your AI conversations.</p>
          </div>
          <Button
            onClick={() => inputRef.current?.click()}
            className="h-11 rounded-xl bg-indigo-600 px-5 text-white shadow-lg shadow-indigo-200 hover:bg-indigo-700"
          >
            <UploadCloud className="size-4" />
            Upload PDF
          </Button>
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {[
            { Icon: FileText, label: "Documents", value: uploadedPdfs.length, detail: "Saved in your library" },
            { Icon: MessageCircle, label: "Conversations", value: Object.values(pdfMessages).reduce((total, messages) => total + messages.length, 0), detail: "Document chat messages" },
            { Icon: Sparkles, label: "AI assistant", value: "Ready", detail: "Local model connected" },
          ].map(({ Icon, label, value, detail }) => (
            <article key={label} className="rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-xl bg-indigo-50 text-indigo-600">
                  <Icon className="size-4" />
                </span>
                <span className="size-2 rounded-full bg-emerald-500" />
              </div>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.12em] text-slate-400">{label}</p>
              <p className="mt-1 text-2xl font-bold">{value}</p>
              <p className="mt-1 text-xs text-slate-500">{detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="workspace" className="mx-auto max-w-[1440px] px-5 pb-20 sm:px-8">
        <div className="overflow-hidden rounded-[28px] border border-indigo-100 bg-white shadow-2xl shadow-indigo-950/10">
          <div className="flex items-center justify-between border-b border-indigo-100 px-5 py-4 sm:px-6">
            <div>
              <p className="text-sm font-bold text-slate-900">Document workspace</p>
              <p className="mt-1 text-xs text-slate-500">Upload · preview · ask</p>
            </div>
            <div className="flex items-center gap-2">
              <span className="hidden rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-flex">
                Local workspace
              </span>
              <Button
                size="sm"
                onClick={() => inputRef.current?.click()}
                className="rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
              >
                <UploadCloud className="size-3.5" />
                Upload
              </Button>
            </div>
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event) => selectFile(event.target.files?.[0])}
          />

          <div className="grid min-h-[680px] lg:grid-cols-[230px_minmax(0,1fr)_340px]">
            <aside className="border-b border-indigo-100 bg-indigo-50/40 p-4 lg:border-r lg:border-b-0">
              <p className="px-2 text-[11px] font-bold uppercase tracking-[0.16em] text-indigo-500">
                Documents
              </p>
              <div className="mt-3 space-y-2">
                {uploadedPdfs.map((pdf) => (
                  <button
                    key={pdf.id}
                    type="button"
                    onClick={() => setSelectedPdfId(pdf.id)}
                    className={`w-full rounded-2xl border p-3 text-left transition ${
                      selectedPdf?.id === pdf.id
                        ? "border-indigo-200 bg-white shadow-md shadow-indigo-100"
                        : "border-transparent hover:border-indigo-100 hover:bg-white/70"
                    }`}
                  >
                    <span className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white">
                        <FileText className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-slate-800">
                          {pdf.file.name}
                        </span>
                        <span className="mt-1 block text-[10px] text-slate-500">
                          {formatSize(pdf.file.size)} · {pdf.uploadedAt}
                        </span>
                      </span>
                      <span
                        role="button"
                        tabIndex={0}
                        onClick={(event) => {
                          event.stopPropagation();
                          removePdf(pdf.id);
                        }}
                        onKeyDown={(event) => {
                          if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            removePdf(pdf.id);
                          }
                        }}
                        className="grid size-6 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500"
                        aria-label={`Remove ${pdf.file.name}`}
                      >
                        <Trash2 className="size-3.5" />
                      </span>
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                onDragOver={(event) => {
                  event.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDragging(false);
                  selectFile(event.dataTransfer.files?.[0]);
                }}
                className={`mt-4 flex w-full flex-col items-center rounded-2xl border-2 border-dashed px-3 py-5 text-center transition ${
                  isDragging
                    ? "border-indigo-500 bg-indigo-100"
                    : "border-indigo-200 bg-white/60 hover:border-indigo-400 hover:bg-white"
                }`}
              >
                <UploadCloud className="size-5 text-indigo-500" />
                <span className="mt-2 text-xs font-semibold text-slate-700">
                  Add another PDF
                </span>
                <span className="mt-1 text-[10px] text-slate-500">Up to 25 MB</span>
              </button>
            </aside>

            <div className="min-w-0 bg-slate-100/70 p-4 sm:p-6">
              {selectedPdf ? (
                <iframe
                  src={selectedPdf.url}
                  title={`Preview of ${selectedPdf.file.name}`}
                  className="h-[640px] w-full rounded-2xl border border-slate-200 bg-white shadow-sm"
                />
              ) : (
                <div className="grid h-[640px] place-items-center rounded-2xl border border-dashed border-indigo-200 bg-white text-center">
                  <div className="max-w-xs px-6">
                    <span className="mx-auto grid size-16 place-items-center rounded-3xl bg-gradient-to-br from-indigo-100 to-violet-100 text-indigo-600">
                      <FileText className="size-8" />
                    </span>
                    <p className="mt-5 font-bold text-slate-800">Your PDF preview appears here</p>
                    <p className="mt-2 text-sm leading-6 text-slate-500">
                      Upload a PDF to view it and start asking document-specific questions.
                    </p>
                  </div>
                </div>
              )}
            </div>

            <aside className="flex min-h-[680px] flex-col border-t border-indigo-100 bg-white lg:border-t-0 lg:border-l">
              <div className="border-b border-indigo-100 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white">
                    <Bot className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold">Document chat</p>
                    <p className="text-[11px] text-slate-500">
                      {selectedPdf ? selectedPdf.file.name : "Upload a PDF to begin"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-4">
                {currentPdfMessages.length === 0 ? (
                  <div className="grid h-full place-items-center text-center">
                    <div className="max-w-[220px]">
                      <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-indigo-50 text-indigo-600">
                        <MessageCircle className="size-5" />
                      </span>
                      <p className="mt-4 text-sm font-bold">Ask about your document</p>
                      <p className="mt-2 text-xs leading-5 text-slate-500">
                        Try “What is the main idea?” or “Summarize the key findings.”
                      </p>
                    </div>
                  </div>
                ) : (
                  currentPdfMessages.map((message) => (
                    <div
                      key={message.id}
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-5 ${
                        message.role === "user"
                          ? "ml-auto bg-indigo-600 text-white"
                          : "bg-indigo-50 text-slate-700"
                      }`}
                    >
                      {message.role === "assistant" ? (
                        <RichText text={message.text} />
                      ) : (
                        message.text
                      )}
                    </div>
                  ))
                )}
              </div>

              <form
                className="border-t border-indigo-100 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  submitPdfQuestion();
                }}
              >
                <div className="flex items-end gap-2 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-2 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100">
                  <textarea
                    value={pdfQuestion}
                    onChange={(event) => setPdfQuestion(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && !event.shiftKey) {
                        event.preventDefault();
                        submitPdfQuestion();
                      }
                    }}
                    rows={2}
                    placeholder={selectedPdf ? "Ask about this PDF…" : "Upload a PDF first"}
                    disabled={!selectedPdf}
                    className="min-h-10 min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-xs outline-none placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={!pdfQuestion.trim() || !selectedPdf}
                    className="grid size-9 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 disabled:opacity-40"
                    aria-label="Send PDF question"
                  >
                    <Send className="size-4" />
                  </button>
                </div>
              </form>
            </aside>
          </div>
        </div>
      </section>

      <section id="library" className="border-y border-indigo-100 bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-500">
                Library history
              </p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight">
                Your uploaded documents
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Previous PDFs and their chat history are saved on this device.
              </p>
            </div>
            <Button
              onClick={() => inputRef.current?.click()}
              className="w-fit rounded-xl bg-indigo-600 px-5 text-white hover:bg-indigo-700"
            >
              <UploadCloud className="size-4" />
              Upload another
            </Button>
          </div>

          {!isLibraryLoaded ? (
            <div className="mt-8 rounded-3xl border border-indigo-100 bg-indigo-50/40 p-8 text-sm text-slate-500">
              Loading your library…
            </div>
          ) : uploadedPdfs.length === 0 ? (
            <div className="mt-8 grid min-h-64 place-items-center rounded-3xl border-2 border-dashed border-indigo-200 bg-indigo-50/40 text-center">
              <div className="max-w-sm px-6">
                <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-white text-indigo-600 shadow-sm">
                  <FileText className="size-6" />
                </span>
                <p className="mt-4 font-bold">No documents in your library yet</p>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  Upload a PDF and it will remain here for your next visit.
                </p>
              </div>
            </div>
          ) : (
            <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {uploadedPdfs.map((pdf) => {
                const messageCount = pdfMessages[pdf.id]?.length ?? 0;
                return (
                  <article
                    key={pdf.id}
                    className={`rounded-3xl border p-5 transition ${
                      selectedPdf?.id === pdf.id
                        ? "border-indigo-300 bg-indigo-50/60 shadow-lg shadow-indigo-100"
                        : "border-indigo-100 bg-white hover:-translate-y-1 hover:border-indigo-200 hover:shadow-xl hover:shadow-indigo-100"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-white shadow-lg shadow-indigo-200">
                        <FileText className="size-5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold" title={pdf.file.name}>
                          {pdf.file.name}
                        </h3>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatSize(pdf.file.size)} · {pdf.uploadedAt}
                        </p>
                        <p className="mt-2 text-xs font-medium text-indigo-600">
                          {messageCount === 0
                            ? "No chat history yet"
                            : `${messageCount} chat ${messageCount === 1 ? "message" : "messages"}`}
                        </p>
                      </div>
                    </div>

                    <div className="mt-5 flex gap-2">
                      <Button
                        onClick={() => {
                          setSelectedPdfId(pdf.id);
                          document
                            .getElementById("workspace")
                            ?.scrollIntoView({ behavior: "smooth" });
                        }}
                        className="flex-1 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700"
                      >
                        <Eye className="size-4" />
                        View
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => removePdf(pdf.id)}
                        className="rounded-xl border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                        aria-label={`Delete ${pdf.file.name}`}
                      >
                        <Trash2 className="size-4" />
                        Delete
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>

      <section id="general-chat" className="border-y border-indigo-100 bg-white">
        <div className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8">
          <div className="grid items-start gap-10 lg:grid-cols-[0.72fr_1.28fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-indigo-500">General assistant</p>
              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">Ask anything, without a PDF.</h2>
              <p className="mt-4 max-w-md text-sm leading-7 text-slate-600">
                Use the local AI assistant for explanations, ideas, summaries, and everyday questions.
              </p>
              <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
                {["Explain a complex topic", "Brainstorm ideas", "Improve my writing", "Plan a study session"].map((item) => (
                  <div key={item} className="flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 px-4 py-3 text-sm font-medium text-slate-700">
                    <Sparkles className="size-4 text-indigo-500" />
                    {item}
                  </div>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-[28px] border border-indigo-100 bg-white shadow-xl shadow-indigo-950/10">
              <div className="flex items-center justify-between border-b border-indigo-100 px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="grid size-9 place-items-center rounded-xl bg-gradient-to-br from-cyan-500 to-indigo-600 text-white">
                    <Bot className="size-4" />
                  </span>
                  <div>
                    <p className="text-sm font-bold">AI assistant</p>
                    <p className="text-[11px] text-emerald-600">Local model ready</p>
                  </div>
                </div>
                <Paperclip className="size-4 text-slate-400" />
              </div>

              <div className="h-80 space-y-3 overflow-y-auto bg-gradient-to-b from-indigo-50/60 to-white p-5">
                {generalMessages.length === 0 ? (
                  <div className="grid h-full place-items-center text-center">
                    <div className="max-w-sm">
                      <span className="mx-auto grid size-14 place-items-center rounded-3xl bg-white text-indigo-600 shadow-lg shadow-indigo-100">
                        <Sparkles className="size-6" />
                      </span>
                      <p className="mt-4 font-bold">What can I help you with?</p>
                      <p className="mt-2 text-sm leading-6 text-slate-500">Start a conversation about any topic.</p>
                    </div>
                  </div>
                ) : (
                  generalMessages.map((message) => (
                    <div
                      key={message.id}
                      className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                        message.role === "user"
                          ? "ml-auto bg-indigo-600 text-white"
                          : "bg-white text-slate-700 shadow-sm"
                      }`}
                    >
                      {message.role === "assistant" ? (
                        <RichText text={message.text} />
                      ) : (
                        message.text
                      )}
                    </div>
                  ))
                )}
                {isGeneralLoading && (
                  <div className="flex items-center gap-2 text-sm text-slate-500">
                    <span className="size-2 animate-pulse rounded-full bg-indigo-500" />
                    Thinking…
                  </div>
                )}
                {generalError && (
                  <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                    {generalError}
                  </p>
                )}
              </div>

              <form
                className="border-t border-indigo-100 p-4"
                onSubmit={(event) => {
                  event.preventDefault();
                  void submitGeneralQuestion();
                }}
              >
                <div className="flex items-center gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-2 focus-within:border-indigo-400 focus-within:ring-4 focus-within:ring-indigo-100">
                  <input
                    value={generalQuestion}
                    onChange={(event) => setGeneralQuestion(event.target.value)}
                    placeholder="Ask a general question…"
                    disabled={isGeneralLoading}
                    className="min-w-0 flex-1 bg-transparent px-3 text-sm outline-none placeholder:text-slate-400"
                  />
                  <button
                    type="submit"
                    disabled={!generalQuestion.trim() || isGeneralLoading}
                    className="grid size-10 shrink-0 place-items-center rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-200 disabled:opacity-40"
                    aria-label="Send general question"
                  >
                    <Send className="size-4" />
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[
            ["Upload", "Drop in PDFs up to 25 MB and keep your documents organized."],
            ["View", "Read the selected PDF beside the conversation in a focused workspace."],
            ["Chat", "Ask document-specific or general questions with a clean AI interface."],
          ].map(([title, description], index) => (
            <div
              key={title}
              className={`rounded-3xl border p-7 ${
                index === 1
                  ? "border-indigo-200 bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-xl shadow-indigo-200"
                  : "border-indigo-100 bg-white text-slate-900"
              }`}
            >
              <span className={`grid size-11 place-items-center rounded-2xl ${index === 1 ? "bg-white/15" : "bg-indigo-50 text-indigo-600"}`}>
                {index === 0 ? <UploadCloud className="size-5" /> : index === 1 ? <FileText className="size-5" /> : <MessageCircle className="size-5" />}
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className={`mt-2 text-sm leading-6 ${index === 1 ? "text-indigo-100" : "text-slate-600"}`}>{description}</p>
            </div>
          ))}
        </div>
      </section>
      </main>
    </div>
  );
}
