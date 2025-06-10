import { View, Text } from "react-native";
import { useFonts } from "expo-font";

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

// this view effectively serves as the splash screen, performing calls on app start and determining auth state

export default function App() {

  const [loaded] = useFonts({"MABlackItalic": require("@/assets/fonts/MontserratAlternates-BlackItalic.ttf")})

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      {loaded &&
        <Text style={{fontSize: 90}} className="font-MABlackItalic text-appPrimary">G</Text>
      }
    </View>
  );

}