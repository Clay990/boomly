// File: app.config.js

// 1. Import 'dotenv' to load your .env file
import 'dotenv/config';

// 2. Export your config as a JavaScript object
export default {
  "expo": {
    "name": "boomly",
    "slug": "boomly",
    "version": "1.0.0",
    "orientation": "portrait",
    "icon": "./assets/images/icon.png",
    "scheme": "boomly",
    "userInterfaceStyle": "automatic",
    "newArchEnabled": true,
    "ios": {
      "supportsTablet": true
    },
    "android": {
      "adaptiveIcon": {
        "backgroundColor": "#E6F4FE",
        "foregroundImage": "./assets/images/android-icon-foreground.png",
        "backgroundImage": "./assets/images/android-icon-background.png",
        "monochromeImage": "./assets/images/android-icon-monochrome.png"
      },
      "edgeToEdgeEnabled": true,
      "predictiveBackGestureEnabled": false
    },
    "web": {
      "output": "static",
      "favicon": "./assets/images/favicon.png"
    },
    "plugins": [
      "expo-router",
      [
        "expo-splash-screen",
        {
          "image": "./assets/images/splash-icon.png",
          "imageWidth": 200,
          "resizeMode": "contain",
          "backgroundColor": "#ffffff",
          "dark": {
            "backgroundColor": "#000000"
          }
        }
      ],
      "expo-font"
    ],
    "experiments": {
      "typedRoutes": true,
      "reactCompiler": true
    },

    // --- 3. ADD THIS "extra" FIELD ---
    // This reads from your .env file and makes the keys
    // available to your app via Constants.expoConfig.extra
    "extra": {
      "apiKey": process.env.EXPO_PUBLIC_API_KEY,
      "authDomain": process.env.EXPO_PUBLIC_AUTH_DOMAIN,
      "projectId": process.env.EXPO_PUBLIC_PROJECT_ID,
      "storageBucket": process.env.EXPO_PUBLIC_STORAGE_BUCKET,
      "messagingSenderId": process.env.EXPO_PUBLIC_MESSAGING_SENDER_ID,
      "appId": process.env.EXPO_PUBLIC_APP_ID,
      "measurementId": process.env.EXPO_PUBLIC_MEASUREMENT_ID,
      "appEnv": process.env.EXPO_PUBLIC_APP_ENV,

      // You will need this for EAS Build
      "eas": {
        // Find this ID in your Expo account: https://expo.dev/accounts/[your-account]/projects
        "projectId": "YOUR-EAS-PROJECT-ID-HERE"
      }
    }
  }
};