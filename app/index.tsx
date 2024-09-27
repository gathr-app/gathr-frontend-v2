import { View, Image } from "react-native";
import auth from '@react-native-firebase/auth';

import { useEffect } from "react";
import { useGlobalContext } from "./_layout";
import { IsLoggedIn } from "@/utils/interfaces";

export default function App() {

  const { setRootLoading, setIsLoggedIn } = useGlobalContext();

  useEffect(() => {
    const prepareApp: () => Promise<IsLoggedIn> = async () => {
      const user = auth().currentUser
      return user === null ? "no" : "yes";
    };
    const splashMinDuration = () => new Promise((res) => setTimeout(res, 250));
    Promise.all([
      prepareApp(),
      splashMinDuration()
    ]).then(([isLoggedIn, _]) => {
      setRootLoading(false);
      setIsLoggedIn(isLoggedIn);
    });
  }, []);

  return (
    <View className="flex-1 justify-center items-center bg-appBackground">
      <Image
        className="w-[calc(100vw/3)]"
        source={require("@/assets/icon.png")}
        resizeMode="contain"
      />
    </View>
  );

}