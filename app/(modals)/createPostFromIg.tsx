import { Text, TextInput, View } from "react-native"
import React, { useState } from "react"

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

const CreatePostFromIg = () => {

  const [eventTitle, setEventTitle] = useState("");
  const [startDate, setStartDate] = useState(new Date());
  const [endDate, setEndDate] = useState(new Date());
  const [caption, setCaption] = useState("");

  return (
    <View className="flex-1 bg-appBackground">
      <View className="bg-appBackground2 items-center justify-center p-4">
        <Text className="text-appPrimary font-bold">New Post From Instagram</Text>
      </View>
      <View className="p-4">
        <TextInput
          className="bg-appBackground2 rounded text-appPrimary justify-center"
          placeholder="Event Title"
          value={eventTitle}
          onChangeText={setEventTitle}
          multiline={true}
          blurOnSubmit={true}
          autoCorrect={false}
        />
      </View>
    </View>
  )
}

export default CreatePostFromIg;