import { useGlobalContext } from "@/app/_layout";
import { Stack } from "expo-router";

const CalendarLayout = () => {
  const { navigationAnimation, navigationDismissDisabled } = useGlobalContext();
  return <Stack screenOptions={{
    animation: navigationAnimation,
    gestureEnabled: !navigationDismissDisabled,
    headerShown: false
  }}/>
}

export default CalendarLayout;