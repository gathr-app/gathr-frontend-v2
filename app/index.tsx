import { View } from "react-native";
import auth from '@react-native-firebase/auth';
import { Image } from "react-native";
import { useEffect } from "react";

import { useGlobalContext } from "./_layout";
import { IsLoggedIn } from "@/utils/interfaces";
import { setUserFromAuthUser } from "@/utils/user";
import { refreshAzureToken } from "@/utils/api/azure";

// this view effectively serves as the splash screen, performing calls on app start and determining auth state

export default function App() {

  const { setRootLoading, setIsLoggedIn, setUser, setNavigationAnimation } = useGlobalContext();

  useEffect(() => {
    const prepareApp: () => Promise<IsLoggedIn> = async () => {
      const user = auth().currentUser; // is firebase user available (is logged in?)
      if (user === null || user.email === null) return "no";
      const azureTokenResponse = await refreshAzureToken(); // if firebase auth present, do we have azure token?
      await setUserFromAuthUser(user, setUser, azureTokenResponse); // always use this function to set user details (3rd argument is optional)
      setNavigationAnimation("fade");
      if (azureTokenResponse === null) {
        return "partial";
      }
      return "yes";
    };
    // we don't want to use expo-splash since it's hard to transition between that and the auth screen
    const splashMinDuration = () => new Promise((res) => setTimeout(res, 250));
    Promise.all([
      prepareApp(),
      splashMinDuration()
    ]).then(([isLoggedIn, _]) => {
      setRootLoading(false);
      setIsLoggedIn(isLoggedIn);
    });
  }, []); // first thing executed in the app. We need to execute calls on load if needed

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      <Image
        className="w-[calc(100vw/3)]"
        source={require("@/assets/splash.png")}
        resizeMode="contain"
      />
    </View>
  );

}