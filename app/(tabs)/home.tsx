import { View, Text, Button } from "react-native"
import React from "react"
import auth from "@react-native-firebase/auth"

const Home = () => {
  return (
    <View className="flex-1 items-center justify-center bg-appBackground">
        <Button title="test" onPress={() => {
            auth().signOut();
        }} />
    </View>
)
}

export default Home;