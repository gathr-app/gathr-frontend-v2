import { View } from "react-native";
import auth from '@react-native-firebase/auth';
import { Image } from "react-native";
import { useEffect } from "react";
import { useGlobalContext } from "./_layout";
import { IsLoggedIn } from "@/utils/interfaces";
import { setUserFromAuthUser } from "@/utils/user";
import { refreshAzureToken } from "@/utils/api/azure";
import OrgOnboarding from "./(onboarding)/orgOnboarding";
import { isReviewMode } from "@/utils/helpers";

export default function App() {

  const { setRootLoading, setIsLoggedIn, setUser, setNavigationAnimation } = useGlobalContext();

  useEffect(() => {
    const prepareApp: () => Promise<IsLoggedIn> = async () => {
      const isReview = await isReviewMode();
      if (isReview) return "no";
      const user = auth().currentUser;
      if (user === null || user.email === null) return "no";
      const azureTokenResponse = await refreshAzureToken();
      await setUserFromAuthUser(user, setUser, azureTokenResponse);
      setNavigationAnimation("fade");
      if (azureTokenResponse === null) {
        return "partial";
      }
      return "yes";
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
        source={require("@/assets/splash.png")}
        resizeMode="contain"
      />
    </View>
  );

}