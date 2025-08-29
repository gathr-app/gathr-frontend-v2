import { View } from "react-native";
import { Image } from "expo-image";

import "expo-router/entry";
import messaging from "@react-native-firebase/messaging";
import { handlePushBackgroundOperation } from "@/utils/helpers";

// Registering this in _layout.tsx like everything else does not work on Android
// https://github.com/expo/expo/issues/29757
// Needed to change "main" in package.json to "app/index.tsx" and import "expo-router/entry" manually
// This registers the listener quickly enough
messaging().setBackgroundMessageHandler(async (message) => {
  await handlePushBackgroundOperation(message);
});

export default function App() {

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      <Image style={{ width: 113, height: 113 }} source={require("@/assets/splash.png")} />
    </View>
  );

}