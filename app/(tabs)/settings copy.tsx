import { View, Button, Alert } from "react-native";
import React from "react";
import { useGlobalContext } from "../_layout";
import auth from "@react-native-firebase/auth";

const Settings = () => {
  const { user } = useGlobalContext();

  const f = async () => {
    auth().signOut()
  };

  return (
    <View className="flex-1 items-center justify-center bg-appBackground">
      <Button title="Create and Share Calendar" onPress={f} />
    </View>
  );
};

export default Settings;
