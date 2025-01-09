import { View } from "react-native";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import CalendarInstructions from "@/components/calendarInstructions";

const UserOnboarding2 = () => {
  return (
    <FixedSafeAreaView className="flex-1 bg-appBackground">
      <View className="mb-8" />
      <CalendarInstructions isReconnectMode={false} />
    </FixedSafeAreaView>
  );
};
export default UserOnboarding2;