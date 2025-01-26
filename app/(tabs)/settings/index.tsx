import { View, ScrollView, Alert, Text, TouchableOpacity } from "react-native";
import React, { useMemo } from "react";
import { useGlobalContext } from "../../_layout";
import { Avatar, Icon } from "@rneui/themed";
import auth from "@react-native-firebase/auth";
import { useRouter, useLocalSearchParams } from "expo-router";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const getInitals = (fullname) => {
  const nameParts = fullname.split(" ");
  let initials = "";

  for (let part of nameParts) {
    initials += part.charAt(0).toUpperCase();
  }

  return initials;
};

const Settings = () => {
  const router = useRouter();

  const { user } = useGlobalContext();
  const givenName = useMemo(
    () => user.name.split(",")[1]?.trim() ?? user.name,
    []
  );

  const initials = getInitals(givenName);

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
        { text: "Delete", onPress: () => console.log("Account Deleted"), style: "destructive" },
      ],
      { cancelable: true }
    );
  };

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1 }} className="bg-appBackground">
      <View className="flex-1">
        <View className="flex-row items-center p-6 mt-10 rounded-2xl shadow-md mx-4 border-b-2 border-appBackground2">
          <Avatar
            size={100}
            rounded
            title={initials}
            containerStyle={{
              backgroundColor: colors.appForeground,
              marginRight: 15,
              shadowColor: "#000",
              shadowOpacity: 0.1,
              shadowRadius: 8,
            }}
          />
          <View>
            <Text className="text-appPrimary text-4xl font-bold">{givenName}</Text>
            <Text className="text-appSecondary text-lg">Major | Year</Text>
          </View>
        </View>

        <View className="flex-1 p-4 border-b-2 border-appBackground2">
          <Text className="text-appPrimary font-bold text-2xl mb-4">Settings</Text>

          <View className="flex-1">
            <TouchableOpacity
              className="flex-row items-center p-4 rounded-lg shadow-sm mb-6 h-16 border-b-2 border-appBackground2"
              onPress={() => router.push("settings/edit")}
            >
              <Icon size={25} name="edit" color={colors.appPrimary} type="material" />
              <Text className="text-appPrimary text-lg pl-2">Edit Profile</Text>
            </TouchableOpacity>

            <TouchableOpacity className="flex-row items-center p-4 rounded-lg shadow-sm mb-6 h-16 border-b-2 border-appBackground2">
              <Icon size={25} name="link-off" color={colors.appPrimary} type="material" />
              <Text className="text-appPrimary text-lg pl-2">Disconnect Instagram</Text>
            </TouchableOpacity>

            <TouchableOpacity className="flex-row items-center p-4 rounded-lg shadow-sm mb-6 h-16 border-b-2 border-appBackground2">
              <Icon size={25} name="link-off" color={colors.appPrimary} type="material" />
              <Text className="text-appPrimary text-lg pl-2">Disconnect Outlook</Text>
            </TouchableOpacity>
          </View>

          <View className="flex-grow justify-end">
            <TouchableOpacity
              className="flex-row items-center p-4 rounded-lg shadow-sm mb-6 h-16 border-b-2 border-appBackground2"
              onPress={handleLogout}
            >
              <Icon size={25} name="logout" color={colors.appPrimary} type="material" />
              <Text className="text-appPrimary text-lg pl-2">Log Out</Text>
            </TouchableOpacity>

            <TouchableOpacity
              className="flex-row items-center p-4 rounded-lg shadow-sm h-16 border-b-2 border-appBackground2"
              onPress={handleDeleteAccount}
            >
              <Icon size={25} name="delete-forever" color="#ff0000" type="material" />
              <Text className="text-red-500 text-lg pl-2">Delete Account</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </ScrollView>

  );
};

export default Settings;