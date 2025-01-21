import { View, Button, Alert, Text, TouchableOpacity } from "react-native";
import React, {useMemo} from "react";
import { useGlobalContext } from "../_layout";
import { Avatar, Icon } from "@rneui/themed";
import auth from "@react-native-firebase/auth";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const getInitals = (fullname) => {
  const nameParts = fullname.split(' ');
  let initials = '';

  for (let part of nameParts) {
    initials += part.charAt(0).toUpperCase();
  }

  return initials;
}

const Settings = () => {

  const { user } = useGlobalContext();
  const givenName = useMemo(() => user.name.split(",")[1]?.trim() ?? user.name, []);

  const initials = getInitals(givenName);

  return (
    <View className="flex-1 items-start justify-center bg-appBackground">
      <View className="flex-row items-center p-4 mt-10">
        <Avatar
          size={120}
          rounded
          title={initials}
          containerStyle={{ backgroundColor: colors.appForeground, marginRight: 15 }}
        />
        <View>
          <Text className="text-appPrimary text-4xl">{givenName}</Text>
          <View className="mt-2 flex-row">
            <Text className="text-appPrimary text-3xl">Major  |  </Text>
            <Text className="text-appPrimary text-3xl">Year</Text>
          </View>
        </View>
      </View>


      <View className="gap-1 bg-appSecondary w-screen items-center justify-center">
        <Text className="text-appPrimary font-bold text-2xl text-center">Settings</Text>
      </View>

      <View className="p-4 flex-1 justify-between">

        <View className="mb-4">
          <TouchableOpacity className="flex-row mb-4">
            <Icon
              size={25}
              name="edit"
              color={colors.appPrimary}
              type="material"
            />
            <Text className="text-appPrimary text-xl pl-1">Edit Profile</Text>
          </TouchableOpacity>

          <TouchableOpacity className="flex-row mb-4">
            <Icon
              size={25}
              name="link-off"
              color={colors.appPrimary}
              type="material"
            />
            <Text className="text-appPrimary text-xl pl-1">Disconnect Instagram</Text>
          </TouchableOpacity>

          <TouchableOpacity className="flex-row mb-4">
            <Icon
              size={25}
              name="link-off"
              color={colors.appPrimary}
              type="material"
            />
            <Text className="text-appPrimary text-xl pl-1">Disconnect Outlook</Text>
          </TouchableOpacity>
        </View>

        <View>
          <TouchableOpacity className="flex-row mb-4" onPress={() => { auth().signOut(); }}>
            <Icon
              size={25}
              name="logout"
              color={colors.appPrimary}
              type="material"
            />
            <Text className="text-appPrimary text-xl pl-1">Log Out</Text>
          </TouchableOpacity>

          <TouchableOpacity className="flex-row mb-4">
            <Icon
              size={25}
              name="delete-forever"
              color="#ff0000"
              type="material"
            />
            <Text className="text-red-500 text-xl pl-1">Delete Account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </View>
  )
};

export default Settings;
