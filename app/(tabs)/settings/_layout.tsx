import { useGlobalContext } from "@/app/_layout";
import { Stack } from "expo-router";
import { Platform } from "react-native";

const SettingsLayout = () => {
  const { navigationAnimation, navigationDismissDisabled } = useGlobalContext();
  return (
    <Stack screenOptions={{
      animation: Platform.OS === "android" ? "none" : navigationAnimation,
      gestureEnabled: !navigationDismissDisabled,
      headerShown: false,
      contentStyle: {
          backgroundColor: "#000"
      },
    }}/>
  );
}

export default SettingsLayout;