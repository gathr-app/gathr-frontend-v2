import { View, TextInput, TextInputProps, Text } from "react-native"
import React from "react"

export const CustomTextInput: React.FC<{ textinputProps: TextInputProps, placeholder: string }> = ({ textinputProps, placeholder }) => {
  return (
    <View>
      <Text className="text-appSecondary absolute">{placeholder}</Text>
      <TextInput className="bg-appBackground2 rounded text-appPrimary justify-center" {...textinputProps} />
    </View>
  )
}
