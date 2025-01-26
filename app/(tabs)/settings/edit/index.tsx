import { View, Text, FlatList, TouchableOpacity, ImageBackground, ImageSourcePropType, Image } from "react-native";
import React, { useState, useEffect } from "react";
import { Icon } from "@rneui/themed";

const tailwindConfig = require("@/tailwind.config");
const { colors } = tailwindConfig.theme.extend;

import { useRouter, useLocalSearchParams } from "expo-router";

const Edit = () => {
    return(
        <View>
            <Text>Edit</Text>
        </View>
    )
}

export default Edit;