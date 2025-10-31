import React, { useImperativeHandle, useState } from "react";
import { Text, Pressable, TouchableOpacity } from "react-native";
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import { MaterialIcons } from "@expo/vector-icons";
import colors from "@/colors";
import { scheduleOnRN } from "react-native-worklets";
import * as Haptics from "expo-haptics";
import { EventEmitHandler, handleError, requestAllBasePermissions } from "@/utils/helpers";
import { ProfileCache } from "@/utils/cache";
import { useGlobalContext } from "@/app/_layout";
import { joinLeaveOrg } from "@/utils/api/user";

export type JoinOrgNotificationRef = {
  show: (targetOrgId: string, shortName: string) => void;
  hide: () => void;
};

export const JoinOrgNotification: React.FC<{ ref: React.RefObject<JoinOrgNotificationRef | null> }> = (({ ref }) => {
  const [orgDetails, setOrgDetails] = useState<{ shortName: string, targetOrgId: string } | null>(null);
  const [clicked, setClicked] = useState(false);
  const { setUser } = useGlobalContext();

  // animation values
  const translateY = useSharedValue(80); // start below screen
  const opacity = useSharedValue(0);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
    opacity: opacity.value,
  }));

  const show = (targetOrgId: string, shortName: string) => {
    setOrgDetails({ shortName, targetOrgId });
    setClicked(false);
    translateY.value = withSpring(-20, { damping: 100, stiffness: 1000, mass: 6 });
    opacity.value = withTiming(1, { duration: 200 });
  };

  const hide = () => {
    translateY.value = withSpring(80, { damping: 12, stiffness: 120 });
    opacity.value = withTiming(0, { duration: 200 }, () => {
      scheduleOnRN(setOrgDetails, null);
    });
  };

  useImperativeHandle(ref, () => ({ show, hide }));

  if (!orgDetails) return null;

  return (
    <Animated.View
      style={[
        {
          position: "absolute",
          bottom: 0,
          left: 0,
          right: 0,
          alignItems: "center",
          justifyContent: "center",
          zIndex: 10,
        },
        animatedStyle,
      ]}
    >
      <TouchableOpacity
        disabled={clicked}
        onPress={async () => {
          setClicked(true);
          setTimeout(() => { hide(); }, 500);
          const { targetOrgId, shortName } = orgDetails;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          const granted = await requestAllBasePermissions(true);
          if (!granted) return;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
          ProfileCache.cache[targetOrgId].isMember = true;
          ProfileCache.cache[targetOrgId].memberCount += 1;
          setUser((user) => ({ ...user, following: [...user.following, targetOrgId] }) );
          const isSuccess = await joinLeaveOrg(true, targetOrgId);
          if (!isSuccess) {
            ProfileCache.cache[targetOrgId].isMember = false;
            ProfileCache.cache[targetOrgId].memberCount -= 1;
            setUser((user) => ({
              ...user,
              following: user.following.filter((orgId) => orgId !== targetOrgId),
            }));
            handleError(`Failed to join ${shortName}`);
          }
        }}
        className="bg-appForeground mx-auto px-4 py-2 rounded-full flex flex-row items-center justify-center"
      >
        <MaterialIcons
          name={clicked ? "check-circle" : "add-circle"}
          color={colors.appPrimary}
          size={20}
        />
        <Text className="text-appPrimary text-sm text-center ml-2">{`Join ${orgDetails.shortName}`}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
});
