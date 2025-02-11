import { View } from "react-native";
import auth from '@react-native-firebase/auth';
import { Image, Text } from "react-native";
import { useEffect } from "react";

import { useGlobalContext } from "./_layout";
import { IsLoggedIn } from "@/utils/interfaces";
import { setUserFromAuthUser } from "@/utils/user";
import { refreshAzureToken } from "@/utils/api/azure";
import { useFonts } from "expo-font";

// this view effectively serves as the splash screen, performing calls on app start and determining auth state

export default function App() {

  const [loaded] = useFonts({"MABlackItalic": require("@/assets/fonts/MontserratAlternates-BlackItalic.ttf")})

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      {loaded &&
        <Text style={{fontSize: 90}} className="font-MABlackItalic text-appPrimary">G</Text>
      }
      {/* <Image
        className="w-[calc(100vw/3)]"
        source={require("@/assets/splash.png")}
        resizeMode="contain"
      /> */}
    </View>
  );

}