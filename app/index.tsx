import { View, Image } from "react-native";

import { useEffect } from "react";
import { useGlobalContext } from "./_layout";

export default function App() {

  const { setRootLoading, setIsLoggedIn } = useGlobalContext();

  useEffect(() => {
    const prepareApp = async () => {
      await new Promise((res) => setTimeout(res, 500));
      setRootLoading(false);
      setIsLoggedIn("no");
    };
    prepareApp();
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