# 🌸 Bloomly

**Bloomly** is a modern, community-driven **healthcare and wellness social media app** built with **React Native (Expo)**, **Firebase**, and **Gemini AI**.
It empowers users across India to share health advice, seek guidance, and stay inspired to live a healthier life — all in one safe and positive space.

---

## 🧠 Overview

Bloomly is designed to bridge the gap between **accessible health information** and **trusted social interaction**.
In India, many people struggle to find reliable, easy-to-understand health advice. Bloomly provides:

* Verified health discussions
* AI-powered personal guidance (via Gemini)
* Supportive community posts
* Language accessibility and a simple, friendly design

---

## ✨ Key Features

| Feature                       | Description                                                              |
| ----------------------------- | ------------------------------------------------------------------------ |
| 🩺 **Health Feed**            | Explore posts, tips, and experiences shared by others.                   |
| 💬 **Ask & Advise**           | Post questions or give advice on fitness, mental health, nutrition, etc. |
| 🤖 **AI Health Chat**         | Get instant, AI-powered health guidance from Gemini.                     |
| 🧘 **Wellness Tracker**       | (Optional) Log moods, habits, and daily health routines.                 |
| 🧑‍⚕️ **Verified Experts**    | Health advisors and verified users can answer questions.                 |
| 🔔 **Push Notifications**     | Stay updated with replies, likes, and trending posts.                    |
| 🌐 **Multi-Language Support** | Start with English and Hindi; more regional languages soon.              |

---

## 🏗️ Tech Stack

| Layer             | Tools Used                                     |
| ----------------- | ---------------------------------------------- |
| **Frontend**      | React Native (Expo)                            |
| **Backend**       | Firebase (Auth, Firestore, Storage, Functions) |
| **AI Layer**      | Gemini API (for chatbot + content moderation)  |
| **Notifications** | Firebase Cloud Messaging                       |
| **Hosting**       | Expo + Firebase backend services               |

---

## 📁 Folder Structure

```
/Bloomly
  ├── /src
  │   ├── /components
  │   ├── /screens
  │   │     ├── HomeScreen.js
  │   │     ├── AiChatScreen.js
  │   │     ├── PostScreen.js
  │   │     ├── ProfileScreen.js
  │   ├── /services
  │   │     ├── firebaseConfig.js
  │   │     ├── geminiApi.js
  │   ├── /context
  │   │     ├── AuthContext.js
  │   ├── AppNavigator.js
  │   └── App.js
  ├── app.json
  ├── package.json
  └── README.md
```

---

## 🔥 Firebase Setup

1. Create a Firebase project at [Firebase Console](https://console.firebase.google.com/)
2. Enable:

   * **Authentication** (Email / Google)
   * **Cloud Firestore**
   * **Storage**
3. Add Android/iOS apps and download `google-services.json` / `GoogleService-Info.plist`
4. Install dependencies:

   ```bash
   npm install firebase
   ```
5. Initialize Firebase inside `firebaseConfig.js`:

   ```js
   import { initializeApp } from "firebase/app";
   import { getAuth } from "firebase/auth";
   import { getFirestore } from "firebase/firestore";
   import { getStorage } from "firebase/storage";

   const firebaseConfig = {
     apiKey: "YOUR_API_KEY",
     authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
     projectId: "YOUR_PROJECT_ID",
     storageBucket: "YOUR_PROJECT_ID.appspot.com",
     messagingSenderId: "YOUR_SENDER_ID",
     appId: "YOUR_APP_ID"
   };

   const app = initializeApp(firebaseConfig);
   export const auth = getAuth(app);
   export const db = getFirestore(app);
   export const storage = getStorage(app);
   ```

---

## 🤖 Gemini AI Integration

Gemini powers the Bloomly AI Chat for instant health advice.

```js
import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI("YOUR_GEMINI_API_KEY");

export async function askGemini(prompt) {
  const model = genAI.getGenerativeModel({ model: "gemini-pro" });
  const result = await model.generateContent(prompt);
  return result.response.text();
}
```

---

## 🧩 Example Firestore Data Model

```js
users
  └── userId
        name: "Sura
```
