import { View, ScrollView, Alert, Text, TouchableOpacity } from "react-native";
import React, { useMemo } from "react";
import { useGlobalContext } from "../../_layout";
import { Avatar, Icon } from "@rneui/themed";
import auth from "@react-native-firebase/auth";
import { useRouter, useLocalSearchParams } from "expo-router";

import { FixedSafeAreaView } from "@/components/fixedSafeAreaView";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

// isDanger displays in red
// isNotNavigator hides the faint right caret symbol (meaning that its an option that does not take you to another view on the stack)
const SettingsItem: React.FC<{ text: string; icon: string, onPress: () => void, isDanger?: boolean, isNotNavigator?: boolean }> = ({ text, icon, onPress, isDanger = false, isNotNavigator = false }) => (
  <View>
    <TouchableOpacity onPress={onPress}>
      <View className="flex-row items-center px-5 py-4">
        <Icon className="mr-2" size={20} name={icon} color={isDanger ? colors.appDanger : colors.appPrimary} type="material" />
        <Text className={`mr-auto ${isDanger ? "text-appDanger" : "text-appPrimary"}`}>{text}</Text>
        {!isNotNavigator &&
          <Icon size={20} name="arrow-forward-ios" color={isDanger ? colors.appDanger : colors.appBackground2} type="material" />
        }
      </View>
    </TouchableOpacity>
    <View className="h-[1] bg-appBackground2" />
  </View>
);

const Settings = () => {

  const router = useRouter();
  const { user } = useGlobalContext();
  // first name of the user, since Google returns name as "Last, First"
  const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);

  const handleLogout = () => { // Alert for logout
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

  const handleDeleteAccount = () => { // Alert for delete account
    Alert.alert(
      "Delete Account",
      "This action is irreversible. Are you sure you want to delete your account?",
      [
        { text: "Cancel", style: "cancel" },
        { text: "Delete", style: "destructive" },
      ],
      { cancelable: true }
    );
  };

  return (
    <FixedSafeAreaView className="bg-appBackground flex-1">
      <ScrollView showsVerticalScrollIndicator={false}>
        <Text className="text-appPrimary font-bold text-3xl ml-4 mt-6">{givenName}</Text>
        <Text className="text-appSecondary ml-4 font-semibold">{user.major}</Text>
        <Text className="text-appSecondary ml-4 font-light italic mb-2">{`Class of ${user.gradYear}`}</Text>
        <View className="h-[1] bg-appBackground2 mt-4" />
        <SettingsItem text="Edit Profile" icon="edit" onPress={() => { router.push("settings/edit"); }} />
        <SettingsItem text="Log Out" icon="logout" onPress={handleLogout} />
        <SettingsItem text="Delete Account" icon="delete-forever" onPress={handleDeleteAccount} isDanger isNotNavigator />
      </ScrollView>
    </FixedSafeAreaView>
  );
};

export default Settings;