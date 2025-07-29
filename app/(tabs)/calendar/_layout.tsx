import { useGlobalContext } from "@/app/_layout";
import { Stack } from "expo-router";

const CalendarLayout = () => {
  const { navigationDismissDisabled } = useGlobalContext();
  return <Stack screenOptions={{
    gestureEnabled: !navigationDismissDisabled,
    headerShown: false
  }}/>
}

export default CalendarLayout;