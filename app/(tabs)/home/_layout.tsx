import { useGlobalContext } from "@/app/_layout";
import { Stack } from "expo-router";

const HomeLayout = () => {
  const { navigationDismissDisabled, navigationAnimation, } = useGlobalContext();
  return <Stack screenOptions={{
    animation: navigationAnimation,
    gestureEnabled: !navigationDismissDisabled,
    headerShown: false,
  }} />
}

export default HomeLayout;