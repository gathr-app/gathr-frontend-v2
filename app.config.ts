import { ExpoConfig } from "expo/config";
import tailwindConfig from "./tailwind.config";
// @ts-ignore
const { colors } = tailwindConfig.theme.extend;
const IS_DEV = process.env.APP_VARIANT === "dev";

const config: ExpoConfig = {
  owner: "gathr-v2",
  name: IS_DEV ? "Gathr [Dev]" : "Gathr",
  platforms: [
    "ios",
    "android"
  ],
  slug: "gathr-v2",
  scheme: [
    "gathr",
    // "venmo2273" // to be used in future feature (probably not)
  ],
  version: "2.1.7",
  orientation: "portrait",
  icon: "./assets/splash.png",
  userInterfaceStyle: "dark",
  ios: {
    supportsTablet: false,
    bundleIdentifier: IS_DEV ? "com.marchforth.gathrappdev" : "com.marchforth.gathrapp",
    googleServicesFile: IS_DEV ? "./serviceInfo/GoogleService-Info-dev.plist" : "./serviceInfo/GoogleService-Info.plist",
    entitlements: {
      "aps-environment": "production", // let this be "production" for dev as well, as we use a separate firebase project
    },
    infoPlist: {
      UIBackgroundModes: [
        "remote-notification",
        "remote-notification"
      ],
      ITSAppUsesNonExemptEncryption: false,
      //NSCalendarsUsageDescription: "Gathr needs access to your calendar to sync event updates!",
      NSUserNotificationUsageDescription: "Gathr needs permission to send you event reminders and updates!"
    },
    associatedDomains: [
      "applinks:getgathr.app",
    ],
    appleTeamId: "TV4S4RP7JW"
  },
  android: {
    softwareKeyboardLayoutMode : "pan",
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: {
          scheme: "https",
          host: "getgathr.app",
          pathPrefix: "/oauth/create"
        },
        category: [
          "BROWSABLE",
          "DEFAULT"
        ]
      }
    ],
    adaptiveIcon: {
      foregroundImage: "./assets/app-icon-android.png",
    },
    package: IS_DEV ? "com.marchforth.gathrappdev" : "com.marchforth.gathrapp",
    googleServicesFile: IS_DEV ? "./serviceInfo/google-services-dev.json" : "./serviceInfo/google-services.json",
    permissions: ["android.permission.POST_NOTIFICATIONS"],
    edgeToEdgeEnabled: true,
  },
  plugins: [
    "expo-router",
    "@react-native-firebase/app",
    "@react-native-firebase/auth",
    "@react-native-firebase/crashlytics",
    [
      "expo-build-properties",
      {
        ios: {
          useFrameworks: "static",
          buildReactNativeFromSource: true, // remove when this issue closed https://github.com/invertase/react-native-firebase/issues/8657
        },
        android: {
          compileSdkVersion: 35,
          targetSdkVersion: 35,
          buildToolsVersion: "35.0.0"
        },
      }
    ],
    [
      "expo-splash-screen",
      {
        image: "./assets/splash.png",
        backgroundColor: colors.appBackground,
        imageWidth: 113
      }
    ],
    [
      "@react-native-community/datetimepicker",
      {
        android: {
          datePicker: {
            colorAccent: {
              light: colors.appForeground,
              dark: colors.appForeground,
            },
            colorControlActivated: {
              light: colors.appForeground,
              dark: colors.appForeground,
            }
          },
          timePicker: {
            headerBackground: {
              light: colors.appForeground,
              dark: colors.appForeground,
            },
            numbersSelectorColor: {
              light: colors.appForeground,
              dark: colors.appForeground,
            }
          }
        }
      }
    ],
    "expo-font",
    "expo-video",
    "expo-audio",
    [
      "expo-calendar",
      {
        "calendarPermission": "Gathr needs access to your calendar to sync event updates!"
      }
    ]
  ],
  extra: {
    eas: {
      projectId: "c6e6b4a0-f830-4a66-822e-a6fbc0b7364c"
    }
  },
  experiments: {
    reactCompiler: true,
  },
};

export default config;