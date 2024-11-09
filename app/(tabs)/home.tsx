import { View, Text, Button } from "react-native"
import React, { useCallback, useEffect } from "react"
import auth from "@react-native-firebase/auth"
import { useGlobalContext } from "../_layout";
import { useFocusEffect } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

const Home = () => {

  const { user } = useGlobalContext();

  useEffect(() => {
    setTimeout(() => {
      AsyncStorage.setItem("userOnboardingComplete", "false");
    }, 100);
  }, []);

  return (
    <View className="flex-1 items-center justify-center bg-appBackground">
      <Button title={JSON.stringify(user)} onPress={() => {
        auth().signOut();
      }} />
    </View>
  )
}

export default Home;