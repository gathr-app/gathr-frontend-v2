import React from "react";
import { View, Text, TouchableOpacity, Platform } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { BlurView } from "expo-blur";
import ContextMenu from "react-native-context-menu-view";
import colors from "@/colors";
import { RsvpStatus } from "@/utils/interfaces";
import { requestAllBasePermissions } from "@/utils/helpers";

export const rsvpStatusText: Record<RsvpStatus, [string, string, string]> = {
  accepted: [
    "Attending",
    colors.appPrimary,
    "event-available"
  ],
  declined: [
    "Not Going",
    colors.appPrimary,
    "event-busy",
  ],
  tentative: [
    "Tentative",
    colors.appPrimary,
    "today"
  ],
  notResponded: [
    "RSVP",
    colors.appPrimary,
    "calendar-month"
  ],
  notInvited: [
    "Add Event",
    colors.appPrimary,
    "calendar-month"
  ],
};

export const BlurViewAdapted: React.FC<{
  children: React.ReactNode,
  outerContainerClassName?: string,
  innerContainerClassName?: string,
}> = ({ children, outerContainerClassName, innerContainerClassName }) => (
  <View className={`rounded-full border border-appPrimary/20 android:bg-appBackground2/40 ${outerContainerClassName}`}>
    <View className="rounded-full overflow-hidden">
      <BlurView intensity={Platform.OS === "android" ? 0 : undefined} className={innerContainerClassName}>
        {children}
      </BlurView>
    </View>
  </View>
);

export interface PostRsvpButtonProps {
  status: RsvpStatus;
  isExpired: boolean;
  onStatusChange: (newStatus: RsvpStatus) => void;
  variant?: "blur" | "plain";
}

const PostRsvpButton: React.FC<PostRsvpButtonProps> = ({
  status,
  isExpired,
  onStatusChange,
  variant = "blur",
}) => {
  const handlePress = (newStatus: RsvpStatus) => {
    requestAllBasePermissions(true).then((granted) => {
      if (granted) {
        onStatusChange(newStatus);
      }
    });
  };

  const contextMenuActions = status === "notInvited" ? [
    { title: "Attending" },
    { title: "Maybe" },
  ] : [
    { title: "Attending" },
    { title: "Maybe" },
    { title: "Not Attending" },
  ];

  const buttonContent = (
    <>
      <MaterialIcons
        color={isExpired ? colors.appSecondary : rsvpStatusText[status][1]}
        name={isExpired ? "event-busy" : rsvpStatusText[status][2] as keyof typeof MaterialIcons.glyphMap}
        size={variant === "blur" ? 25 : 20}
      />
      {isExpired ? (
        <Text className={`text-appSecondary ${variant === "blur" ? "mx-1" : "ml-1"} font-semibold`}>
          Expired
        </Text>
      ) : (
        <Text
          style={{ color: rsvpStatusText[status][1] }}
          className={`${variant === "blur" ? "mx-1" : "ml-1"} font-semibold`}
        >
          {rsvpStatusText[status][0]}
        </Text>
      )}
    </>
  );

  return (
    <ContextMenu
      disabled={status === "notInvited" || isExpired}
      dropdownMenuMode
      actions={contextMenuActions}
      onPress={(e) => {
        const actionIdx = e.nativeEvent.index;
        handlePress((["accepted", "tentative", "declined"] as RsvpStatus[])[actionIdx]);
      }}
    >
      <TouchableOpacity
        className={variant === "blur" ? "p-2" : "flex-row items-center p-2 rounded-full border border-appPrimary/20"}
        style={variant === "plain" ? { backgroundColor: colors.appBackground2 } : undefined}
        disabled={status !== "notInvited" || isExpired}
        onPress={() => handlePress("accepted")}
      >
        {variant === "blur" ? (
          <BlurViewAdapted outerContainerClassName="mr-3 mt-3" innerContainerClassName="flex-row items-center p-1">
            {buttonContent}
          </BlurViewAdapted>
        ) : (
          buttonContent
        )}
      </TouchableOpacity>
    </ContextMenu>
  );
};

export default PostRsvpButton;
