import { View, ScrollView, Alert, Text, TouchableOpacity, Switch, Linking, Platform } from "react-native";
import React, { useEffect, useMemo, useState } from "react";
import Animated, { useSharedValue, useAnimatedStyle, withTiming, LinearTransition } from "react-native-reanimated";
import { useGlobalContext } from "../../_layout";
import { Avatar, Icon } from "@rneui/themed";
import auth from "@react-native-firebase/auth";
import { useLocalSearchParams, useNavigationContainerRef, useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import AsyncStorage from "@react-native-async-storage/async-storage";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import ContextMenu from "react-native-context-menu-view";
import { MetadataHandler } from "@/utils/api/metadata";
import { updateOrg } from "@/utils/api/org";
import { toggleMailRule } from "@/utils/api/azure";
import { StackActions, useIsFocused } from "@react-navigation/native";
import { backgroundToActiveOrUnknown } from "@/utils/helpers";
import { deleteUser } from "@/utils/api/user";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// isDanger displays in red
// isNotNavigator hides the faint right caret symbol (meaning that its an option that does not take you to another view on the stack)
const SettingsItem: React.FC<{ text: string; icon: string, onPress: () => void, isDanger?: boolean, isNotNavigator?: boolean }> = ({ text, icon, onPress, isDanger = false, isNotNavigator = false }) => (
  <View>
    <TouchableOpacity onPress={onPress}>
      <View className="flex-row items-center px-5 py-4">
        <Icon className="mr-2" size={20} name={icon} color={isDanger ? colors.appDanger : colors.appPrimary} type="material" />
        <Text className={`font-semibold mr-auto ${isDanger ? "text-appDanger" : "text-appPrimary"}`}>{text}</Text>
        {!isNotNavigator &&
          <Icon size={20} name="arrow-forward-ios" color={isDanger ? colors.appDanger : colors.appBackground2} type="material" />
        }
      </View>
    </TouchableOpacity>
    <View className="h-[1] bg-appBackground2" />
  </View>
);

const SettingsGroup: React.FC<{ heading: string, children: React.ReactNode }> = ({ heading, children }) => (
  <Animated.View layout={LinearTransition}>
    <Text className="text-appSecondary ml-4 mt-6">{heading}</Text>
    <View className="h-[1] bg-appBackground2 mt-1" />
    {children}
  </Animated.View>
)

const SettingsToggleItem: React.FC<{ text: string, description?: string, icon: string, isSelected: boolean, onPress: () => Promise<void> }> = ({ text, description, icon, isSelected, onPress }) => {
  const [isDisabled, setIsDisabled] = useState(false);
  return (
    <View>
      <View className="flex-row items-center px-5 py-4">
        <Icon className="mr-2" size={20} name={icon} color={colors.appPrimary} type="material" />
        <Text className="font-semibold mr-auto text-appPrimary">{text}</Text>
        <Switch
          disabled={isDisabled}
          value={isSelected}
          onChange={() => {
            setIsDisabled(true);
            onPress().then(() => { setIsDisabled(false); })
          }}
          trackColor={{true: colors.appForeground, false: colors.appBackground2}}
        />
      </View>
      {description &&
        <Text className="text-appSecondary mx-6 font-light mb-5 text-xs leading-4">{description}</Text>
      }
      <View className="h-[1] bg-appBackground2" />
    </View>
  )
};

const Settings = () => {
  const router = useRouter();
  const { user, isCreateOptionHidden, setIsCreateOptionHidden, appStates } = useGlobalContext();
  const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);
  const params = useLocalSearchParams();
  const isFocused = useIsFocused();
  const navigationContainerRef = useNavigationContainerRef();

  const [isIgCreateNotifEnabled, setIsIgCreateNotifEnabled] = useState(true);
  const [calendarAddAskEveryTime, setCalendarAddAskEveryTime] = useState(false);
  const [isEmailFolderDisabled, setIsEmailFolderDisabled] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem("pref_calendarAddAskEveryTime", (_, calendarAddAskEveryTime_) => {
      setCalendarAddAskEveryTime(calendarAddAskEveryTime_ === "true");
    });
    AsyncStorage.getItem("pref_isEmailFolderDisabled", (_, isEmailFolderDisabled_) => {
      setIsEmailFolderDisabled(isEmailFolderDisabled_ === "true");
    });
    auth().currentUser?.getIdTokenResult().then((res) => {
      // "claims.in" means "instagram post notifications not allowed" (the param is named "in" due to the 1000b firebase claims limit)
      setIsIgCreateNotifEnabled(!Boolean(res.claims.in));
    });
  }, []);

  useEffect(() => { // deep link handling
    if (backgroundToActiveOrUnknown(appStates) && params.setting === "manageOrgs") {
      router.dismissTo("settings");
      router.push("settings/manageOrgs");
    }
  }, [appStates]);

  const handleLogout = () => {
    Alert.alert(
      "Confirm Log Out",
      "Are you sure you want to log out?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Log Out", onPress: () => auth().signOut() },
      ],
      { cancelable: true }
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      "Delete Account",
      "This action is irreversible. Are you sure you want to delete your account?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive", onPress: () => {
          deleteUser().then((isSuccess) => {
            if (isSuccess) {
              auth().signOut();
            }
          });
        } },
      ],
      { cancelable: true }
    );
  };

  const currentlyNotAvailable = () => {
    Alert.alert(
      "Well, that's awkward...",
      "This option is not available at the moment. We may have temporarily disabled it.",
      [
        { text: "Cancel", style: "cancel" },
      ],
      { cancelable: true }
    );
  };

  return (
    <FixedSafeAreaView disableBottomSafeArea className="bg-appBackground flex-1">
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text className="text-appPrimary font-bold text-3xl ml-4 mt-6 mb-1">{givenName}</Text>
        <Text className="text-appSecondary ml-4 font-semibold">{user.major}</Text>
        <Text className="text-appSecondary ml-4 font-light italic">{`Class of ${user.gradYear}`}</Text>
        <SettingsGroup heading="Account">
          <SettingsItem text="Edit Profile" icon="edit" onPress={() => { router.push("settings/edit"); }} />
          <SettingsItem text="Manage Joined Organizations" icon="manage-accounts" onPress={() => { router.push("settings/manageOrgs"); }} />
        </SettingsGroup>
        <SettingsGroup heading="Preferences">
            <View>
              <ContextMenu
                dropdownMenuMode
                actions={[
                  { title: "Always \"Going\"" },
                  { title: "Ask Every Time" },
                ]}
                onPress={(e) => {
                  if (calendarAddAskEveryTime === Boolean(e.nativeEvent.index)) return;
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                  setCalendarAddAskEveryTime(e.nativeEvent.index === 1);
                  AsyncStorage.setItem("pref_calendarAddAskEveryTime", String(e.nativeEvent.index === 1));
                }}
              >
                <View className="flex-row items-center px-5 py-4">
                  <Icon className="mr-2" size={20} name="edit-calendar" color={colors.appPrimary} type="material" />
                  <Text className="font-semibold mr-auto text-appPrimary">{"Individual Calendar\nAdditions"}</Text>
                  <Text className="text-appSecondary">{calendarAddAskEveryTime ? "Ask Every Time" : "Always \"Going\""}</Text>
                </View>
              </ContextMenu>
              <Text className="text-appSecondary mx-6 font-light mb-5 text-xs leading-4">Set behavior when adding individual events via your feed. You can either have the choice to tell the organizer you are "Going" or "Maybe Going" each time, or simply indicate you're "Going" by default.</Text>
              <View className="h-[1] bg-appBackground2" />
            </View>
            <SettingsToggleItem
              text="Hide Email Notifications"
              icon="unsubscribe"
              description="When enabled, all event invitations are sent to an email folder named Gathr to prevent spam. Disable this to receive event invitations in your primary inbox."
              isSelected={!isEmailFolderDisabled}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                setIsEmailFolderDisabled((curr) => !curr);
                const isSuccess = await toggleMailRule(user.azureAccessToken!, isEmailFolderDisabled);
                if (!isSuccess) {
                  setIsEmailFolderDisabled((curr) => !curr);
                }
              }}
            />
        </SettingsGroup>
        <SettingsGroup heading="Organization">
          <SettingsToggleItem
            text="Organization Mode"
            icon="group"
            isSelected={!isCreateOptionHidden}
            description={!isCreateOptionHidden && user.igToken === null ? "Please connect an Instagram account to edit these settings" : undefined}
            onPress={async () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
              setIsCreateOptionHidden(!isCreateOptionHidden);
              AsyncStorage.setItem("pref_isCreateOptionHidden", String(!isCreateOptionHidden));
            }}
          />
          <Animated.View layout={LinearTransition} className={`overflow-hidden ${isCreateOptionHidden ? "h-0" : "h-auto"}`}>
            {user.igToken !== null &&
              <>
                <SettingsItem text="Edit Organization" icon="manage-accounts" onPress={() => { router.push("settings/editOrg"); }} />
                <SettingsToggleItem
                  text="Instagram Event Reminders"
                  description="When enabled, subsequent posts to Instagram will prompt a push notification that can be clicked to automatically post to Gathr"
                  icon="notification-add"
                  isSelected={isIgCreateNotifEnabled}
                  onPress={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                    setIsIgCreateNotifEnabled((curr) => !curr);
                    const isSuccess = await updateOrg({createPostNotifs: !isIgCreateNotifEnabled});
                    if (!isSuccess) {
                      setIsIgCreateNotifEnabled((curr) => !curr);
                    } else {
                      await auth().currentUser?.getIdToken(true); // force refresh to propagate preference
                    }
                  }}
                />
              </>
            }
          </Animated.View>
        </SettingsGroup>
        <SettingsGroup heading="Let's Talk">
          <SettingsItem text="Leave a Review" icon="star" onPress={() => { Linking.openURL("https://apps.apple.com/app/id6569248386?action=write-review"); }} isNotNavigator />
          <ContextMenu
            dropdownMenuMode
            actions={[
              { title: "Call" },
              { title: "Message" },
            ]}
            onPress={(e) => {
              const idx = e.nativeEvent.index;
              MetadataHandler.getMetadataItem("contactNumber").then((contactNumber) => {
                if (contactNumber === null) {
                  currentlyNotAvailable();
                  return;
                };
                Linking.openURL(`${idx === 0 ? "tel" : "sms"}:${contactNumber}`);
              });
            }}
          >
            <SettingsItem text="Talk to a Founder" icon="call" onPress={() => {}} isNotNavigator />
          </ContextMenu>
          <SettingsItem text="Report a Bug" icon="bug-report" onPress={() => {
            MetadataHandler.getMetadataItem("reportBug").then((reportBug) => {
              if (reportBug === null) {
                currentlyNotAvailable();
                return;
              };
              Linking.openURL(reportBug);
            });
          }} isNotNavigator />
          <SettingsItem text="RSVP Help" icon="info" onPress={() => { router.push("rsvpHelp"); }} isNotNavigator />
        </SettingsGroup>
        <SettingsGroup heading="Exit">
          <SettingsItem text="Log Out" icon="logout" onPress={handleLogout} isNotNavigator />
          <SettingsItem text="Delete Account" icon="delete-forever" onPress={handleDeleteAccount} isDanger isNotNavigator />
        </SettingsGroup>
      </ScrollView>
    </FixedSafeAreaView>
  );
};

export default Settings;