import { useGlobalContext } from "@/app/_layout";
import { Stack } from "expo-router";

const HomeLayout = () => {
  const { navigationAnimation, navigationDismissDisabled } = useGlobalContext();
  return <Stack screenOptions={{
    animation: navigationAnimation,
    gestureEnabled: !navigationDismissDisabled,
    headerShown: false,
  }} />
}

export default HomeLayout;