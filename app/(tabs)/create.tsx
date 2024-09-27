import { View, Text, Button } from "react-native"
import React from "react";
import { instagram } from "@/utils/constants";
import * as WebBrowser from "expo-web-browser";
import { handleInstagramOauth } from "@/utils/oauth";
import { useGlobalContext } from "../_layout";

import { InstagramOAuthResponse } from "@/utils/interfaces";

const Create = () => {

    const { setUser } = useGlobalContext();

    return (
        <View className="flex-1 items-center justify-center bg-appBackground">
            <Button title="test" onPress={() => {
                handleInstagramOauth().then((tokenResult) => {
                    console.log(tokenResult);
                })
            }} />
        </View>
    )
}

export default Create;