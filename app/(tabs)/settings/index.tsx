import AsyncStorage from "@react-native-async-storage/async-storage";
import auth from "@react-native-firebase/auth";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Linking, Platform, ScrollView, Switch, Text, TouchableOpacity, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";
import ContextMenu from "react-native-context-menu-view";
import { MaterialIcons } from "@expo/vector-icons";
import { Image } from "expo-image";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";
import { MetadataHandler } from "@/utils/api/metadata";
import { updateOrg } from "@/utils/api/org";
import { deleteUser } from "@/utils/api/user";
import { backgroundToActiveOrUnknown, getUniversityDomain } from "@/utils/helpers";
import { useGlobalContext } from "@/app/_layout";
import { LICENSED_DOMAINS } from "@/utils/constants";
import colors from "@/colors";

// isDanger displays in red
// isNotNavigator hides the faint right caret symbol (meaning that its an option that does not take you to another view on the stack)
const SettingsItem: React.FC<{ text: string; icon: string, onPress: () => void, isDanger?: boolean, isNotNavigator?: boolean }> = ({ text, icon, onPress, isDanger = false, isNotNavigator = false }) => (
  <View>
    <TouchableOpacity onPress={onPress}>
      <View className="flex-row items-center px-5 py-4">
        {icon === "instagram" ?
          <Image className="mr-2" style={{ width: 20, height: 20 }} source={require("@/assets/instagram.png")} /> :
          <MaterialIcons className="mr-2" size={20} name={icon as any} color={isDanger ? colors.appDanger : colors.appPrimary} />
        }
        <Text className={`font-semibold mr-auto ${isDanger ? "text-appDanger" : "text-appPrimary"}`}>{text}</Text>
        {!isNotNavigator &&
          <MaterialIcons size={20} name="arrow-forward-ios" color={isDanger ? colors.appDanger : colors.appBackground2} />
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

const SettingsToggleItem: React.FC<{ text: string; description?: string; icon: string; isSelected: boolean | null; onPress: () => Promise<void> }> = ({ text, description, icon, isSelected, onPress }) => {
  const [isDisabled, setIsDisabled] = useState(false);
  return (
    <View>
      <View className="flex-row items-center px-5 py-4">
        <MaterialIcons className="mr-2" size={20} name={icon as any} color={colors.appPrimary} />
        <Text className="font-semibold mr-auto text-appPrimary">{text}</Text>
        <View className="h-8 justify-center">
          {isSelected !== null &&
            <Switch
              disabled={isDisabled}
              value={isSelected}
              onChange={() => {
                setIsDisabled(true);
                onPress().then(() => { setIsDisabled(false); })
              }}
              trackColor={{ true: colors.appForeground, false: colors.appBackground2 }}
              thumbColor={colors.appPrimary}
            />
          }
        </View>
      </View>
      {description &&
        <Text className="text-appSecondary mx-6 font-light mb-5 text-xs leading-4">{description}</Text>
      }
      <View className="h-[1] bg-appBackground2" />
    </View>
  )
};

const SettingsDropDownItem: React.FC<{ prefKey: string; options: [string, string][]; title: string; icon: string; description: string; defaultIdx?: number }> = ({ prefKey, options, title, icon, description, defaultIdx = 0 }) => {
  const [idx, setIdx] = useState(defaultIdx);
  useEffect(() => {
    AsyncStorage.getItem(prefKey, (_, pref) => {
      const foundIdx = options.findIndex((option) => option[1] === pref);
      setIdx(foundIdx === -1 ? defaultIdx : foundIdx);
    });
  })
  return (
    <View>
      <ContextMenu
        dropdownMenuMode
        actions={options.map((option) => ({ title: option[0] }))}
        onPress={(e) => {
          if (idx === e.nativeEvent.index) return;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
          setIdx(e.nativeEvent.index);
          AsyncStorage.setItem(prefKey, options[e.nativeEvent.index][1]);
        }}
      >
        <View className="flex-row items-center px-5 py-4">
          <MaterialIcons className="mr-2" size={20} name={icon as any} color={colors.appPrimary} />
          <Text className="font-semibold mr-auto text-appPrimary">{title}</Text>
          <Text className="text-appSecondary">{options[idx][0]}</Text>
        </View>
      </ContextMenu>
      <Text className="text-appSecondary mx-6 font-light mb-5 text-xs leading-4">{description}</Text>
      <View className="h-[1] bg-appBackground2" />
    </View>
  );
};

const Settings = () => {
  const router = useRouter();
  const { user, isCreateOptionShown, setIsCreateOptionShown, appStates, setNavigationDismissDisabled } = useGlobalContext();
  const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);
  const params = useLocalSearchParams();

  const [isIgCreateNotifEnabled, setIsIgCreateNotifEnabled] = useState<boolean | null>(null);
  const [isAdditionalReminderDisabled, setIsAdditionalReminderDisabled] = useState<boolean | null>(null);
  const [lightMode, setLightMode] = useState<boolean | null>(null);
  const [isDeleteScreenBlockShown, setIsDeleteScreenBlockShown] = useState(false); // block screen to prevent other actions on delete account

  const isLicensed = LICENSED_DOMAINS.includes(getUniversityDomain(user.email));

  useEffect(() => {
    AsyncStorage.getItem("pref_additionalReminderDisabled", (_, additionalReminderDisabled) => {
      setIsAdditionalReminderDisabled(additionalReminderDisabled === "true");
    });
    AsyncStorage.getItem("pref_lightMode", (_, lightMode_) => {
      setLightMode(lightMode_ === "true");
    });
    auth().currentUser?.getIdTokenResult().then((res) => {
      // "claims.in" means "instagram post notifications not allowed"
      setIsIgCreateNotifEnabled(!Boolean(res.claims.in));
    });
  }, []);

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
        {
          text: "Delete", style: "destructive", onPress: () => {
            setIsDeleteScreenBlockShown(true);
            setNavigationDismissDisabled(true);
            deleteUser().then(() => {
              setIsDeleteScreenBlockShown(false);
              setNavigationDismissDisabled(false);
              auth().signOut();
            });
          }
        },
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
          <SettingsDropDownItem
            prefKey="pref_relativeAlarm"
            options={[
              ["None", "none"],
              ["At time of event", "0"],
              ["5 minutes before", "5"],
              ["10 minutes before", "10"],
              ["15 minutes before", "15"],
              ["30 minutes before", "30"],
              ["1 hour before", "60"],
              ["2 hours before", "120"],
              ["1 day before", "1440"],
              ["2 days before", "2880"],
            ]}
            title="Event Reminder"
            icon="notifications"
            description="Indicate when you would like to receive a calendar notification reminding you to attend an event."
            defaultIdx={5}
          />
          {/* Absolute time alarm only works on iOS, see expo-calendar docs */}
          {Platform.OS === "ios" &&
            <SettingsToggleItem
              text="Additional Event Reminder"
              description="When enabled, you will receive an additional notification at 9:00 AM on the day an event occurs."
              icon="notification-add"
              isSelected={!isAdditionalReminderDisabled}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                setIsAdditionalReminderDisabled(!isAdditionalReminderDisabled);
                await AsyncStorage.setItem("pref_additionalReminderDisabled", String(!isAdditionalReminderDisabled));
              }}
            />
          }
          {/* <SettingsToggleItem
            text="Dark Mode"
            icon={lightMode ? "light-mode" : "dark-mode"}
            isSelected={!lightMode}
            onPress={async () => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
              setLightMode(!lightMode);
              await AsyncStorage.setItem("pref_lightMode", String(!lightMode));
            }}
          /> */}
        </SettingsGroup>
        <SettingsGroup heading="Organization">
          {!isLicensed &&
            <SettingsToggleItem
              text="Organization Mode"
              icon="group"
              isSelected={isCreateOptionShown}
              description={isCreateOptionShown && user.igToken === null ? "Please connect an Instagram account to edit these settings" : undefined}
              onPress={async () => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                setIsCreateOptionShown(!isCreateOptionShown);
                AsyncStorage.setItem("pref_isCreateOptionShown", String(!isCreateOptionShown));
              }}
            />
          }
          <Animated.View layout={LinearTransition} className={`overflow-hidden ${isCreateOptionShown ? "h-auto" : "h-0"}`}>
            {(isLicensed || user.igToken !== null) &&
              <>
                <SettingsItem text="Edit Organization" icon="manage-accounts" onPress={() => { router.push("settings/editOrg"); }} />
                {user.igToken !== null &&
                  <SettingsToggleItem
                    text="Instagram Event Reminders"
                    description="When enabled, subsequent posts to Instagram will prompt a push notification that can be clicked to automatically post to Gathr"
                    icon="notification-add"
                    isSelected={isIgCreateNotifEnabled}
                    onPress={async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid);
                      setIsIgCreateNotifEnabled((curr) => !curr);
                      const isSuccess = await updateOrg({ createPostNotifs: !isIgCreateNotifEnabled });
                      if (!isSuccess) {
                        setIsIgCreateNotifEnabled((curr) => !curr);
                      } else {
                        await auth().currentUser?.getIdToken(true); // force refresh to propagate preference
                      }
                    }}
                  />
                }
              </>
            }
          </Animated.View>
        </SettingsGroup>
        <SettingsGroup heading="Let's Talk">
          <SettingsItem text="Leave a Review" icon="star" onPress={() => {
            MetadataHandler.getMetadataItem(Platform.OS === "ios" ? "appStoreReviewUrl" : "playStoreReviewUrl").then((reviewUrl) => {
              reviewUrl && Linking.openURL(reviewUrl);
            });
          }} isNotNavigator />
          <SettingsItem text="Follow Us on Instagram" icon="instagram" onPress={() => { Linking.openURL("https://instagram.com/theofficialgathr"); }} isNotNavigator />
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
            <SettingsItem text="Talk to a Founder" icon="call" onPress={() => { }} isNotNavigator />
          </ContextMenu>
          <SettingsItem text="Report Bug / Leave Feedback" icon="bug-report" onPress={() => {
            MetadataHandler.getMetadataItem("reportBug").then((reportBug) => {
              if (reportBug === null) {
                currentlyNotAvailable();
                return;
              };
              Linking.openURL(reportBug);
            });
          }} isNotNavigator />
        </SettingsGroup>
        <SettingsGroup heading="Exit">
          <SettingsItem text="Log Out" icon="logout" onPress={handleLogout} isNotNavigator />
          <SettingsItem text="Delete Account" icon="delete-forever" onPress={handleDeleteAccount} isDanger isNotNavigator />
        </SettingsGroup>
      </ScrollView>
      {isDeleteScreenBlockShown && <View className="absolute w-screen h-screen" />}
    </FixedSafeAreaView>
  );
};

export default Settings;