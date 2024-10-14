import { View, Text, Button } from "react-native"
import React, { useCallback, useEffect } from "react"
import auth from "@react-native-firebase/auth"
import { useGlobalContext } from "../_layout";
import { useFocusEffect } from "expo-router";

const Home = () => {

  const { user, setNavigationAnimation } = useGlobalContext();

  useEffect(() => {
    setTimeout(() => {
      setNavigationAnimation("default");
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